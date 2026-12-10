/**
 * Cloudflare Worker — News Collector 即時行情免費 CORS 代理
 *
 * 適用方案：Cloudflare Workers 免費版（每日 100,000 次請求、免綁信用卡）
 * 安全設計：
 *   1. 僅允許 GET / OPTIONS 請求，且嚴格限制 6 個白名單行情端點（不可作為開放代理濫用）。
 *   2. 支援透過 Cloudflare Worker 環境變數 `ALLOWED_ORIGINS`（逗號分隔）限制允許呼叫的網域，
 *      例如：`https://<你的專案ID>.web.app,http://localhost:5173`
 *
 * 部署方式（免 CLI，約 2 分鐘）：
 *   1. 登入 https://dash.cloudflare.com/ → Workers & Pages → Create → Create Worker
 *   2. 命名（例如 `news-market-proxy`）→ Deploy → 點擊 Edit code
 *   3. 將本檔案全部內容貼上覆蓋 → 點擊 Deploy
 *   4. (建議) 到該 Worker 的 Settings → Variables and Secrets 新增變數：
 *      ALLOWED_ORIGINS = https://<你的專案ID>.web.app,http://localhost:5173
 *   5. 複製 Worker 網址（例如 `https://news-market-proxy.<你的子網域>.workers.dev`），
 *      填入 GitHub Repository Secrets 的 `VITE_MARKET_PROXY_URL` 後，
 *      重跑一次 `Deploy Firebase Web & Rules` 即可生效！
 */

const ROUTE_MAP = [
  {
    prefix: "/api/yahoo",
    target: "https://query1.finance.yahoo.com",
    cacheTtl: 30,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    },
  },
  {
    prefix: "/api/twse-mis",
    target: "https://mis.twse.com.tw",
    cacheTtl: 15,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      Referer: "https://mis.twse.com.tw/stock/fibest.jsp",
    },
  },
  {
    prefix: "/api/twse-open",
    target: "https://openapi.twse.com.tw",
    cacheTtl: 3600,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    },
  },
  {
    prefix: "/api/tpex-open",
    target: "https://www.tpex.org.tw/openapi",
    cacheTtl: 3600,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    },
  },
  {
    prefix: "/api/cnyes-ws",
    target: "https://ws.api.cnyes.com",
    cacheTtl: 20,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
      Referer: "https://www.cnyes.com/",
    },
  },
  {
    prefix: "/api/finmind",
    target: "https://api.finmindtrade.com",
    cacheTtl: 1800,
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
    },
  },
];

function resolveAllowedOrigin(request, env) {
  const origin = request.headers.get("Origin") || "";
  const configured = (env?.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (configured.length === 0) {
    return origin || "*";
  }
  if (origin && configured.includes(origin)) {
    return origin;
  }
  return null;
}

function corsHeaders(allowedOrigin) {
  return {
    "Access-Control-Allow-Origin": allowedOrigin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export default {
  async fetch(request, env) {
    const allowedOrigin = resolveAllowedOrigin(request, env);
    if (!allowedOrigin) {
      return new Response("Forbidden origin", { status: 403 });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) });
    }

    if (request.method !== "GET") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: corsHeaders(allowedOrigin),
      });
    }

    const reqUrl = new URL(request.url);
    if (reqUrl.pathname === "/" || reqUrl.pathname === "/health") {
      return new Response(JSON.stringify({ ok: true, service: "market-proxy" }), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          ...corsHeaders(allowedOrigin),
        },
      });
    }

    const matched = ROUTE_MAP.find((r) => reqUrl.pathname.startsWith(r.prefix));
    if (!matched) {
      return new Response("Not Found", {
        status: 404,
        headers: corsHeaders(allowedOrigin),
      });
    }

    const restPath = reqUrl.pathname.slice(matched.prefix.length);
    const upstreamUrl = `${matched.target}${restPath}${reqUrl.search}`;

    try {
      const upstreamRes = await fetch(upstreamUrl, {
        method: "GET",
        headers: {
          Accept: "application/json, text/plain, */*",
          ...matched.headers,
        },
        cf: {
          cacheEverything: true,
          cacheTtl: matched.cacheTtl,
        },
      });

      const outHeaders = new Headers(upstreamRes.headers);
      // 移除可能干擾瀏覽器讀取的原始 CORS 標頭後重新設定
      outHeaders.delete("Access-Control-Allow-Origin");
      outHeaders.delete("Access-Control-Allow-Credentials");
      for (const [k, v] of Object.entries(corsHeaders(allowedOrigin))) {
        outHeaders.set(k, v);
      }
      outHeaders.set("Cache-Control", `public, max-age=${matched.cacheTtl}`);

      return new Response(upstreamRes.body, {
        status: upstreamRes.status,
        statusText: upstreamRes.statusText,
        headers: outHeaders,
      });
    } catch (err) {
      return new Response(
        JSON.stringify({ ok: false, error: String(err?.message || err) }),
        {
          status: 502,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            ...corsHeaders(allowedOrigin),
          },
        }
      );
    }
  },
};
