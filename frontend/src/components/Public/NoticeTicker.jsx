import { Link } from "react-router-dom";
import { LuMegaphone } from "react-icons/lu";

/** Running notice line controlled by Master Admin (supports Marathi / English, pauses on hover). */
export default function NoticeTicker({ text, active }) {
  const msg = String(text || "").trim();
  if (!active || !msg) return null;

  return (
    <div className="notice-ticker-wrap relative z-10 w-full overflow-hidden border-b border-[#d4af57]/30 bg-[#0b1f3a] text-white">
      <div className="mx-auto flex h-7 max-w-[1600px] items-center overflow-hidden sm:h-8">
        <Link
          to="/notices"
          className="relative z-10 flex h-full shrink-0 items-center gap-1 bg-[#d4af57] px-2.5 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-[#071529] transition hover:brightness-105 sm:gap-1.5 sm:px-3.5 sm:text-[10px] sm:tracking-[0.14em]"
        >
          <LuMegaphone className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>Notice</span>
        </Link>

        <Link
          to="/notices"
          className="relative flex min-w-0 flex-1 items-center overflow-hidden py-0.5 text-[11px] font-semibold leading-snug text-slate-100 sm:text-xs"
          title={msg}
        >
          <div className="animate-notice-marquee flex items-center gap-12 whitespace-nowrap pl-6">
            <span>{msg}</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#d4af57]/70" aria-hidden="true" />
            <span>{msg}</span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#d4af57]/70" aria-hidden="true" />
          </div>
        </Link>
      </div>
    </div>
  );
}
