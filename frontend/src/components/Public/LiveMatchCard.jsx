// Live match cards, hero live card, and shared Socket.IO live-update hook for public pages.
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { LuArrowRight, LuMapPin } from "react-icons/lu";
import { watchLiveMatches } from "../../api/matchSocket";
import { shortTeamName } from "../Scoring/scoreUtils";
import { YouTubeIcon } from "./TournamentCard";
import { TeamLogo, TeamName } from "./ui";

const oversToBalls = (oversStr) => {
  const [o, b] = String(oversStr || "0").split(".");
  return (parseInt(o, 10) || 0) * 6 + (parseInt(b, 10) || 0);
};

/** Has an innings actually begun (balls bowled, target set, runs/wickets, or 1st innings finished)? */
export function isInningsStarted(inn) {
  if (!inn) return false;
  const balls = Number(inn.ballsBowled ?? oversToBalls(inn.overs)) || 0;
  const runs = Number(inn.runs ?? inn.totalRuns) || 0;
  const wickets = Number(inn.wickets) || 0;
  return balls > 0 || runs > 0 || wickets > 0;
}

/** Pick the truly active innings (does NOT falsely pick an empty pre-created 2nd innings row). */
export function getActiveInnings(inningsList = [], matchTargetScore = null) {
  const i1 = inningsList.find((i) => Number(i.inningsNumber) === 1);
  const i2 = inningsList.find((i) => Number(i.inningsNumber) === 2);
  if (i2) {
    const i2Target = Number(i2.targetScore || matchTargetScore || 0);
    const i1Done = i1 && i1.status === "completed";
    if (isInningsStarted(i2) || i1Done || i2Target > 0) return i2;
  }
  return i1 || inningsList[0] || null;
}

/** Merge a Socket.IO `scoreUpdate` payload into a public match card object. */
export function mergeLiveScore(match, liveData) {
  if (!liveData || Number(liveData.matchId) !== Number(match.matchId)) return match;
  const names = Object.fromEntries((match.teams || []).map((t) => [Number(t.id), t.name]));
  const innings = (liveData.innings || []).map((inn) => ({
    teamId: Number(inn.teamId),
    teamName: names[Number(inn.teamId)] || null,
    inningsNumber: inn.inningsNumber,
    runs: Number(inn.totalRuns) || 0,
    wickets: Number(inn.wickets) || 0,
    ballsBowled: Number(inn.ballsBowled ?? oversToBalls(inn.overs)) || 0,
    overs: inn.overs || "0.0",
    targetScore: inn.targetScore ? Number(inn.targetScore) : null,
    runRate: inn.runRate ?? null,
    requiredRunRate: inn.requiredRunRate ?? null,
    status: inn.status || null,
  }));
  return {
    ...match,
    status: liveData.status || match.status,
    overs: liveData.maxOvers || match.overs,
    targetScore: liveData.targetScore ? Number(liveData.targetScore) : match.targetScore,
    innings,
  };
}

/** Short status line for a live match card (e.g., "Need 14 off 9 balls · RRR 9.33"). */
export function liveSummaryText(m) {
  const innings = m.innings || [];
  const active = getActiveInnings(innings, m.targetScore);
  if (!active) return "Live · Starting soon";

  const runs = Number(active.runs ?? active.totalRuns) || 0;
  const wickets = Number(active.wickets) || 0;
  const balls = Number(active.ballsBowled ?? oversToBalls(active.overs)) || 0;
  const maxBalls = (Number(m.overs) || 0) * 6;
  const crr = balls > 0 ? ((runs * 6) / balls).toFixed(2) : null;

  if (Number(active.inningsNumber) === 2) {
    const target = Number(active.targetScore || m.targetScore || 0);
    if (target > 0) {
      const need = target - runs;
      const left = maxBalls > 0 ? Math.max(maxBalls - balls, 0) : null;
      if (need <= 0) return `Target ${target} chased`;
      if (left !== null) {
        const rrr = left > 0 ? ((need * 6) / left).toFixed(2) : null;
        return `Need ${need} off ${left} ball${left === 1 ? "" : "s"}${rrr ? ` · RRR ${rrr}` : ""}`;
      }
      return `Target ${target} · ${runs}/${wickets} (${active.overs})`;
    }
    return crr ? `2nd innings · CRR ${crr}` : "2nd innings in progress";
  }

  if (balls === 0 && runs === 0 && wickets === 0) return "1st innings · Just started";
  return crr ? `1st innings · CRR ${crr}` : "1st innings in progress";
}

/**
 * Keep a list of live matches updated in real time using ONE shared Socket.IO connection.
 * Also fires `onLiveChange` whenever any match starts or completes so the page can refetch.
 */
export function useLiveMatches(initialMatches, onLiveChange) {
  const [items, setItems] = useState(initialMatches || []);
  const onLiveChangeRef = useRef(onLiveChange);
  onLiveChangeRef.current = onLiveChange;

  useEffect(() => {
    setItems(initialMatches || []);
  }, [initialMatches]);

  const idsKey = (initialMatches || [])
    .map((m) => Number(m.matchId))
    .filter(Boolean)
    .sort((a, b) => a - b)
    .join(",");

  useEffect(() => {
    const ids = idsKey ? idsKey.split(",").map(Number) : [];
    return watchLiveMatches(ids, {
      onScoreboard: (liveData) => {
        setItems((prev) => prev.map((m) => mergeLiveScore(m, liveData)));
        if (liveData.status === "completed" && onLiveChangeRef.current) {
          onLiveChangeRef.current({ matchId: liveData.matchId, status: "completed" });
        }
      },
      onLiveChange: (payload) => {
        if (onLiveChangeRef.current) onLiveChangeRef.current(payload);
      },
    });
  }, [idsKey]);

  return items;
}

