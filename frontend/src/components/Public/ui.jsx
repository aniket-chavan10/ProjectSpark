// Small pieces shared by the public pages and the team dashboard: layout, data loading, cards, tables.
import { useEffect, useRef, useState } from "react";
import { LuChevronRight, LuMapPin } from "react-icons/lu";
import { Link } from "react-router-dom";
import Navbar from "../Navbar";
import { fileUrl, shortDate } from "../../api/sparkApi";
import { AssociationLogo, useBranding } from "../../contexts/BrandingContext";
import SponsorStrip from "./Sponsors";
import { shortTeamName, teamCode, teamColor } from "../Scoring/scoreUtils";
import { YouTubeIcon } from "./TournamentCard";

/** Load something when the screen opens (or `deps` change): { data, error, loading, reload }. */
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const mountedRef = useRef(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    fn()
      .then((data) => alive && setState({ data, error: "", loading: false }))
      .catch((e) => alive && setState({ data: null, error: e.message, loading: false }));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  const reload = () =>
    fnRef
      .current()
      .then((data) => mountedRef.current && setState({ data, error: "", loading: false }))
      .catch(() => {});
  return { ...state, reload };
}

export const Loading = ({ label = "Loading…" }) => (
  <div className="flex items-center justify-center gap-3 py-16 text-sm text-slate-500" role="status">
    <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-emerald-600" aria-hidden="true" />
    {label}
  </div>
);

export const ErrorBox = ({ children }) => (
  <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
    {children}
  </div>
);

export const Empty = ({ children }) => <div className="rounded-xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center text-sm text-slate-500">{children}</div>;

const FOOTER = [
  { title: "The season", links: [["Tournaments", "/tournaments"], ["Results", "/results"], ["Rankings", "/rankings"], ["Awards", "/awards"]] },
  { title: "Teams", links: [["All teams", "/teams"], ["Register a team", "/sign-up"], ["Team admin login", "/sign-in"], ["Association login", "/ma-signin"]] },
];

function SiteFooter() {
  const brand = useBranding();
  return (
    <footer className="border-t border-white/10 bg-[#071529] text-slate-300">
      <div className="mx-auto grid max-w-[1600px] grid-cols-2 gap-x-6 gap-y-6 px-4 py-8 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] md:gap-10 md:py-12 lg:px-10">
        <div className="col-span-2 md:col-span-1">
          <Link to="/" className="inline-flex items-center gap-2.5 text-white" aria-label={`${brand.name} home`}>
            <AssociationLogo size={32} />
            <div className="flex flex-col leading-none">
              <span className="font-display text-xl font-extrabold uppercase tracking-[0.1em] sm:text-2xl">{brand.name}</span>
              {brand.tagline && (
                <span className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.22em] text-[#d4af57]">{brand.tagline}</span>
              )}
            </div>
          </Link>
          <p className="mt-3 max-w-sm text-xs leading-relaxed text-slate-400 sm:text-sm">
            Official ball-by-ball scores, tournament schedules, rankings and honours for the association.
          </p>
        </div>
        {FOOTER.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af57] sm:text-[11px]">{col.title}</p>
            <ul className="mt-3 space-y-2 text-xs sm:mt-4 sm:space-y-2.5 sm:text-sm">
              {col.links.map(([name, to]) => (
                <li key={name}>
                  <Link to={to} className="font-medium text-slate-300 transition hover:text-white">
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-[11px] text-slate-400 sm:px-6 sm:py-4 sm:text-xs lg:px-10">
          <p>© {new Date().getFullYear()} {brand.name}. All rights reserved.</p>
          {brand.showPoweredBy && (
            <span className="inline-flex items-center gap-2 text-[10.5px] font-medium uppercase tracking-[0.14em] text-slate-400/90">
              <span>Powered by</span>
              <img src="/snicko-logo.png" alt="SNICKO" className="h-[13px] w-auto object-contain opacity-90 transition hover:opacity-100" />
            </span>
          )}
        </div>
      </div>
    </footer>
  );
}

/** Page frame of the public site. `hero` is a full-width banner under the menu (the home page uses it). */
export function PublicLayout({ title, subtitle, actions, children, tight, hero, fullBleed = false }) {
  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#f4f6f9] text-slate-900">
      <Navbar />
      {hero}
      {title && (
        <header className="relative border-b border-white/10 bg-[#0b1f3a] text-white">
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.03)_0%,transparent_60%)]" aria-hidden="true" />
          <div className="relative mx-auto flex max-w-[1600px] flex-wrap items-end justify-between gap-4 px-4 py-9 sm:px-6 lg:px-10">
            <div>
              <h1 className="font-display text-3xl font-extrabold uppercase leading-none tracking-wide sm:text-5xl">{title}</h1>
              {subtitle && <p className="mt-2 max-w-2xl text-sm text-slate-300 sm:text-[15px]">{subtitle}</p>}
            </div>
            {actions}
          </div>
          <div className="h-[2px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/40 to-transparent" aria-hidden="true" />
        </header>
      )}
      {fullBleed ? (
        <main className="w-full">{children}</main>
      ) : (
        <main className={`mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-10 ${tight ? "py-4" : "py-8"}`}>{children}</main>
      )}
      <SponsorStrip placement="footer" />
      <SiteFooter />
    </div>
  );
}

