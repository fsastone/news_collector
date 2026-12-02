import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronUp, TrendingUp } from "lucide-react";

const MARKET_SYMBOLS = [
  { proName: "TVC:UKOIL", title: "布蘭特原油 Brent" },
  { proName: "TVC:USOIL", title: "WTI 原油" },
  { proName: "NYMEX:NG1!", title: "天然氣 NG" },
  { proName: "TVC:DXY", title: "美元指數 DXY" },
  { proName: "FX_IDC:USDTWD", title: "美元/台幣" },
  { proName: "FOREXCOM:SPXUSD", title: "S&P 500" },
  { proName: "TWSE:TAIEX", title: "台股加權" },
];

export function MarketTickerBar() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(true);

  useEffect(() => {
    if (!expanded || !containerRef.current) return;
    const container = containerRef.current;
    container.innerHTML = "";

    const widgetDiv = document.createElement("div");
    widgetDiv.className = "tradingview-widget-container__widget";
    container.appendChild(widgetDiv);

    const script = document.createElement("script");
    script.src =
      "https://s3.tradingview.com/external-embedding/embed-widget-ticker-tape.js";
    script.async = true;
    script.type = "text/javascript";
    script.innerHTML = JSON.stringify({
      symbols: MARKET_SYMBOLS,
      showSymbolLogo: true,
      isTransparent: true,
      displayMode: "adaptive",
      colorTheme: "dark",
      locale: "zh_TW",
    });
    container.appendChild(script);

    return () => {
      container.innerHTML = "";
    };
  }, [expanded]);

  return (
    <div className="border-b border-slate-800/80 bg-slate-900/70 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-1.5 sm:px-6">
        <div className="flex items-center gap-2 text-xs font-medium text-slate-400">
          <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
          <span>即時能源、匯率與全球股市行情</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-slate-400 transition hover:bg-slate-800 hover:text-slate-200"
        >
          {expanded ? (
            <>
              收合行情 <ChevronUp className="h-3.5 w-3.5" />
            </>
          ) : (
            <>
              展開行情 <ChevronDown className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </div>
      {expanded && (
        <div className="mx-auto max-w-7xl px-2 pb-1 sm:px-4">
          <div ref={containerRef} className="tradingview-widget-container min-h-[46px]" />
        </div>
      )}
    </div>
  );
}
