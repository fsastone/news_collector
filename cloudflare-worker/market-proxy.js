/**
 * Cloudflare Worker — News Collector 即時行情免費 CORS 代理 + 雲端日報排程／觸發閘道
 *
 * 適用方案：Cloudflare Workers 免費版（每日 100,000 次請求、5 個 Cron Trigger、免綁信用卡）
 *
 * 環境變數設定（Cloudflare Dashboard → Worker → Settings → Variables and Secrets）：
 *   1. ALLOWED_ORIGINS       (Plaintext) 例如：https://<你的專案ID>.web.app,http://localhost:5173
 *   2. GITHUB_DISPATCH_TOKEN (Secret)    GitHub Fine-grained PAT（僅需此 repo 的 Actions: Read and write 權限）
 *   3. GITHUB_REPO           (Plaintext) 例如：fsastone/news_collector（未填預設 fsastone/news_collector）
 *   4. FIREBASE_API_KEY      (Secret)    與前端相同的 Firebase Web API Key（用來向 Google 驗證登入者 Token）
 *   5. OWNER_EMAIL           (Secret)    你的 Google 登入 Email（確保只有你本人能透過網頁觸發更新）
 *
 * 可靠每日排程（Cloudflare Cron Trigger，取代不穩定的 GitHub Actions schedule）：
 *   在 Worker → Settings → Triggers → Cron Triggers 新增：
 *   `55 22 * * 0-4`（UTC 週日～週四 22:55 = 台灣週一～週五 06:55，準時不丟包！）
 */

const ROUTE_MAP = [
  {
    prefix: "/api/yahoo",
    target: "https://query1.finance.yahoo.com",
    cacheTtl: 15,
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
    cacheTtl: 15,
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
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Accept, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

function jsonResponse(body, status, allowedOrigin) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(allowedOrigin),
    },
  });
}

/**
 * 透過 Google Identity Toolkit 驗證前端傳來的 Firebase ID Token，確認為本人 (OWNER_EMAIL)
 */
async function verifyFirebaseOwner(request, env) {
  const authHeader = request.headers.get("Authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return { ok: false, status: 401, error: "缺少登入驗證權杖" };
  }
  if (!env?.FIREBASE_API_KEY || !env?.OWNER_EMAIL) {
    return {
      ok: false,
      status: 503,
      error: "Worker 尚未設定 FIREBASE_API_KEY 或 OWNER_EMAIL 變數",
    };
  }
  const verifyRes = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(env.FIREBASE_API_KEY)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken: token }),
    }
  );
  if (!verifyRes.ok) {
    return { ok: false, status: 401, error: "登入權杖無效或已過期，請重新登入" };
  }
  const data = await verifyRes.json();
  const user = data?.users?.[0];
  const email = (user?.email || "").toLowerCase();
  const ownerEmail = env.OWNER_EMAIL.trim().toLowerCase();
  if (!user?.emailVerified || email !== ownerEmail) {
    return { ok: false, status: 403, error: "此帳號無觸發權限" };
  }
  return { ok: true, email };
}