export const Section = ({ title, link, children, className = "", dark = false }) => (
  <section className={`mb-10 min-w-0 ${className}`}>
    <div className={`mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1.5 border-b pb-3 ${dark ? "border-white/10" : "border-slate-200"}`}>
      <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
        <span className="h-5 w-[3px] shrink-0 rounded-full bg-[#d4af57]" aria-hidden="true" />
        <h2 className={`break-words font-display text-xl font-extrabold uppercase leading-tight tracking-[0.06em] sm:text-[26px] ${dark ? "text-white" : "text-[#0b1f3a]"}`}>{title}</h2>
      </div>
      {link && (
        <Link
          to={link.to}
          className={`inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold uppercase tracking-wider transition sm:text-xs ${
            dark ? "text-[#d4af57] hover:text-white" : "text-[#0f3460] hover:text-[#071529] hover:underline"
          }`}
        >
          {link.label}
          <LuChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
    </div>
    {children}
  </section>
);

const initialsOf = (name = "") =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

/** Shows full team name where space allows, and initials + last word (e.g. "YCC Gadhavali") on narrow/small cards. */
export function TeamName({ name, className = "", compact = false }) {
  const full = String(name || "").trim();
  const short = shortTeamName(full);
  if (!full || short === full) {
    return (
      <span className={className} title={full}>
        {full}
      </span>
    );
  }
  if (compact) {
    return (
      <span className={className} title={full}>
        {short}
      </span>
    );
  }
  return (
    <span className={className} title={full}>
      <span className="sm:hidden">{short}</span>
      <span className="hidden sm:inline">{full}</span>
    </span>
  );
}

/** A team's logo, or its initials in a colour when it has none. */
export function TeamLogo({ team, size = 40 }) {
  const url = fileUrl(team && team.logo);
  const style = { width: size, height: size, minWidth: size, fontSize: Math.max(11, size / 2.8) };
  if (url) return <img src={url} alt="" style={style} className="rounded-full bg-white object-cover ring-1 ring-ink-200" />;
  const id = Number((team && (team.id ?? team.teamId)) || 0);
  return (
    <span style={{ ...style, background: teamColor(id) }} className="inline-flex items-center justify-center rounded-full font-extrabold text-white" aria-hidden="true">
      {teamCode(team && team.name)}
    </span>
  );
}

export function PlayerPhoto({ player, size = 40 }) {
  const url = fileUrl(player && player.photo);
  const style = { width: size, height: size, minWidth: size, fontSize: Math.max(11, size / 2.8) };
  return url ? (
    <img src={url} alt="" style={style} className="rounded-full bg-slate-200 object-cover object-top" />
  ) : (
    <span style={style} className="inline-flex items-center justify-center rounded-full bg-slate-200 font-bold text-slate-600" aria-hidden="true">
      {initialsOf(player && player.name) || "?"}
    </span>
  );
}

const MEDAL = { 1: ["bg-amber-400 text-amber-950", "Champion"], 2: ["bg-slate-300 text-slate-800", "Runner-up"], 3: ["bg-slate-300 text-slate-950", "Third"], 4: ["bg-slate-100 text-slate-600", "Fourth"] };
export const Medal = ({ position }) => {
  const m = MEDAL[position];
  return m ? (
    <span title={m[1]} className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold ${m[0]}`}>
      {position}
    </span>
  ) : null;
};

const clock12 = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
  if (!m) return t || "";
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "am" : "pm"}`;
};
const CARD = "group flex h-full w-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-[0_1px_2px_rgba(11,31,58,0.04)] transition-all hover:border-[#0f3460]/30 hover:shadow-[0_6px_18px_rgba(11,31,58,0.07)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f3460]";

/** A finished match as a crisp sports-portal card; click opens the scorecard. */
export function ResultCard({ m, onOpen, highlightTeamId }) {
  const scoreOf = (teamId) => m.innings.find((i) => i.teamId === teamId);
  const myOutcome =
    highlightTeamId && m.winnerTeamId
      ? Number(m.winnerTeamId) === Number(highlightTeamId)
        ? "won"
        : "lost"
      : highlightTeamId && /tie/i.test(m.result || "")
        ? "tie"
        : null;
  const Shell = ({ children }) =>
    onOpen ? (
      <button type="button" onClick={onOpen} className={CARD}>
        {children}
      </button>
    ) : (
      <Link to={`/matches/${m.matchId}`} className={CARD}>
        {children}
      </Link>
    );
  return (
    <Shell>
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        <span className="truncate">
          {m.tournament || "Match"}
          {m.stageLabel ? ` · ${m.stageLabel}` : ""}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {myOutcome === "won" && (
            <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-700 ring-1 ring-inset ring-emerald-200/80">
              Won
            </span>
          )}
          {myOutcome === "lost" && (
            <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-rose-700 ring-1 ring-inset ring-rose-200/80">
              Lost
            </span>
          )}
          {myOutcome === "tie" && (
            <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-amber-800 ring-1 ring-inset ring-amber-200/80">
              Tie
            </span>
          )}
          <span className="text-slate-400">{shortDate(m.date)}</span>
        </span>
      </div>
      <div className="flex-1 space-y-3 px-4 py-4">
        {m.teams.map((t) => {
          const s = scoreOf(t.id);
          const won = m.winnerTeamId === t.id;
          return (
            <div key={t.id} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2.5">
                <TeamLogo team={t} size={30} />
                <TeamName name={t.name} className={`truncate text-[14px] ${won ? "font-bold text-slate-950" : "font-medium text-slate-500"}`} />
                {won && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#0f3460]" aria-hidden="true" />}
              </span>
              <span className={`shrink-0 text-[15px] tabular-nums ${won ? "font-bold text-slate-950" : "font-semibold text-slate-500"}`}>
                {s ? `${s.runs}/${s.wickets}` : "—"}
                {s && <span className="ml-1.5 text-[11px] font-normal text-slate-400">({s.overs})</span>}
              </span>
            </div>
          );
        })}
      </div>
      <div className="border-t border-slate-100 bg-slate-50/80 px-4 py-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="truncate font-semibold text-slate-700" title={m.result || "Completed"}>
            {(() => {
              const raw = m.result || "Completed";
              let short = raw;
              (m.teams || []).forEach((t) => {
                if (!t?.name) return;
                const abbr = shortTeamName(t.name);
                if (abbr && abbr !== t.name) {
                  short = short.replace(t.name, abbr);
                }
              });
              if (short === raw) return raw;
              return (
                <>
                  <span className="sm:hidden">{short}</span>
                  <span className="hidden sm:inline">{raw}</span>
                </>
              );
            })()}
          </span>
          <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#0f3460] transition-colors group-hover:text-[#071529]">
            Scorecard
            <LuChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
        </div>
        {(m.playerOfMatch?.name || m.watchUrl) && (
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
            <p className="min-w-0 truncate text-[11px] font-medium text-slate-500">
              {m.playerOfMatch?.name ? (
                <>
                  MOTM: <span className="font-semibold text-slate-700">{m.playerOfMatch.name}</span>
                </>
              ) : (
                <span />
              )}
            </p>
            {m.watchUrl && (
              <span
                role="link"
                tabIndex={0}
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  window.open(m.watchUrl, "_blank", "noopener,noreferrer");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    e.stopPropagation();
                    window.open(m.watchUrl, "_blank", "noopener,noreferrer");
                  }
                }}
                title={
                  m.watchOffsetSeconds != null && m.watchOffsetSeconds > 0
                    ? `Watch match on YouTube (starts at ${Math.floor(m.watchOffsetSeconds / 60)}m)`
                    : "Watch match on YouTube"
                }
                className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md border border-red-200 bg-red-50 px-2 py-0.5 text-[10.5px] font-bold text-red-700 transition hover:bg-red-100"
              >
                <YouTubeIcon className="h-2.5 w-3.5 shrink-0" />
                Watch match
              </span>
            )}
          </div>
        )}
      </div>
    </Shell>
  );
}

export function FixtureCard({ f }) {
  return (
    <div className={CARD}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        <span className="truncate">
          {f.tournament}
          {f.stageLabel ? ` · ${f.stageLabel}` : ""}
        </span>
        <span className="shrink-0 text-slate-600">
          {shortDate(f.date)} · {clock12(f.time)}
        </span>
      </div>
      <div className="flex flex-1 items-center justify-between gap-3 px-4 py-4">
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
          <TeamLogo team={f.teams[0]} size={38} />
          <TeamName name={f.teams[0]?.name} compact className="w-full truncate text-[13px] font-semibold text-slate-900" />
        </div>
        <span className="shrink-0 rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-slate-500">
          vs
        </span>
        <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
          <TeamLogo team={f.teams[1]} size={38} />
          <TeamName name={f.teams[1]?.name} compact className="w-full truncate text-[13px] font-semibold text-slate-900" />
        </div>
      </div>
      {f.venue && (
        <p className="flex items-center gap-1.5 border-t border-slate-100 bg-slate-50 px-4 py-2 text-xs text-slate-500">
          <LuMapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="truncate">{f.venue}</span>
        </p>
      )}
    </div>
  );
}

export const Th = ({ children, right, className = "" }) => <th className={`px-3 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500 ${right ? "text-right" : "text-left"} ${className}`}>{children}</th>;
export const Td = ({ children, right, bold, className = "" }) => <td className={`px-3 py-2 text-sm ${right ? "text-right tabular-nums" : ""} ${bold ? "font-bold text-slate-900" : "text-slate-700"} ${className}`}>{children}</td>;

export const TableWrap = ({ children }) => (
  <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
    <table className="min-w-full divide-y divide-slate-100">{children}</table>
  </div>
);

export function Tabs({ tabs, value, onChange }) {
  return (
    <div role="tablist" className="mb-5 flex flex-wrap gap-2">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`rounded-full px-4 py-1.5 text-sm font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${value === t.id ? "bg-emerald-600 text-white shadow" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100"}`}
        >
          {t.name}
        </button>
      ))}
    </div>
  );
}

export const StatBox = ({ label, value }) => (
  <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-center shadow-sm">
    <p className="text-2xl font-extrabold tabular-nums text-slate-900">{value}</p>
    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
  </div>
);

export const SearchBox = ({ value, onChange, placeholder }) => (
  <input
    type="search"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    placeholder={placeholder}
    aria-label={placeholder}
    className="w-full rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm shadow-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 sm:max-w-md"
  />
);

/** Wait a moment after typing before asking the server. */
export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
