import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LuArrowLeft, LuChartNoAxesColumn, LuRadio, LuShieldCheck, LuTrophy, LuUsers } from "react-icons/lu";
import { AssociationLogo, useBranding } from "../../contexts/BrandingContext";
import { publicApi } from "../../api/sparkApi";
import { cx } from "../ui/kit";

const Point = ({ icon: Icon, title, children }) => (
  <li className="flex items-start gap-4">
    <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[0.04] text-[#d4af57]">
      <Icon className="h-5 w-5" aria-hidden="true" />
    </span>
    <div>
      <p className="text-sm font-bold tracking-wide text-white">{title}</p>
      <p className="mt-0.5 text-sm leading-relaxed text-slate-300/90">{children}</p>
    </div>
  </li>
);

/** Subtle static architectural pitch outline. */
const Pitch = () => (
  <svg
    viewBox="0 0 600 600"
    className="pointer-events-none absolute -right-36 top-1/2 h-[720px] w-[720px] -translate-y-1/2 opacity-[0.06]"
    fill="none"
    aria-hidden="true"
  >
    <ellipse cx="300" cy="300" rx="290" ry="270" stroke="white" strokeWidth="1.5" />
    <ellipse cx="300" cy="300" rx="170" ry="160" stroke="white" strokeWidth="1.5" strokeDasharray="6 10" />
    <rect x="285" y="230" width="30" height="140" stroke="white" strokeWidth="1.5" />
    <path d="M280 248h40M280 352h40" stroke="white" strokeWidth="1.5" />
  </svg>
);

/** Switch between Team Admin sign-in and Association (Master Admin) sign-in. */
export function AuthTabs({ active }) {
  const items = [
    { id: "team", to: "/sign-in", label: "Team admin", icon: LuUsers },
    { id: "association", to: "/ma-signin", label: "Association", icon: LuShieldCheck },
  ];
  return (
    <nav aria-label="Who is signing in" className="mb-5 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 sm:mb-6">
      {items.map((i) => {
        const on = active === i.id;
        return (
          <Link
            key={i.id}
            to={i.to}
            aria-current={on ? "page" : undefined}
            className={cx(
              "flex items-center justify-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-bold whitespace-nowrap transition-colors sm:gap-2 sm:px-3 sm:py-2.5 sm:text-sm",
              on ? "bg-white text-[#0b1f3a] shadow-sm ring-1 ring-slate-200/80" : "text-slate-500 hover:text-slate-900"
            )}
          >
            <i.icon className={cx("h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4", on ? "text-[#0b1f3a]" : "")} aria-hidden="true" />
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}

// Association snapshot numbers under the headline; quietly omitted if the server cannot be reached.
function Numbers() {
  const [c, setC] = useState(null);
  useEffect(() => {
    let alive = true;
    publicApi
      .overview()
      .then((d) => alive && setC(d.counts))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!c) return null;
  const items = [
    ["Teams", c.teams],
    ["Players", c.players],
    ["Tournaments", c.tournaments],
    ["Matches", c.matches],
  ];
  return (
    <dl className="mt-12 grid max-w-lg grid-cols-4 gap-x-6 border-t border-white/10 pt-6">
      {items.map(([k, v]) => (
        <div key={k}>
          <dd className="font-display text-3xl font-extrabold leading-none tabular-nums text-white">{v}</dd>
          <dt className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400">{k}</dt>
        </div>
      ))}
    </dl>
  );
}

/** Professional ICC/BCCI-inspired split layout for sign-in and registration screens. */
export default function AuthLayout({ title, subtitle, children, footer, eyebrow }) {
  const brand = useBranding();
  return (
    <div className="relative min-h-screen overflow-x-hidden bg-gradient-to-br from-[#061326] via-[#0b1f3a] to-[#112d52] text-white">
      {/* Subtle static architectural grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.04]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)",
          backgroundSize: "64px 64px",
        }}
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/50 to-transparent" aria-hidden="true" />
      <div className="hidden lg:block">
        <Pitch />
      </div>

      <div className="relative mx-auto grid min-h-screen w-full max-w-[1440px] items-start gap-8 px-4 py-6 sm:items-center sm:px-8 sm:py-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16 xl:px-14">
        <section className="hidden lg:block">
          <Link to="/" className="inline-flex items-center gap-3 text-white">
            <AssociationLogo size={42} />
            <div className="flex flex-col leading-none">
              <span className="font-display text-3xl font-extrabold uppercase tracking-[0.1em]">{brand.name}</span>
              {brand.tagline && (
                <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#d4af57]">{brand.tagline}</span>
              )}
            </div>
          </Link>

          <div className="mt-12 inline-flex items-center gap-2.5 text-[11px] font-bold uppercase tracking-[0.22em] text-[#d4af57]">
            <span className="h-[1px] w-7 bg-[#d4af57]" aria-hidden="true" />
            Official Portal Access
          </div>

          <h2 className="mt-4 max-w-xl font-display text-5xl font-extrabold uppercase leading-[0.98] tracking-wide text-white xl:text-6xl">
            Manage Tournaments, Teams & Live Scoring.
          </h2>

          <p className="mt-4 max-w-lg text-[15px] leading-relaxed text-slate-300">
            Secure portal for registered team representatives and association administrators to run fixtures, squads, scorecards and official honours.
          </p>

          <ul className="mt-10 max-w-md space-y-5">
            <Point icon={LuTrophy} title="Tournament Operations">
              Groups, schedules, knockout brackets and points tables in one workspace.
            </Point>
            <Point icon={LuChartNoAxesColumn} title="Ball-by-Ball Scoring">
              Fast, rule-aware scoring console with live updates and full scorecards.
            </Point>
            <Point icon={LuRadio} title="Broadcast Ready">
              Clean score overlays and match graphics controlled directly from the portal.
            </Point>
          </ul>

          <Numbers />
        </section>

        <main className="mx-auto w-full max-w-[27rem]">
          {/* Compact mobile brand + back link row */}
          <div className="mb-4 flex items-center justify-between gap-3 sm:mb-5">
            <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 transition hover:text-white sm:text-sm">
              <LuArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to portal
            </Link>
            <Link to="/" className="flex items-center gap-2 lg:hidden" aria-label={`${brand.name} home`}>
              <AssociationLogo size={26} />
              <div className="flex flex-col leading-none">
                <span className="max-w-[140px] truncate font-display text-sm font-extrabold uppercase tracking-[0.08em] text-white">{brand.name}</span>
                {brand.tagline && (
                  <span className="max-w-[140px] truncate text-[7.5px] font-semibold uppercase tracking-[0.18em] text-[#d4af57]">{brand.tagline}</span>
                )}
              </div>
            </Link>
          </div>

          <div className="relative overflow-hidden rounded-xl border border-slate-200/80 bg-white p-6 text-slate-900 shadow-2xl sm:p-8">
            <span className="absolute inset-x-0 top-0 h-[3px] bg-[#d4af57]" aria-hidden="true" />
            {eyebrow && <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#b8922f]">{eyebrow}</p>}
            <h1 className={cx("text-2xl font-extrabold tracking-tight text-[#0b1f3a] sm:text-[28px]", eyebrow && "mt-1")}>{title}</h1>
            {subtitle && <p className="mt-1.5 text-xs leading-relaxed text-slate-500 sm:text-sm">{subtitle}</p>}
            <div className="mt-5">{children}</div>
            {footer && <div className="mt-5 border-t border-slate-100 pt-4 text-center text-xs text-slate-500 sm:text-sm">{footer}</div>}
          </div>
          {brand.showPoweredBy && (
            <div className="mt-5 flex items-center justify-center gap-2 text-[10.5px] font-medium uppercase tracking-[0.16em] text-slate-400">
              <span>Powered by</span>
              <img src="/snicko-logo.png" alt="SNICKO" className="h-3 w-auto object-contain opacity-90" />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