async function dispatchDailyBriefingWorkflow(
  env,
  action = "full",
  options = {}
) {
  const token = env?.GITHUB_DISPATCH_TOKEN;
  if (!token) {
    return {
      ok: false,
      status: 503,
      error: "Worker 尚未設定 GITHUB_DISPATCH_TOKEN Secret",
    };
  }
  const repo = (env?.GITHUB_REPO || "fsastone/news_collector").trim();
  const triggerSource = options.triggerSource === "scheduled" ? "scheduled" : "manual";
  const skipIfExists = Boolean(options.skipIfExists);
  const res = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/daily_run.yml/dispatches`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "news-collector-worker",
        "X-GitHub-Api-Version": "2022-11-28",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ref: "main",
        inputs: {
          action,
          trigger_source: triggerSource,
          skip_if_exists: skipIfExists ? "true" : "false",
        },
      }),
    }
  );
  if (res.status === 204 || res.ok) {
    return { ok: true, status: 200 };
  }
  const errText = await res.text();
  return {
    ok: false,
    status: res.status,
    error: `GitHub API 回應 ${res.status}: ${errText.slice(0, 180)}`,
  };
}

async function fetchLatestBriefingRunStatus(env) {
  const token = env?.GITHUB_DISPATCH_TOKEN;
  if (!token) {
    return {
      ok: false,
      status: 503,
      error: "Worker 尚未設定 GITHUB_DISPATCH_TOKEN Secret",
    };
  }
  const repo = (env?.GITHUB_REPO || "fsastone/news_collector").trim();
  const res = await fetch(
    `https://api.github.com/repos/${repo}/actions/workflows/daily_run.yml/runs?per_page=1`,
    {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "news-collector-worker",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    }
  );
  if (!res.ok) {
    return { ok: false, status: res.status, error: `查詢執行狀態失敗 (${res.status})` };
  }
  const json = await res.json();
  const run = json?.workflow_runs?.[0] || null;
  return {
    ok: true,
    status: 200,
    run: run
      ? {
          id: run.id,
          status: run.status,         // queued | in_progress | completed
          conclusion: run.conclusion, // success | failure | null
          created_at: run.created_at,
          updated_at: run.updated_at,
        }
      : null,
  };
}

export default {
  // Cloudflare Cron Trigger：
  // - 主排程（例如 55 22 * * 0-4 = 台灣週一~五 06:55）
  // - 補跑防線（例如 30 23 * * 0-4 = 台灣週一~五 07:30）
  // 兩者均帶 triggerSource="scheduled"（啟用長退避重試）與 skipIfExists=true（今日已有日報直接略過，0 Token 消耗）
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      dispatchDailyBriefingWorkflow(env, "full", {
        triggerSource: "scheduled",
        skipIfExists: true,
      })
    );
  },

  async fetch(request, env) {
    const allowedOrigin = resolveAllowedOrigin(request, env);
    if (!allowedOrigin) {
      return new Response("Forbidden origin", { status: 403 });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(allowedOrigin) });
    }

    const reqUrl = new URL(request.url);

    // 1. 網頁內直接觸發 AI 日報更新（不跳轉 GitHub；帶入 manual 快速重試、不略過今日）
    if (reqUrl.pathname === "/api/trigger-briefing" && request.method === "POST") {
      const auth = await verifyFirebaseOwner(request, env);
      if (!auth.ok) {
        return jsonResponse({ ok: false, error: auth.error }, auth.status, allowedOrigin);
      }
      const dispatched = await dispatchDailyBriefingWorkflow(env, "full", {
        triggerSource: "manual",
        skipIfExists: false,
      });
      if (!dispatched.ok) {
        return jsonResponse(
          { ok: false, error: dispatched.error },
          dispatched.status,
          allowedOrigin
        );
      }
      return jsonResponse(
        { ok: true, triggeredAt: new Date().toISOString() },
        200,
        allowedOrigin
      );
    }

    // 2. 查詢最新一次日報執行進度（供前端輪詢完成後自動刷新畫面）
    if (reqUrl.pathname === "/api/briefing-status" && request.method === "GET") {
      const auth = await verifyFirebaseOwner(request, env);
      if (!auth.ok) {
        return jsonResponse({ ok: false, error: auth.error }, auth.status, allowedOrigin);
      }
      const st = await fetchLatestBriefingRunStatus(env);
      if (!st.ok) {
        return jsonResponse({ ok: false, error: st.error }, st.status, allowedOrigin);
      }
      return jsonResponse({ ok: true, run: st.run }, 200, allowedOrigin);
    }

    if (request.method !== "GET") {
      return new Response("Method Not Allowed", {
        status: 405,
        headers: corsHeaders(allowedOrigin),
      });
    }

    if (reqUrl.pathname === "/" || reqUrl.pathname === "/health") {
      return jsonResponse({ ok: true, service: "market-proxy" }, 200, allowedOrigin);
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
      return jsonResponse(
        { ok: false, error: String(err?.message || err) },
        502,
        allowedOrigin
      );
    }
  },
};