const LiveBadge = () => (
  <span className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-red-50 px-2 py-0.5 text-[10.5px] font-bold uppercase tracking-wider text-red-700 ring-1 ring-inset ring-red-200">
    <span className="h-1.5 w-1.5 rounded-full bg-red-600" aria-hidden="true" />
    Live
  </span>
);

/** Crisp, ESPNcricinfo-style clickable live match card (non-animated). */
export function LiveMatchCard({ m }) {
  const scoreOf = (teamId) => (m.innings || []).find((i) => Number(i.teamId) === Number(teamId));
  const activeInnings = getActiveInnings(m.innings || [], m.targetScore);
  const battingId = activeInnings ? Number(activeInnings.teamId) : null;

  return (
    <Link
      to={`/matches/${m.matchId}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors hover:border-slate-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
    >
      <div className="h-[3px] w-full bg-red-600" aria-hidden="true" />
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <span className="truncate text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {m.tournament || "Match"}
          {m.stageLabel ? ` · ${m.stageLabel}` : ""}
        </span>
        <LiveBadge />
      </div>

      <div className="flex-1 space-y-2.5 px-4 py-3.5">
        {(m.teams || []).map((t) => {
          const s = scoreOf(t.id);
          const isBatting = battingId === Number(t.id);
          const hasScore = s && (isBatting || isInningsStarted(s));
          return (
            <div key={t.id} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2.5">
                <TeamLogo team={t} size={28} />
                <TeamName
                  name={t.name}
                  className={`truncate text-[14px] ${isBatting ? "font-semibold text-slate-950" : "font-medium text-slate-600"}`}
                />
                {isBatting && <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-600" aria-hidden="true" />}
              </span>
              <span className={`shrink-0 text-[15px] tabular-nums ${isBatting ? "font-bold text-slate-950" : "font-semibold text-slate-500"}`}>
                {hasScore ? (
                  <>
                    {s.runs}/{s.wickets}
                    <span className="ml-1 text-[11px] font-normal text-slate-500">({s.overs})</span>
                  </>
                ) : (
                  <span className="text-xs font-normal text-slate-400">Yet to bat</span>
                )}
              </span>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50 px-4 py-2 text-xs">
        <span className="truncate font-semibold text-red-700">{liveSummaryText(m)}</span>
        <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-slate-600 group-hover:text-orange-600">
          Scorecard <LuArrowRight className="h-3 w-3" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

/** Glass live match card for the dark hero banner on the Landing page. */
export function LiveHeroCard({ m }) {
  const scoreOf = (teamId) => (m.innings || []).find((i) => Number(i.teamId) === Number(teamId));
  const [a, b] = m.teams || [];

  return (
    <Link
      to={`/matches/${m.matchId}`}
      className="group block rounded-3xl bg-white/[0.07] p-5 ring-1 ring-inset ring-red-400/40 backdrop-blur-md transition hover:bg-white/[0.11] focus:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
    >
      <div className="flex items-center justify-between gap-3 text-[11px] font-extrabold uppercase tracking-[0.2em]">
        <span className="flex items-center gap-2 text-red-300">
          <span className="h-2 w-2 animate-pulse rounded-full bg-red-500 shadow-[0_0_10px_2px_rgba(239,68,68,.75)]" aria-hidden="true" />
          Live now
        </span>
        <span className="inline-flex items-center gap-1 text-ink-200 transition group-hover:text-white">
          Scorecard <LuArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {[a, b].map((t, i) => {
          const s = t ? scoreOf(t.id) : null;
          return (
            <div key={t ? t.id : i} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
              <TeamLogo team={t} size={58} />
              <TeamName
                name={t ? t.name : "TBD"}
                compact
                className="w-full break-words font-display text-base font-extrabold uppercase leading-tight tracking-wide sm:text-lg"
              />
              <span className="tabular-nums font-display text-2xl font-extrabold leading-none text-white">
                {s ? `${s.runs}/${s.wickets}` : "—"}
              </span>
              <span className="text-[11px] font-semibold text-ink-300">{s ? `(${s.overs} ov)` : "Yet to bat"}</span>
            </div>
          );
        })}
        <span className="col-start-2 row-start-1 flex h-8 w-8 items-center justify-center rounded-full bg-white/10 text-[10px] font-extrabold text-ink-200 ring-1 ring-inset ring-white/15">VS</span>
      </div>
      <p className="mt-4 text-center text-xs font-bold text-amber-300">{liveSummaryText(m)}</p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs font-semibold text-ink-200">
        <span className="min-w-0 truncate">
          {m.tournament}
          {m.stageLabel ? ` · ${m.stageLabel}` : ""}
        </span>
        {m.watchUrl ? (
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
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-red-400/50 bg-red-600/90 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-red-600"
          >
            <YouTubeIcon className="h-2.5 w-3.5 shrink-0" inverted />
            Watch match
          </span>
        ) : m.venue ? (
          <span className="inline-flex items-center gap-1">
            <LuMapPin className="h-3.5 w-3.5" aria-hidden="true" /> {m.venue}
          </span>
        ) : null}
      </div>
    </Link>
  );
}
