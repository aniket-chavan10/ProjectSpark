// Cohesive ICC/BCCI-inspired broadcast tournament cards and day-wise YouTube live buttons.
import { Link } from "react-router-dom";
import { LuArrowRight, LuCalendar, LuChevronRight, LuMapPin, LuTrophy } from "react-icons/lu";
import { fileUrl, shortDate } from "../../api/sparkApi";
import { shortTeamName } from "../Scoring/scoreUtils";
import { TeamLogo, TeamName } from "./ui";

const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

const shortDayDate = (iso) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(String(iso))) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const dateRange = (start, end) => {
  if (!start) return "";
  const s = shortDate(start);
  const e = end ? shortDate(end) : "";
  return e && e !== s ? `${s} – ${e}` : s;
};

const clock12 = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
  if (!m) return t || "";
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "am" : "pm"}`;
};

/** Crisp YouTube brand mark (inverts cleanly on solid red active buttons). */
export function YouTubeIcon({ className = "h-3.5 w-4", inverted = false }) {
  return (
    <svg viewBox="0 0 24 17" className={className} aria-hidden="true" focusable="false">
      <path
        d="M23.5 2.66A3.01 3.01 0 0 0 21.38.53C19.51 0 12 0 12 0S4.49 0 2.62.53A3.01 3.01 0 0 0 .5 2.66C0 4.54 0 8.5 0 8.5s0 3.96.5 5.84a3.01 3.01 0 0 0 2.12 2.13C4.49 17 12 17 12 17s7.51 0 9.38-.53a3.01 3.01 0 0 0 2.12-2.13c.5-1.88.5-5.84.5-5.84s0-3.96-.5-5.84Z"
        fill={inverted ? "#FFFFFF" : "#FF0000"}
      />
      <path d="M9.55 12.14V4.86L15.86 8.5l-6.31 3.64Z" fill={inverted ? "#DC2626" : "#FFFFFF"} />
    </svg>
  );
}

const STATUS_META = {
  live: {
    label: "Live",
    pill: "bg-red-600 text-white shadow-sm",
    dot: "bg-white",
    seam: "bg-gradient-to-r from-red-600 via-red-500 to-amber-400/70",
    bar: "bg-red-600",
  },
  in_progress: {
    label: "In progress",
    pill: "bg-[#1d4ed8] text-white shadow-sm",
    dot: "bg-sky-200",
    seam: "bg-gradient-to-r from-[#0b1f3a] via-[#1d4ed8] to-[#d4af57]",
    bar: "bg-[#0f3460]",
  },
  upcoming: {
    label: "Upcoming",
    pill: "bg-[#d4af57] text-[#071529] shadow-sm",
    dot: "bg-[#071529]",
    seam: "bg-gradient-to-r from-[#b8922f] via-[#f0d17a] to-[#b8922f]",
    bar: "bg-[#d4af57]",
  },
  completed: {
    label: "Completed",
    pill: "bg-emerald-600 text-white shadow-sm",
    dot: "bg-emerald-200",
    seam: "bg-gradient-to-r from-emerald-700 via-emerald-500 to-[#d4af57]/80",
    bar: "bg-emerald-600",
  },
};

const formatOffset = (secs) => {
  const n = Math.max(0, Math.floor(Number(secs) || 0));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const s = n % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${m}:${String(s).padStart(2, "0")}`;
};

