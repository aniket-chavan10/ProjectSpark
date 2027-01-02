import { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  LuArrowLeft,
  LuArrowRight,
  LuCalendar,
  LuCircleCheck,
  LuClock,
  LuMapPin,
  LuMaximize2,
  LuShield,
  LuTrophy,
  LuUsers,
} from "react-icons/lu";
import { fileUrl, publicApi, shortDate } from "../../api/sparkApi";
import { LiveMatchCard, useLiveMatches } from "../../components/Public/LiveMatchCard";
import { PlayerRankingTable, rowThemeOf } from "../../components/Public/Rankings";
import { TeamStarBadge } from "../../components/Public/MonthlyStarBadge";
import { WatchMatchButton, YouTubeStreamButtons } from "../../components/Public/TournamentCard";
import TournamentPrizes from "../../components/Public/TournamentPrizes";
import ShareProfileButton from "../../components/Public/ShareProfileButton";
import ImageLightbox from "../../components/ui/ImageLightbox";
import { Empty, ErrorBox, Loading, Medal, PlayerPhoto, PublicLayout, TeamLogo, TeamName, useLoad } from "../../components/Public/ui";
import { shortTeamName } from "../../components/Scoring/scoreUtils";
import { PlayerAchievementCrest } from "../../components/AdminDashboard/AchievementBadge";
import { StatusPill } from "./TournamentsPage";

const STAGES = [
  ["final", "Final"],
  ["third_place", "Third-place match"],
  ["semi", "Semi-finals"],
  ["group", "Group matches"],
];

function formatTime12(hhmm) {
  if (!hhmm) return "";
  const [hStr, mStr] = String(hhmm).split(":");
  const h = Number(hStr);
  if (Number.isNaN(h)) return String(hhmm);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr || "00"} ${ampm}`;
}

function shortMatchDate(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

function TbdLogo({ size = 32, dark = false }) {
  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center rounded-full border border-dashed ${
        dark ? "border-white/25 bg-white/[0.06] text-white/40" : "border-slate-300 bg-slate-50 text-slate-400"
      }`}
      aria-hidden="true"
    >
      <LuShield className={size >= 38 ? "h-4 w-4" : "h-3.5 w-3.5"} />
    </span>
  );
}

