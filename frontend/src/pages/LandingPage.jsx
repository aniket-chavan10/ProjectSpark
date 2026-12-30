import { Link } from "react-router-dom";
import { useMemo, useRef } from "react";
import {
  LuArrowRight,
  LuCalendarCog,
  LuChartNoAxesColumn,
  LuChevronLeft,
  LuChevronRight,
  LuMegaphone,
  LuShield,
  LuTrophy,
  LuUsers,
} from "react-icons/lu";
import { publicApi, shortDate } from "../api/sparkApi";
import { PlayerRankingTable, TeamRankingTable } from "../components/Public/Rankings";
import { useLiveMatches } from "../components/Public/LiveMatchCard";
import { TournamentCard } from "../components/Public/TournamentCard";
import HomeCarousel from "../components/Public/HomeCarousel";
import NoticeTicker from "../components/Public/NoticeTicker";
import MonthlySpecialCard from "../components/Public/MonthlySpecialCard";
import { Empty, ErrorBox, Loading, PublicLayout, ResultCard, Section, TeamLogo, TeamName, useLoad } from "../components/Public/ui";

const AUDIENCE = [
  {
    icon: LuUsers,
    title: "For Teams",
    text: "Register your village club, manage squads and track every match scorecard, milestone and team ranking.",
    link: { to: "/sign-up", label: "Register a team" },
  },
  {
    icon: LuCalendarCog,
    title: "For Hosts",
    text: "Reserve dates with the association, configure groups and schedules, and manage live scoring with ease.",
    link: { to: "/sign-in", label: "Team admin login" },
  },
  {
    icon: LuChartNoAxesColumn,
    title: "For Fans",
    text: "Follow live match updates, full scorecards, official batting and bowling rankings, and season honours.",
    link: { to: "/results", label: "Explore results" },
  },
];