/** Compact "Watch match" YouTube button opening the day's stream at the match's first ball timestamp. */
export function WatchMatchButton({ url, offsetSeconds = null, dark = false, compact = false, className = "" }) {
  if (!url) return null;
  const title =
    offsetSeconds != null && offsetSeconds > 0
      ? `Watch match on YouTube (starts at ${formatOffset(offsetSeconds)})`
      : "Watch match on YouTube";

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={title}
      onClick={(e) => e.stopPropagation()}
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-lg border font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
        compact ? "gap-1.5 px-2 py-1 text-[10.5px]" : "gap-1.5 px-3 py-1.5 text-xs"
      } ${
        dark
          ? "border-red-500/40 bg-red-600/90 text-white hover:bg-red-600"
          : "border-red-200/90 bg-red-50 text-red-700 hover:border-red-300 hover:bg-red-100"
      } ${className}`}
    >
      <YouTubeIcon className={compact ? "h-2.5 w-3.5 shrink-0" : "h-3 w-4 shrink-0"} inverted={dark} />
      <span>Watch match</span>
    </a>
  );
}

/** Clean day-wise YouTube buttons (Day 1, Day 2, Day 3...). Kept outside <Link> to avoid nested anchors. */
export function YouTubeStreamButtons({ streams, dark = false, compact = false }) {
  if (!streams || streams.length === 0) return null;
  const today = todayIso();

  return (
    <div className="flex flex-nowrap items-center gap-1 overflow-x-auto [scrollbar-width:none] sm:flex-wrap sm:gap-1.5 [&::-webkit-scrollbar]:hidden">
      {streams.map((s) => {
        const isToday = s.streamDate && String(s.streamDate).slice(0, 10) === today;
        const dateText = shortDayDate(s.streamDate);
        const dayTitle = s.label ? `Day ${s.dayNumber} · ${s.label}` : `Day ${s.dayNumber}`;
        const tone = isToday
          ? "bg-red-600 text-white border-red-600 shadow-sm hover:bg-red-700"
          : dark
            ? "bg-white/[0.08] text-white border-white/15 hover:border-white/30 hover:bg-white/15"
            : "bg-white text-slate-800 border-slate-200/90 hover:border-red-300 hover:bg-red-50/70 hover:text-red-700";

        return (
          <a
            key={`${s.dayNumber}-${s.youtubeUrl}`}
            href={s.youtubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={`Watch ${dayTitle} on YouTube`}
            className={`inline-flex shrink-0 items-center rounded-lg border font-semibold whitespace-nowrap transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
              compact
                ? "gap-1 px-1.5 py-1 text-[10px] sm:gap-1.5 sm:px-2.5 sm:text-[11px]"
                : "gap-1.5 px-2.5 py-1 text-[11px] sm:px-3 sm:py-1.5 sm:text-xs"
            } ${tone}`}
          >
            <YouTubeIcon className={compact ? "h-2.5 w-3 shrink-0 sm:w-3.5" : "h-3 w-3.5 shrink-0 sm:w-4"} inverted={isToday} />
            <span>Day {s.dayNumber}</span>
            {dateText && (
              <span className={`font-medium ${compact ? "text-[9.5px] sm:text-[11px]" : ""} ${isToday ? "text-red-100" : dark ? "text-slate-300" : "text-slate-400"}`}>
                {dateText}
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
}

function MatchScoreRows({ liveMatches, dark = false }) {
  if (!liveMatches || liveMatches.length === 0) return null;
  return (
    <div className={`divide-y ${dark ? "divide-white/10" : "divide-red-100/80"}`}>
      {liveMatches.slice(0, 2).map((m) => {
        const scoreOf = (teamId) => (m.innings || []).find((i) => Number(i.teamId) === Number(teamId));
        return (
          <div key={m.matchId} className="py-2 first:pt-0 last:pb-0">
            <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
              <span className={`inline-flex items-center gap-1.5 ${dark ? "text-red-300" : "text-red-700"}`}>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${dark ? "bg-red-400 ring-2 ring-red-400/30" : "bg-red-600 ring-2 ring-red-200"}`}
                  aria-hidden="true"
                />
                Live{m.matchNo ? ` · Match ${m.matchNo}` : ""}
              </span>
              {m.stageLabel && (
                <span className={`truncate font-semibold ${dark ? "text-slate-400" : "text-slate-500"}`}>
                  {m.stageLabel}
                </span>
              )}
            </div>
            <div className="space-y-1.5">
              {(m.teams || []).map((team) => {
                const s = scoreOf(team.id);
                const started = s && (Number(s.runs) > 0 || Number(s.wickets) > 0 || Number(s.ballsBowled) > 0 || Number(s.inningsNumber) === 1);
                return (
                  <div key={team.id} className="flex items-center justify-between gap-2.5">
                    <span className="flex min-w-0 items-center gap-2">
                      <TeamLogo team={team} size={22} />
                      <TeamName
                        name={team.name}
                        className={`truncate text-[13px] ${started ? (dark ? "font-bold text-white" : "font-bold text-[#0b1f3a]") : (dark ? "font-medium text-slate-300" : "font-medium text-slate-600")}`}
                      />
                    </span>
                    <span className={`shrink-0 text-[13.5px] font-extrabold tabular-nums ${dark ? "text-white" : "text-[#0b1f3a]"}`}>
                      {started ? (
                        <>
                          {s.runs}/{s.wickets}
                          <span className={`ml-1 text-[11px] font-medium ${dark ? "text-slate-400" : "text-slate-500"}`}>
                            ({s.overs})
                          </span>
                        </>
                      ) : (
                        <span className={`text-[11px] font-medium ${dark ? "text-slate-400" : "text-slate-400"}`}>Yet to bat</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      {liveMatches.length > 2 && (
        <p className={`pt-2 text-[11px] font-semibold ${dark ? "text-slate-300" : "text-red-700/80"}`}>
          +{liveMatches.length - 2} more live match{liveMatches.length - 2 === 1 ? "" : "es"}
        </p>
      )}
    </div>
  );
}

/** Broadcast-grade Tournament poster card (royal navy & gold theme). */
export function TournamentCard({ t }) {
  const banner = fileUrl(t.banner);
  const liveMatches = t.liveMatches || [];
  const statusKey = liveMatches.length > 0 ? "live" : t.status || "upcoming";
  const st = STATUS_META[statusKey] || STATUS_META.upcoming;
  const streams = t.streams || [];
  const next = t.nextMatch;
  const played = Number(t.matchesPlayed) || 0;
  const upcoming = Number(t.upcomingCount) || 0;
  const total = played + upcoming;
  const pct = total > 0 ? Math.min(100, Math.round((played / total) * 100)) : 0;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_2px_10px_rgba(11,31,58,0.06)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0b1f3a]/25 hover:shadow-[0_12px_28px_rgba(11,31,58,0.12)]">
      <Link
        to={`/tournaments/${t.id}`}
        className="flex flex-1 flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0f3460]"
      >
        {/* Integrated poster header with title, status & teams count */}
        <div
          className={`relative w-full overflow-hidden ${
            banner
              ? "aspect-[16/10] bg-[#071529]"
              : "min-h-[144px] bg-gradient-to-br from-[#0d2546] via-[#0b1f3a] to-[#071529]"
          }`}
        >
          {banner ? (
            <>
              <img
                src={banner}
                alt={t.name}
                className="h-full w-full object-cover object-[50%_28%] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
              {/* Soft top scrim for pills + rich royal navy bottom scrim for headline */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#071529]/75 to-transparent"
                aria-hidden="true"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071529] via-[#071529]/60 via-35% to-transparent"
                aria-hidden="true"
              />
            </>
          ) : (
            <>
              {/* Subtle sporty diagonal sheen + trophy watermark for banner-less tournaments */}
              <div
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    "linear-gradient(125deg, transparent 0%, transparent 42%, rgba(212,175,87,0.35) 50%, transparent 58%, transparent 100%)",
                }}
                aria-hidden="true"
              />
              <LuTrophy
                className="pointer-events-none absolute -bottom-3 -right-2 h-28 w-28 text-white/[0.06]"
                strokeWidth={1.2}
                aria-hidden="true"
              />
            </>
          )}

          {/* Top pill bar */}
          <div className="absolute inset-x-3.5 top-3 flex items-center justify-between gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] ${st.pill}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} aria-hidden="true" />
              {st.label}
            </span>
            <span className="rounded-full bg-[#071529]/70 px-2.5 py-0.5 text-[10.5px] font-bold text-white/95 ring-1 ring-white/15 backdrop-blur-sm tabular-nums">
              {t.teams} {Number(t.teams) === 1 ? "team" : "teams"}
            </span>
          </div>

          {/* Bottom title & venue overlay */}
          <div className={`inset-x-0 bottom-0 px-4 pb-3.5 ${banner ? "absolute pt-10" : "relative pt-14"}`}>
            <h3 className="line-clamp-2 font-display text-[22px] font-bold uppercase leading-[1.04] tracking-[0.02em] text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)] sm:text-[24px]">
              {t.name}
            </h3>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11.5px] font-medium text-slate-200/95">
              <span className="inline-flex items-center gap-1">
                <LuCalendar className="h-3 w-3 shrink-0 text-[#f0d17a]" aria-hidden="true" />
                {dateRange(t.startDate, t.endDate)}
              </span>
              {t.venue && (
                <span className="inline-flex min-w-0 items-center gap-1">
                  <LuMapPin className="h-3 w-3 shrink-0 text-[#f0d17a]" aria-hidden="true" />
                  <span className="truncate">{t.venue}</span>
                </span>
              )}
            </p>
          </div>
        </div>

        {/* Status-tinted accent seam */}
        <div className={`h-[2.5px] w-full ${st.seam}`} aria-hidden="true" />

        {/* Crisp white matchday body */}
        <div className="flex flex-1 flex-col px-4 py-3.5">
          {liveMatches.length > 0 ? (
            <div className="rounded-lg border border-red-200/75 border-l-[3px] border-l-red-600 bg-red-50/35 px-3 py-2.5">
              <MatchScoreRows liveMatches={liveMatches} />
            </div>
          ) : next ? (
            <div className="rounded-lg border border-slate-200/80 border-l-[3px] border-l-[#d4af57] bg-slate-50/80 px-3 py-2.5">
              <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-[#8a6a18]">
                Next Match · {shortDate(next.date)}
                {next.time ? `, ${clock12(next.time)}` : ""}
              </p>
              <p
                className="mt-1 truncate text-[13px] font-bold text-[#0b1f3a]"
                title={`${next.team1Name} v ${next.team2Name}`}
              >
                <span className="sm:hidden">{shortTeamName(next.team1Name)}</span>
                <span className="hidden sm:inline">{next.team1Name}</span>{" "}
                <span className="px-0.5 text-[11px] font-semibold uppercase text-slate-400">vs</span>{" "}
                <span className="sm:hidden">{shortTeamName(next.team2Name)}</span>
                <span className="hidden sm:inline">{next.team2Name}</span>
              </p>
            </div>
          ) : t.champion ? (
            <div className="flex items-center gap-2.5 rounded-lg border border-amber-200/80 border-l-[3px] border-l-[#d4af57] bg-amber-50/45 px-3 py-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#f0d17a] to-[#b8922f] text-[#071529] shadow-sm">
                <LuTrophy className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[9.5px] font-bold uppercase tracking-[0.12em] text-[#8a6a18]">Champion</p>
                <p className="truncate text-[13.5px] font-bold text-[#0b1f3a]">{t.champion}</p>
              </div>
            </div>
          ) : null}

          {/* Footer metadata + slim progress bar */}
          <div className="mt-auto pt-3.5">
            {total > 0 && (
              <div className="mb-2.5 h-1 w-full overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                <div className={`h-full rounded-full ${st.bar}`} style={{ width: `${Math.max(played > 0 ? 6 : 0, pct)}%` }} />
              </div>
            )}
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-slate-500 tabular-nums">
                <strong className="font-bold text-slate-800">{played}</strong> played
                {upcoming > 0 ? ` · ${upcoming} left` : ""}
              </span>
              <span className="inline-flex items-center gap-1 font-bold text-[#0b1f3a] transition-colors group-hover:text-[#1d4ed8]">
                Matches
                <LuArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </div>
          </div>
        </div>
      </Link>

      {/* Day-wise YouTube Watch Live strip */}
      {streams.length > 0 && (
        <div className="flex flex-col gap-1.5 border-t border-slate-100 bg-slate-50/90 px-3.5 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-2 sm:px-4">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.09em] text-slate-500">
            Watch live
          </span>
          <YouTubeStreamButtons streams={streams} compact />
        </div>
      )}
    </article>
  );
}

/** Featured tournament card for the dark landing hero banner. */
export function TournamentHeroCard({ t }) {
  const banner = fileUrl(t.banner);
  const liveMatches = t.liveMatches || [];
  const statusKey = liveMatches.length > 0 ? "live" : t.status || "upcoming";
  const st = STATUS_META[statusKey] || STATUS_META.upcoming;
  const streams = t.streams || [];
  const next = t.nextMatch;

  return (
    <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0b1f3a]/95 shadow-xl backdrop-blur-md">
      <Link to={`/tournaments/${t.id}`} className="group block transition-colors hover:bg-white/[0.02]">
        <div
          className={`relative w-full overflow-hidden ${
            banner
              ? "aspect-[16/9] bg-[#071529]"
              : "min-h-[120px] bg-gradient-to-br from-[#102a4e] to-[#071529]"
          }`}
        >
          {banner && (
            <>
              <img
                src={banner}
                alt={t.name}
                className="h-full w-full object-cover object-[50%_28%] transition-transform duration-500 ease-out group-hover:scale-[1.03]"
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#071529]/75 to-transparent" aria-hidden="true" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#071529] via-[#071529]/55 via-35% to-transparent" aria-hidden="true" />
            </>
          )}
          <div className="absolute inset-x-4 top-3 flex items-center justify-between gap-3">
            <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.08em] ${st.pill}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${st.dot}`} aria-hidden="true" />
              {st.label}
            </span>
            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#071529]/70 px-2.5 py-0.5 text-[11px] font-semibold text-white ring-1 ring-white/15 backdrop-blur-sm">
              All matches <LuChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 px-5 pb-3.5">
            <h2 className="truncate font-display text-2xl font-bold uppercase tracking-[0.02em] text-white">
              {t.name}
            </h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-200/90">
              <span className="inline-flex items-center gap-1">
                <LuCalendar className="h-3 w-3 text-[#f0d17a]" aria-hidden="true" />
                {dateRange(t.startDate, t.endDate)}
              </span>
              {t.venue && (
                <span className="inline-flex items-center gap-1">
                  <LuMapPin className="h-3 w-3 text-[#f0d17a]" aria-hidden="true" />
                  {t.venue}
                </span>
              )}
            </p>
          </div>
        </div>

        <div className={`h-[2.5px] w-full ${st.seam}`} aria-hidden="true" />

        {(liveMatches.length > 0 || next || t.champion) && (
          <div className="px-5 py-3.5">
            {liveMatches.length > 0 ? (
              <MatchScoreRows liveMatches={liveMatches} dark />
            ) : next ? (
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#f0d17a]">
                  Next · {shortDate(next.date)}
                  {next.time ? `, ${clock12(next.time)}` : ""}
                </p>
                <p className="mt-0.5 truncate text-sm font-bold text-white" title={`${next.team1Name} v ${next.team2Name}`}>
                  <span className="sm:hidden">{shortTeamName(next.team1Name)}</span>
                  <span className="hidden sm:inline">{next.team1Name}</span>{" "}
                  <span className="font-normal text-slate-400">vs</span>{" "}
                  <span className="sm:hidden">{shortTeamName(next.team2Name)}</span>
                  <span className="hidden sm:inline">{next.team2Name}</span>
                </p>
              </div>
            ) : (
              <p className="flex items-center gap-1.5 text-sm font-bold text-[#f0d17a]">
                <LuTrophy className="h-4 w-4 shrink-0" aria-hidden="true" />
                Champion: {t.champion}
              </p>
            )}
          </div>
        )}
      </Link>

      {streams.length > 0 && (
        <div className="flex flex-col gap-1.5 border-t border-white/10 bg-black/25 px-4 py-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-3 sm:gap-y-2 sm:px-5 sm:py-3">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.09em] text-slate-300">
            Watch live
          </span>
          <YouTubeStreamButtons streams={streams} dark compact />
        </div>
      )}
    </div>
  );
}