function MatchCard({ f, featured = false }) {
  const isLive = f.status === "live";
  const isDone = f.status === "completed";
  const isFinal = f.stage === "final";
  const dark = featured && isFinal;

  const t1Won = isDone && f.winnerTeamId && f.team1 && f.winnerTeamId === f.team1.id;
  const t2Won = isDone && f.winnerTeamId && f.team2 && f.winnerTeamId === f.team2.id;

  const metaParts = [
    `Match ${f.matchNo}`,
    f.group ? `Group ${f.group}` : null,
    f.stage === "group" && f.round ? `R${f.round}` : null,
    f.overs ? `${f.overs} ov` : null,
  ].filter(Boolean);

  const whenText = f.date
    ? `${shortMatchDate(f.date)}${f.time ? ` · ${formatTime12(f.time)}` : ""}`
    : "Schedule TBD";

  const statusChip = isLive ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
      <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
      Live
    </span>
  ) : isDone ? (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
        dark ? "bg-emerald-400/20 text-emerald-300" : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
      }`}
    >
      Result
    </span>
  ) : (
    <span
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
        dark ? "bg-amber-400/20 text-amber-200 ring-1 ring-inset ring-amber-400/35" : "bg-slate-100 text-slate-600"
      }`}
    >
      Upcoming
    </span>
  );

  const teamRow = (team, won, lost) => (
    <div className="flex min-w-0 items-center gap-2.5">
      {team ? (
        <TeamLogo team={{ id: team.id, name: team.name, logo: team.logo }} size={featured ? 38 : 30} />
      ) : (
        <TbdLogo size={featured ? 38 : 30} dark={dark} />
      )}
      {team ? (
        <TeamName
          name={team.name}
          className={`min-w-0 flex-1 truncate ${featured ? "text-sm sm:text-base" : "text-sm"} ${
            dark
              ? won
                ? "font-extrabold text-white"
                : lost
                  ? "font-medium text-white/55"
                  : "font-bold text-white"
              : won
                ? "font-extrabold text-slate-950"
                : lost
                  ? "font-medium text-slate-400"
                  : "font-bold text-slate-900"
          }`}
        />
      ) : (
        <span
          className={`min-w-0 flex-1 truncate italic ${featured ? "text-sm sm:text-base" : "text-sm"} ${
            dark ? "text-white/50" : "text-slate-400"
          }`}
        >
          To be decided
        </span>
      )}
      {won && (
        <LuCircleCheck
          className={`h-4 w-4 shrink-0 ${dark ? "text-amber-400" : "text-emerald-600"}`}
          aria-label="Winner"
        />
      )}
    </div>
  );

  const openLink = f.matchId ? `/matches/${f.matchId}` : null;

  const cardInner = (
    <article
      className={`group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border transition ${
        dark
          ? "border-amber-400/40 bg-gradient-to-br from-[#231807] via-[#12131f] to-[#0a0d16] text-white shadow-lg"
          : isLive
            ? "border-red-300 bg-white shadow-sm ring-1 ring-red-200/70"
            : "border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
      } ${openLink ? (dark ? "hover:border-amber-300" : "hover:border-orange-300 hover:shadow-md") : ""}`}
    >
      {/* Top meta row */}
      <div
        className={`flex items-center justify-between gap-2 border-b px-4 py-2.5 ${
          dark ? "border-white/10 bg-white/[0.04]" : "border-slate-100 bg-slate-50/70"
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          {dark && <LuTrophy className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />}
          <span
            className={`truncate text-[11px] font-bold uppercase tracking-wider ${
              dark ? "text-amber-300" : "text-slate-500"
            }`}
          >
            {dark ? `Grand Final · ${metaParts.join(" · ")}` : metaParts.join(" · ")}
          </span>
        </div>
        {statusChip}
      </div>

      {/* Teams (clickable to scorecard when live/completed) */}
      {openLink ? (
        <Link to={openLink} className={`flex flex-1 flex-col justify-center space-y-2.5 px-4 ${featured ? "py-5" : "py-3.5"}`}>
          {teamRow(f.team1, t1Won, isDone && t2Won)}
          {teamRow(f.team2, t2Won, isDone && t1Won)}
        </Link>
      ) : (
        <div className={`flex flex-1 flex-col justify-center space-y-2.5 px-4 ${featured ? "py-5" : "py-3.5"}`}>
          {teamRow(f.team1, t1Won, isDone && t2Won)}
          {teamRow(f.team2, t2Won, isDone && t1Won)}
        </div>
      )}

      {/* Footer: Result / Live / Date & Time + Watch match + Scorecard */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-xs ${
          dark ? "border-white/10 bg-white/[0.03]" : "border-slate-100 bg-slate-50/40"
        }`}
      >
        {isLive ? (
          <span className="font-bold text-red-600">Match in progress</span>
        ) : isDone ? (
          <span className={`min-w-0 flex-1 truncate font-semibold ${dark ? "text-amber-200" : "text-emerald-700"}`}>
            {(() => {
              const raw = f.result || "Completed";
              let short = raw;
              [f.team1, f.team2].forEach((tm) => {
                if (!tm?.name) return;
                const abbr = shortTeamName(tm.name);
                if (abbr && abbr !== tm.name) short = short.replace(tm.name, abbr);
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
        ) : (
          <span className={`inline-flex items-center gap-1.5 font-medium ${dark ? "text-slate-300" : "text-slate-500"}`}>
            <LuClock className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
            {whenText}
          </span>
        )}

        <div className="flex shrink-0 items-center gap-2">
          {f.watchUrl && (
            <WatchMatchButton url={f.watchUrl} offsetSeconds={f.watchOffsetSeconds} dark={dark} compact />
          )}
          {openLink && (
            <Link
              to={openLink}
              className={`inline-flex shrink-0 items-center gap-1 font-bold transition group-hover:translate-x-0.5 ${
                dark ? "text-amber-300" : isLive ? "text-red-600" : "text-orange-600"
              }`}
            >
              Scorecard
              <LuArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </article>
  );

  return cardInner;
}

function daysUntilLabel(startIso, status) {
  if (status === "completed" || status === "live" || !startIso) return null;
  const s = String(startIso).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  const [y, m, d] = s.split("-").map(Number);
  const start = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((start - today) / 86400000);
  if (diff === 0) return "Starts today";
  if (diff === 1) return "Starts tomorrow";
  if (diff > 1 && diff <= 60) return `Starts in ${diff} days`;
  return null;
}

/** One tournament: stadium hero, filters, knockout showcase, group match cards, points table & top players. */
export default function TournamentPage() {
  const { id } = useParams();
  const { data: t, error, loading, reload } = useLoad(() => publicApi.tournament(id), [id]);
  const liveMatches = useLiveMatches(t && t.liveMatches, reload);
  const [tab, setTab] = useState("matches");
  const [statusFilter, setStatusFilter] = useState("all");
  const [groupFilter, setGroupFilter] = useState("all");
  const [bannerOpen, setBannerOpen] = useState(false);

  const fixtures = useMemo(() => (t && t.fixtures) || [], [t]);

  const counts = useMemo(() => {
    let live = 0;
    let completed = 0;
    let upcoming = 0;
    const groups = new Set();
    for (const f of fixtures) {
      if (f.status === "live") live += 1;
      else if (f.status === "completed") completed += 1;
      else upcoming += 1;
      if (f.group) groups.add(f.group);
    }
    return { total: fixtures.length, live, completed, upcoming, groups: [...groups].sort() };
  }, [fixtures]);

  const filteredFixtures = useMemo(() => {
    return fixtures.filter((f) => {
      if (statusFilter === "live" && f.status !== "live") return false;
      if (statusFilter === "completed" && f.status !== "completed") return false;
      if (statusFilter === "upcoming" && (f.status === "live" || f.status === "completed")) return false;
      if (groupFilter !== "all" && f.stage === "group" && f.group !== groupFilter) return false;
      if (groupFilter !== "all" && f.stage !== "group") return false;
      return true;
    });
  }, [fixtures, statusFilter, groupFilter]);

  const progressPct = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0;
  const bannerUrl = t && t.banner ? fileUrl(t.banner) : null;
  const prizes = (t && Array.isArray(t.prizes) && t.prizes) || [];
  const countdownText = t ? daysUntilLabel(t.startDate, t.status) : null;

  return (
    <PublicLayout>
      {loading && <Loading />}
      {error && <ErrorBox>{error}</ErrorBox>}
      {t && (
        <>
          <Link
            to="/tournaments"
            className="mb-3 inline-flex items-center gap-1.5 text-sm font-bold text-orange-600 hover:underline"
          >
            <LuArrowLeft className="h-4 w-4" aria-hidden="true" />
            All tournaments
          </Link>

          {/* Split Stadium Hero: Clean info & YouTube links LEFT · Full uncropped banner RIGHT */}
          <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d2546] via-[#091b33] to-[#050f1e] text-white shadow-raised sm:rounded-3xl">
            <div className={`grid ${bannerUrl ? "lg:grid-cols-[1fr_480px] xl:grid-cols-[1fr_540px]" : ""}`}>
              {/* Banner: top on phone, right side on desktop — object-contain so heads & Marathi text never crop */}
              {bannerUrl && (
                <div className="relative order-1 flex min-w-0 items-center justify-center bg-[#040d1b] lg:order-2 lg:border-l lg:border-white/10">
                  <button
                    type="button"
                    onClick={() => setBannerOpen(true)}
                    aria-label={`View full banner for ${t.name}`}
                    className="group relative block aspect-[16/9] w-full overflow-hidden focus:outline-none lg:aspect-auto lg:h-full lg:min-h-[260px]"
                  >
                    <img
                      src={bannerUrl}
                      alt={t.name}
                      className="h-full w-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.015]"
                    />
                    <span className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#071529]/70 text-white ring-1 ring-white/20 backdrop-blur-sm transition group-hover:bg-[#071529]/90">
                      <LuMaximize2 className="h-4 w-4" aria-hidden="true" />
                    </span>
                  </button>
                </div>
              )}

              {/* Left details deck (below banner on phone) */}
              <div className="order-2 flex min-w-0 flex-col justify-between gap-5 p-4 sm:p-6 lg:order-1 lg:p-7">
                <div>
                  {/* Status + countdown + minimal share button */}
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusPill status={t.status} />
                      {counts.live > 0 ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">
                          <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
                          {counts.live} live now
                        </span>
                      ) : countdownText ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-slate-200 ring-1 ring-inset ring-white/15">
                          <LuClock className="h-3 w-3 text-[#f0d17a]" aria-hidden="true" />
                          {countdownText}
                        </span>
                      ) : null}
                    </div>
                    <ShareProfileButton
                      title={t.name}
                      text={`Follow ${t.name}${t.venue ? ` at ${t.venue}` : ""} on Spark Cricket Association`}
                      dark
                    />
                  </div>

                  {/* Tournament title */}
                  <h1 className="mt-3 font-display text-3xl font-extrabold uppercase leading-[1.02] tracking-wide sm:text-4xl xl:text-[46px]">
                    {t.name}
                  </h1>
                  {t.host && (
                    <p className="mt-1.5 text-xs font-medium text-slate-300">
                      Organized by <span className="font-semibold text-white">{t.host}</span>
                    </p>
                  )}

                  {/* Structured fact strip: Dates + Teams side by side, Venue full width on phone so long names fit */}
                  <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-white/10 pt-3.5 sm:grid-cols-3 sm:gap-y-3 sm:pt-4">
                    <div>
                      <dt className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400 sm:text-[10px]">
                        <LuCalendar className="h-3 w-3 shrink-0 text-[#f0d17a]" aria-hidden="true" />
                        Dates
                      </dt>
                      <dd className="mt-0.5 text-xs font-bold text-white sm:text-[13px]">
                        {shortDate(t.startDate)} – {shortDate(t.endDate)}
                      </dd>
                    </div>
                    <div className="sm:order-3">
                      <dt className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400 sm:text-[10px]">
                        <LuUsers className="h-3 w-3 shrink-0 text-[#f0d17a]" aria-hidden="true" />
                        Teams
                      </dt>
                      <dd className="mt-0.5 text-xs font-bold text-white tabular-nums sm:text-[13px]">
                        {t.teams} registered
                      </dd>
                    </div>
                    {t.venue && (
                      <div className="col-span-2 sm:order-2 sm:col-span-1">
                        <dt className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400 sm:text-[10px]">
                          <LuMapPin className="h-3 w-3 shrink-0 text-[#f0d17a]" aria-hidden="true" />
                          Venue
                        </dt>
                        <dd className="mt-0.5 break-words text-xs font-bold leading-snug text-white sm:text-[13px]">
                          {t.venue}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                {/* Useful bottom area: YouTube live stream buttons + match progress */}
                {(counts.total > 0 || (t.streams && t.streams.length > 0)) && (
                  <div className="space-y-3 border-t border-white/10 pt-3.5">
                    {t.streams && t.streams.length > 0 && (
                      <div>
                        <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                          Watch live on YouTube
                        </p>
                        <YouTubeStreamButtons streams={t.streams} dark compact />
                      </div>
                    )}

                    {counts.total > 0 && (
                      <div>
                        <div className="flex items-baseline justify-between text-[11px] font-semibold">
                          <span className="uppercase tracking-wider text-slate-400">Match progress</span>
                          <span className="tabular-nums text-white">
                            {counts.completed}/{counts.total} played
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-spark-grad transition-all"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Winners & Tournament Awards strip (shown once decided) */}
            {(t.positions.length > 0 || (Array.isArray(t.awards) && t.awards.length > 0)) && (
              <div className="space-y-4 border-t border-white/10 px-4 py-4 sm:px-6 lg:px-7">
                {t.positions.length > 0 && (
                  <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                    {t.positions.map((p) => (
                      <Link
                        key={p.position}
                        to={`/teams/${p.teamId}`}
                        className="flex min-w-0 items-center gap-3 rounded-xl bg-white/10 px-3.5 py-2.5 ring-1 ring-inset ring-white/10 transition hover:bg-white/15"
                      >
                        <span className="shrink-0 text-xl">
                          <Medal position={p.position} />
                        </span>
                        <TeamLogo team={{ id: p.teamId, name: p.teamName, logo: p.logo }} size={36} />
                        <span className="min-w-0 flex-1">
                          <TeamName name={p.teamName} className="block truncate text-sm font-bold text-white" />
                          <span className="block text-[10px] font-semibold uppercase tracking-wider text-amber-300/80">
                            {p.position === 1 ? "1st Place" : p.position === 2 ? "2nd Place" : p.position === 3 ? "3rd Place" : `${p.position}th Place`}
                          </span>
                        </span>
                      </Link>
                    ))}
                  </div>
                )}

                {Array.isArray(t.awards) && t.awards.length > 0 && (
                  <div>
                    <p className="mb-2.5 text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#d4af57]">
                      Tournament Awards
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      {t.awards.map((a) => (
                        <Link
                          key={a.key}
                          to={`/players/${a.playerId}`}
                          className="group flex min-w-0 items-center gap-3 rounded-xl border border-[#d4af57]/35 bg-gradient-to-br from-[#d4af57]/15 via-white/[0.06] to-transparent px-3 py-2.5 transition hover:border-[#d4af57]/65 hover:bg-white/10"
                        >
                          <PlayerAchievementCrest category={a.key} source="season_award" size={44} />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[10px] font-extrabold uppercase tracking-wider text-[#f0c243]">
                              {a.label}
                            </p>
                            <p className="truncate text-sm font-bold text-white">{a.playerName}</p>
                            {a.valueText && (
                              <p className="truncate text-[11px] text-slate-300">{a.valueText}</p>
                            )}
                          </div>
                          <PlayerPhoto player={{ name: a.playerName, photo: a.photo }} size={34} />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
            <div className="h-1 bg-spark-grad" aria-hidden="true" />
          </section>

          {/* Prizes & Sponsors — ALWAYS visible right at the front, compactly designed */}
          <TournamentPrizes prizes={prizes} />

          {/* Crisp underline tabs */}
          <div className="mt-6 min-w-0 border-b border-slate-200">
            <nav className="-mb-px flex gap-3.5 overflow-x-auto sm:gap-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Tournament sections">
              {[
                { id: "matches", label: "Matches", count: counts.total },
                { id: "points", label: "Points earned", count: t.pointsEarned.length || null },
                { id: "players", label: "Top players", count: null },
              ].map((item) => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-0.5 pb-3 text-[13px] font-bold transition-colors sm:gap-2 sm:px-1 sm:text-sm ${
                      active
                        ? "border-orange-500 text-slate-950"
                        : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
                    }`}
                  >
                    <span>{item.label}</span>
                    {item.count != null && item.count > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[10.5px] font-bold tabular-nums sm:px-2 sm:text-[11px] ${
                          active ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* MATCHES TAB */}
          {tab === "matches" && (
            <div className="mt-6 space-y-8">
              {liveMatches.length > 0 && (
                <section>
                  <h2 className="mb-3 flex items-center gap-2 font-display text-2xl font-extrabold uppercase tracking-wide text-slate-950">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-600" aria-hidden="true" />
                    Live now
                  </h2>
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {liveMatches.map((m) => (
                      <LiveMatchCard key={m.matchId} m={m} />
                    ))}
                  </div>
                </section>
              )}

              {fixtures.length > 0 && (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  {/* Status filters */}
                  <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {[
                      { id: "all", label: `All (${counts.total})` },
                      counts.live > 0 && { id: "live", label: `Live (${counts.live})` },
                      { id: "completed", label: `Completed (${counts.completed})` },
                      { id: "upcoming", label: `Upcoming (${counts.upcoming})` },
                    ]
                      .filter(Boolean)
                      .map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setStatusFilter(f.id)}
                          className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                            statusFilter === f.id
                              ? "bg-slate-900 text-white shadow-sm"
                              : "bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                  </div>

                  {/* Group filter chips */}
                  {counts.groups.length > 1 && (
                    <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {["all", ...counts.groups].map((g) => (
                        <button
                          key={g}
                          type="button"
                          onClick={() => setGroupFilter(g)}
                          className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                            groupFilter === g
                              ? "bg-orange-500 text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
                          }`}
                        >
                          {g === "all" ? "All stages" : `Group ${g}`}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {fixtures.length === 0 ? (
                <Empty>The match schedule has not been published yet.</Empty>
              ) : filteredFixtures.length === 0 ? (
                <Empty>No matches match these filters.</Empty>
              ) : (
                STAGES.map(([stage, title]) => {
                  const list = filteredFixtures.filter((f) => f.stage === stage);
                  if (!list.length) return null;
                  const isFinal = stage === "final";
                  const isKnockout = stage === "semi" || stage === "third_place";

                  return (
                    <section key={stage}>
                      <div className="mb-3 flex items-baseline justify-between">
                        <h2 className="font-display text-2xl font-extrabold uppercase tracking-wide text-slate-950">
                          {title}
                        </h2>
                        <span className="text-xs font-semibold text-slate-400 tabular-nums">
                          {list.length} {list.length === 1 ? "match" : "matches"}
                        </span>
                      </div>

                      {isFinal ? (
                        <div className="grid gap-4 lg:grid-cols-2">
                          {list.map((f) => (
                            <MatchCard key={f.fixtureId} f={f} featured />
                          ))}
                        </div>
                      ) : isKnockout ? (
                        <div className="grid gap-4 sm:grid-cols-2">
                          {list.map((f) => (
                            <MatchCard key={f.fixtureId} f={f} featured />
                          ))}
                        </div>
                      ) : (
                        <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                          {list.map((f) => (
                            <MatchCard key={f.fixtureId} f={f} />
                          ))}
                        </div>
                      )}
                    </section>
                  );
                })
              )}
            </div>
          )}

          {/* POINTS TAB */}
          {tab === "points" && (
            <div className="mt-6 min-w-0">
              {t.pointsEarned.length === 0 ? (
                <Empty>No points yet. Teams earn points for every round they clear.</Empty>
              ) : (
                <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                  <ul className="divide-y divide-slate-100">
                    {t.pointsEarned.map((p, i) => {
                      const rank = i + 1;
                      const rt = rowThemeOf(rank);
                      return (
                        <li key={p.teamId} className={rt.li}>
                          <Link
                            to={`/teams/${p.teamId}`}
                            className={`flex min-w-0 items-center gap-2.5 px-3 sm:gap-3.5 sm:px-5 ${rank === 1 ? "py-4" : rank <= 3 ? "py-3.5" : "py-3"}`}
                          >
                            <span
                              className={`inline-flex w-7 shrink-0 items-center justify-center text-sm font-black tabular-nums ${
                                rank === 1
                                  ? "text-amber-300"
                                  : rank === 2
                                    ? "text-slate-700"
                                    : rank === 3
                                      ? "text-orange-700"
                                      : "text-slate-400"
                              }`}
                            >
                              {rank}
                            </span>
                            <span className={`shrink-0 rounded-full ${rt.ring}`}>
                              <TeamLogo team={{ id: p.teamId, name: p.teamName, logo: p.logo }} size={rank === 1 ? 46 : rank <= 3 ? 38 : 34} />
                            </span>
                            <span className={`flex min-w-0 flex-1 items-center gap-2 ${rt.mobileNameCls}`}>
                              <TeamName name={p.teamName} className="truncate" />
                              <span className="hidden sm:inline-flex">
                                <TeamStarBadge teamId={p.teamId} size={rt.badgeSize} />
                              </span>
                            </span>
                            <span className="shrink-0 text-right tabular-nums">
                              <strong className={`block leading-none ${rt.mobileStatCls}`}>{p.points}</strong>
                              <span className={`mt-0.5 block text-[10px] font-bold uppercase tracking-wider ${rt.labelCls}`}>pts</span>
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* TOP PLAYERS TAB */}
          {tab === "players" && (
            <div className="mt-6 grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
              <section className="min-w-0">
                <h2 className="mb-3 font-display text-2xl font-extrabold uppercase tracking-wide text-slate-950">
                  Top run scorers
                </h2>
                <PlayerRankingTable category="batting" items={t.topBatters} compact />
              </section>
              <section className="min-w-0">
                <h2 className="mb-3 font-display text-2xl font-extrabold uppercase tracking-wide text-slate-950">
                  Top wicket takers
                </h2>
                <PlayerRankingTable category="bowling" items={t.topBowlers} compact />
              </section>
            </div>
          )}

          {bannerOpen && bannerUrl && (
            <ImageLightbox
              src={bannerUrl}
              title={t.name}
              alt={t.name}
              onClose={() => setBannerOpen(false)}
            />
          )}
        </>
      )}
    </PublicLayout>
  );
}