/** Compact ICC/BCCI-style horizontal Match Centre strip (static, scrollable — no moving marquee). */
function MatchCentreStrip({ liveMatches = [], recentResults = [] }) {
  const scrollerRef = useRef(null);
  const items = useMemo(() => {
    const live = liveMatches.map((m) => ({ ...m, _kind: "live" }));
    const results = recentResults.slice(0, Math.max(0, 8 - live.length)).map((m) => ({ ...m, _kind: "result" }));
    return [...live, ...results];
  }, [liveMatches, recentResults]);

  if (items.length === 0) return null;

  const slide = (dir) => {
    if (!scrollerRef.current) return;
    scrollerRef.current.scrollBy({ left: dir * 480, behavior: "smooth" });
  };

  return (
    <div className="group/strip relative border-b border-slate-200 bg-white">
      <div
        ref={scrollerRef}
        className="mx-auto flex max-w-[1600px] items-stretch gap-3 overflow-x-auto px-4 py-2.5 [scrollbar-width:none] sm:px-6 lg:px-10 [&::-webkit-scrollbar]:hidden"
      >
        <div className="hidden shrink-0 flex-col justify-center border-r border-slate-200 pr-4 sm:flex">
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#0b1f3a]">Match</span>
          <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#b8922f]">Centre</span>
        </div>

        <div className="flex items-stretch gap-2.5">
          {items.map((m) => {
            const isLive = m._kind === "live";
            const scoreOf = (teamId) => (m.innings || []).find((i) => Number(i.teamId) === Number(teamId));
            return (
              <Link
                key={`${m._kind}-${m.matchId}`}
                to={`/matches/${m.matchId}`}
                className={`group flex w-[228px] shrink-0 flex-col justify-between rounded-lg border px-3 py-2 transition ${
                  isLive
                    ? "border-red-200 bg-red-50/40 hover:border-red-300"
                    : "border-slate-200 bg-slate-50/70 hover:border-[#0f3460]/35 hover:bg-white"
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider">
                  {isLive ? (
                    <span className="inline-flex items-center gap-1 text-red-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-red-600" aria-hidden="true" />
                      Live
                    </span>
                  ) : (
                    <span className="text-slate-500">Result</span>
                  )}
                  <span className="truncate font-semibold text-slate-400">
                    {m.stageLabel || m.tournament || shortDate(m.date)}
                  </span>
                </div>

                <div className="space-y-1">
                  {(m.teams || []).slice(0, 2).map((t) => {
                    const s = scoreOf(t.id);
                    const won = !isLive && Number(m.winnerTeamId) === Number(t.id);
                    return (
                      <div key={t.id} className="flex items-center justify-between gap-2">
                        <span className="flex min-w-0 items-center gap-1.5">
                          <TeamLogo team={t} size={18} />
                          <TeamName
                            name={t.name}
                            compact
                            className={`truncate text-xs ${won ? "font-bold text-[#0b1f3a]" : "font-medium text-slate-600"}`}
                          />
                        </span>
                        <span className={`shrink-0 text-xs tabular-nums ${won ? "font-bold text-[#0b1f3a]" : "font-semibold text-slate-500"}`}>
                          {s ? `${s.runs}/${s.wickets}` : "—"}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <p className={`mt-1.5 truncate border-t pt-1 text-[10.5px] font-semibold ${
                  isLive ? "border-red-100 text-red-700" : "border-slate-200/70 text-[#0f3460]"
                }`}>
                  {isLive ? "Follow live score" : m.result || "View scorecard"}
                </p>
              </Link>
            );
          })}
        </div>

        <Link
          to="/results"
          className="flex shrink-0 items-center justify-center rounded-lg border border-dashed border-slate-300 px-3.5 text-xs font-bold uppercase tracking-wider text-[#0f3460] transition hover:border-[#0f3460] hover:bg-slate-50"
        >
          All
          <LuChevronRight className="ml-0.5 h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Subtle hover-only desktop arrows for scrollbar-free horizontal browsing */}
      <button
        type="button"
        onClick={() => slide(-1)}
        aria-label="Scroll matches left"
        className="absolute left-1.5 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#0b1f3a] opacity-0 shadow-sm backdrop-blur-sm transition hover:bg-white md:flex md:group-hover/strip:opacity-100"
      >
        <LuChevronLeft className="h-4 w-4" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => slide(1)}
        aria-label="Scroll matches right"
        className="absolute right-1.5 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-[#0b1f3a] opacity-0 shadow-sm backdrop-blur-sm transition hover:bg-white md:flex md:group-hover/strip:opacity-100"
      >
        <LuChevronRight className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Official ICC/BCCI-inspired public home page. */
export default function LandingPage() {
  const { data, error, loading, reload } = useLoad(() => publicApi.overview(), []);
  const homeContent = useLoad(() => publicApi.homeContent(), []);
  const liveMatches = useLiveMatches(data && data.live, reload);

  // Merge live Socket.IO match scores into their parent tournament cards
  const tournaments = useMemo(() => {
    const list = (data && data.featuredTournaments) || [];
    const byTournament = {};
    liveMatches.forEach((m) => {
      const tid = Number(m.tournamentId);
      if (tid) (byTournament[tid] ||= []).push(m);
    });
    return list.map((t) => {
      const liveList = byTournament[Number(t.id)] || [];
      return liveList.length > 0 ? { ...t, status: "live", liveMatches: liveList } : { ...t, liveMatches: [] };
    });
  }, [data, liveMatches]);

  const slides = homeContent.data?.slides || [];
  const ticker = homeContent.data?.ticker || { text: "", active: false };
  const teamCard = data?.monthlyStars?.cards?.find((c) => c.category === "best_team" || c.isTeam);
  const playerCards = data?.monthlyStars?.cards?.filter((c) => c.category !== "best_team" && !c.isTeam) || [];

  const hero = (
    <>
      <NoticeTicker text={ticker.text} active={ticker.active} />
      {data && <MatchCentreStrip liveMatches={liveMatches} recentResults={data.recentResults || []} />}
      <HomeCarousel slides={slides} />
    </>
  );

  return (
    <PublicLayout hero={hero} fullBleed>
      <div className="mx-auto max-w-[1600px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
        {loading && <Loading />}
        {error && <ErrorBox>{error}</ErrorBox>}

        {data && (
          <>
            {data.announcements.length > 0 && (() => {
              const latest = data.announcements[0];
              const moreCount = data.announcements.length - 1;
              return (
                <section className="mb-6 sm:mb-8" aria-label="Latest notice">
                  <Link
                    to={`/notices#notice-${latest.id}`}
                    className="group flex items-center gap-3 rounded-lg border border-slate-200 border-l-[3px] border-l-[#0b1f3a] bg-white px-3 py-2.5 shadow-[0_1px_2px_rgba(11,31,58,0.03)] transition hover:border-slate-300 hover:bg-slate-50/70 sm:px-4 sm:py-3"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#0b1f3a]/5 text-[#0b1f3a] sm:h-8 sm:w-8">
                      <LuMegaphone className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-[13px] font-bold text-[#0b1f3a] sm:text-sm">
                          {latest.title}
                        </p>
                        <span className="shrink-0 text-[10.5px] font-medium text-slate-400 sm:text-xs">
                          {shortDate(latest.createdAt)}
                        </span>
                      </div>
                      {latest.body && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-slate-500 sm:text-[13px]">
                          {latest.body}
                        </p>
                      )}
                    </div>
                    {moreCount > 0 && (
                      <span className="shrink-0 rounded-full bg-[#0b1f3a]/5 px-2 py-0.5 text-[10.5px] font-bold text-[#0b1f3a]">
                        +{moreCount} more
                      </span>
                    )}
                    <LuChevronRight
                      className="h-4 w-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-[#0b1f3a]"
                      aria-hidden="true"
                    />
                  </Link>
                </section>
              );
            })()}

            {tournaments.length > 0 && (
              <Section title="Tournaments" link={{ to: "/tournaments", label: "All tournaments" }}>
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
                  {tournaments.map((t) => (
                    <TournamentCard key={t.id} t={t} />
                  ))}
                </div>
              </Section>
            )}

            <Section title="Latest Results" link={{ to: "/results", label: "All results" }}>
              {data.recentResults.length === 0 && <Empty>No finished matches yet.</Empty>}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {data.recentResults.map((m) => (
                  <ResultCard key={m.matchId} m={m} />
                ))}
              </div>
            </Section>
          </>
        )}
      </div>

      {/* Dedicated dark navy honour band for Monthly Stars */}
      {data && data.monthlyStars && data.monthlyStars.cards && data.monthlyStars.cards.length > 0 && (
        <section className="overflow-x-clip border-y border-white/10 bg-[#071529] py-12 text-white">
          <div className="mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-10">
            <Section
              title={`Stars of ${data.monthlyStars.monthLabel}`}
              link={{ to: "/monthly-stars", label: "View all honours" }}
              dark
              className="!mb-0"
            >
              <div className="space-y-6 pt-2">
                {teamCard && (
                  <div className="mx-auto w-full max-w-[560px]">
                    <MonthlySpecialCard card={teamCard} />
                  </div>
                )}
                {playerCards.length > 0 && (
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {playerCards.map((c) => (
                      <MonthlySpecialCard key={c.id} card={c} />
                    ))}
                  </div>
                )}
              </div>
            </Section>
          </div>
        </section>
      )}

      <div className="mx-auto max-w-[1600px] px-4 py-10 sm:px-6 lg:px-10">
        {data && (
          <>
            {data.champions.length > 0 && (
              <Section title="Tournament Winners" link={{ to: "/tournaments", label: "All tournaments" }}>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {data.champions.map((t) => (
                    <Link
                      key={t.id}
                      to={`/tournaments/${t.id}`}
                      className="group relative flex items-center justify-between gap-3 overflow-hidden rounded-xl border border-[#0b1f3a]/10 bg-[#0b1f3a] px-5 py-4 text-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
                    >
                      <span className="absolute inset-x-0 top-0 h-[3px] bg-[#d4af57]" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold leading-snug text-white sm:text-[15px]">
                          {t.name}
                        </p>
                        {t.startDate && (
                          <p className="mt-0.5 text-[11px] font-medium text-slate-300">
                            {shortDate(t.startDate)}
                          </p>
                        )}
                      </div>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#d4af57]/15 text-[#d4af57] transition group-hover:bg-[#d4af57]/25">
                        <LuTrophy className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </Link>
                  ))}
                </div>
              </Section>
            )}

            <div className="mb-12 grid gap-8 lg:grid-cols-3">
              <Section title="Top Teams" link={{ to: "/rankings", label: "Full table" }} className="!mb-0 lg:col-span-1">
                <TeamRankingTable items={data.topTeams} compact />
              </Section>
              <Section title="Top Batters" link={{ to: "/rankings?tab=batting", label: "Full table" }} className="!mb-0">
                <PlayerRankingTable category="batting" items={data.topBatters} compact />
              </Section>
              <Section title="Top Bowlers" link={{ to: "/rankings?tab=bowling", label: "Full table" }} className="!mb-0">
                <PlayerRankingTable category="bowling" items={data.topBowlers} compact />
              </Section>
            </div>
          </>
        )}

        <section className="mb-10" aria-label="About the portal">
          <div className="mb-4 flex items-center gap-3 border-b border-slate-200 pb-3">
            <span className="h-5 w-[3px] rounded-full bg-[#d4af57]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-[0.06em] text-[#0b1f3a] sm:text-[26px]">
              One Platform for the Association
            </h2>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {AUDIENCE.map((a) => (
              <div
                key={a.title}
                className="flex flex-col rounded-xl border border-slate-200 border-t-2 border-t-[#0b1f3a] bg-white p-6 shadow-[0_1px_2px_rgba(11,31,58,0.04)]"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-[#0b1f3a]/5 text-[#0b1f3a]">
                  <a.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-bold text-[#0b1f3a]">{a.title}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{a.text}</p>
                <Link
                  to={a.link.to}
                  className="mt-5 inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-[#0f3460] hover:underline"
                >
                  {a.link.label}
                  <LuChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </section>

        {/* Clean registration CTA — no running stripes or glow blobs */}
        <section className="relative overflow-hidden rounded-xl border border-[#0b1f3a]/15 bg-[#0b1f3a] px-6 py-9 text-white sm:px-10 sm:py-11">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/50 to-transparent" aria-hidden="true" />
          <div className="relative flex flex-wrap items-center justify-between gap-6">
            <div className="max-w-xl">
              <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.22em] text-[#d4af57]">
                <LuShield className="h-3.5 w-3.5" aria-hidden="true" />
                Association Membership
              </p>
              <h2 className="mt-2 font-display text-3xl font-extrabold uppercase leading-tight tracking-wide text-white sm:text-4xl">
                Register your team for the season
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Submit your village club request to join the association. Once approved, your team admin receives portal access for squad management and tournament entries.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/sign-up"
                className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-bold text-[#071529] transition hover:bg-slate-100"
              >
                Register a team
                <LuArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/sign-in"
                className="inline-flex items-center rounded-lg border border-white/25 bg-white/[0.04] px-5 py-3 text-sm font-bold text-white transition hover:border-white/40 hover:bg-white/10"
              >
                Team admin login
              </Link>
            </div>
          </div>
        </section>
      </div>
    </PublicLayout>
  );
}
