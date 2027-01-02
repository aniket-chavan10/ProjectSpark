import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { watchLiveMatches } from "../../api/matchSocket";
import { publicApi, shortDate } from "../../api/sparkApi";
import { getActiveInnings, isInningsStarted, liveSummaryText, mergeLiveScore } from "../../components/Public/LiveMatchCard";
import Scorecard from "../../components/Public/Scorecard";
import { PotmPrizeStrip } from "../../components/Public/TournamentPrizes";
import { WatchMatchButton } from "../../components/Public/TournamentCard";
import { ErrorBox, Loading, PlayerPhoto, PublicLayout, TeamLogo, TeamName, useLoad } from "../../components/Public/ui";
import { shortTeamName } from "../../components/Scoring/scoreUtils";

const ballLabel = (b) => {
  if (b.wicket) return "W";
  if (b.extras === "wide") return b.extraRuns > 1 ? `Wd+${b.extraRuns - 1}` : "Wd";
  if (b.extras === "no-ball") {
    const offBat = Number(b.runs) || 0;
    const extraRun = Math.max((Number(b.extraRuns) || 1) - 1, 0);
    return offBat + extraRun > 0 ? `Nb+${offBat + extraRun}` : "Nb";
  }
  if (b.extras === "bye") return `B${b.extraRuns || b.runs || 0}`;
  if (b.extras === "leg-bye") return `LB${b.extraRuns || b.runs || 0}`;
  return String(b.runs ?? 0);
};

const ballTone = (b) => {
  if (b.wicket) return "bg-red-600 text-white";
  if (b.runs === 6) return "bg-violet-600 text-white";
  if (b.runs === 4) return "bg-emerald-600 text-white";
  if (b.extras === "wide" || b.extras === "no-ball") return "bg-amber-100 text-amber-900 ring-1 ring-amber-300";
  return "bg-slate-100 text-slate-800 ring-1 ring-slate-200";
};

function LiveCrease({ live }) {
  const innings = (live && live.innings) || [];
  const active = getActiveInnings(innings, live && live.targetScore);
  if (!active) return null;

  const batters = active.currentBatsmen || [];
  const bowler = active.currentBowler;
  const overBalls = active.currentOverSummary || [];

  if (!batters.length && !bowler && !overBalls.length) return null;

  return (
    <section className="mt-5 grid gap-4 md:grid-cols-2" aria-label="Live crease">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-extrabold uppercase tracking-widest text-slate-500">At the crease</h2>
          <span className="text-xs font-semibold text-slate-500">
            CRR <strong className="tabular-nums text-slate-900">{active.runRate ?? 0}</strong>
            {active.requiredRunRate !== null && active.requiredRunRate !== undefined && (
              <>
                {" · "}RRR <strong className="tabular-nums text-slate-900">{active.requiredRunRate}</strong>
              </>
            )}
          </span>
        </div>
        {batters.length > 0 ? (
          <div className="divide-y divide-slate-100">
            {batters.map((b) => (
              <div key={b.playerId} className="flex items-center justify-between gap-3 py-2 text-sm">
                <Link to={`/players/${b.playerId}`} className="truncate font-bold text-slate-900 hover:text-emerald-700 hover:underline">
                  {b.name}
                  {b.isOnStrike ? " *" : ""}
                </Link>
                <span className="shrink-0 tabular-nums text-slate-700">
                  <strong className="text-base text-slate-950">{b.runs}</strong> ({b.balls})
                  <span className="ml-2 text-xs text-slate-400">
                    {b.fours}×4 · {b.sixes}×6
                  </span>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <p className="py-2 text-sm text-slate-500">Waiting for batters…</p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="mb-2 text-xs font-extrabold uppercase tracking-widest text-slate-500">Bowling &amp; this over</h2>
        {bowler ? (
          <div className="flex items-center justify-between gap-3 py-1 text-sm">
            <Link to={`/players/${bowler.playerId}`} className="truncate font-bold text-slate-900 hover:text-emerald-700 hover:underline">
              {bowler.name}
            </Link>
            <span className="shrink-0 tabular-nums text-slate-700">
              <strong className="text-base text-slate-950">
                {bowler.wickets}/{bowler.runsConceded}
              </strong>{" "}
              <span className="text-xs text-slate-500">
                ({bowler.overs} ov · Econ {bowler.economy})
              </span>
            </span>
          </div>
        ) : (
          <p className="py-1 text-sm text-slate-500">Waiting for bowler…</p>
        )}
        {overBalls.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Balls in this over">
            {overBalls.map((b, idx) => (
              <span key={`${b.ballNumber}-${idx}`} className={`inline-flex h-8 min-w-[2rem] items-center justify-center rounded-full px-2 text-xs font-extrabold tabular-nums ${ballTone(b)}`}>
                {ballLabel(b)}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/** The scorecard of a live or finished match. Live matches update automatically via Socket.IO. */
export default function MatchPage() {
  const { id } = useParams();
  const { data: fetched, error, loading, reload } = useLoad(() => publicApi.match(id), [id]);
  const [liveOverride, setLiveOverride] = useState(null);
  const [socketState, setSocketState] = useState("connected");
  const reloadRef = useRef(reload);
  reloadRef.current = reload;

  // Reset override when navigating between matches or receiving fresh API data
  useEffect(() => {
    setLiveOverride(null);
  }, [id, fetched]);

  const isLive = (liveOverride?.status || fetched?.status) === "live";

  useEffect(() => {
    if (!isLive) return undefined;
    return watchLiveMatches([id], {
      onStatus: setSocketState,
      onScoreboard: (liveData) => {
        if (Number(liveData.matchId) !== Number(id)) return;
        setLiveOverride(liveData);
        // Refresh full scorecard silently so batting/bowling/extras/FoW stay live too
        reloadRef.current();
      },
      onLiveChange: (payload) => {
        if (payload && Number(payload.matchId) === Number(id)) reloadRef.current();
      },
    });
  }, [id, isLive]);

  const m = fetched ? (liveOverride ? { ...mergeLiveScore(fetched, liveOverride), live: liveOverride } : fetched) : null;
  const activeLive = m && m.status === "live";

  return (
    <PublicLayout>
      {loading && <Loading />}
      {error && (
        <div className="space-y-4">
          <ErrorBox>{error}</ErrorBox>
          <Link to="/results" className="text-sm font-semibold text-emerald-700 hover:underline">
            ← All results
          </Link>
        </div>
      )}
      {m && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link to="/results" className="text-sm font-semibold text-emerald-700 hover:underline">
              ← All results
            </Link>
            {activeLive && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <span className={`h-2 w-2 rounded-full ${socketState === "connected" ? "animate-pulse bg-red-500" : "bg-amber-400"}`} aria-hidden="true" />
                {socketState === "connected" ? "Live updates on" : "Reconnecting…"}
              </span>
            )}
          </div>

          <section className="mt-3 overflow-hidden rounded-2xl bg-ink-900 p-4 text-white shadow sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-300">
                {m.tournamentId ? (
                  <Link to={`/tournaments/${m.tournamentId}`} className="hover:underline">
                    {m.tournament}
                  </Link>
                ) : (
                  m.tournament
                )}{" "}
                · {m.stageLabel} · {shortDate(m.date)}
              </p>
              {activeLive && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/25 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-red-300 ring-1 ring-inset ring-red-400/50">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
                  Live
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
              {m.teams.map((t) => {
                const s = m.innings.find((i) => Number(i.teamId) === Number(t.id));
                const showScore = s && (!activeLive || isInningsStarted(s) || Number(s.inningsNumber) === 1);
                return (
                  <Link
                    key={t.id}
                    to={`/teams/${t.id}`}
                    className="flex min-w-0 items-center gap-3.5 rounded-xl bg-white/10 p-3.5 transition hover:bg-white/15 sm:gap-4 sm:p-4"
                  >
                    <TeamLogo team={t} size={52} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-base font-bold sm:text-lg">
                        <TeamName name={t.name} />
                      </p>
                      <p className="text-xl font-extrabold tabular-nums sm:text-2xl">
                        {showScore ? (
                          <>
                            {s.runs}/{s.wickets} <span className="text-xs font-medium text-slate-300 sm:text-sm">({s.overs} ov)</span>
                          </>
                        ) : (
                          <span className="text-sm font-semibold text-slate-300 sm:text-base">Yet to bat</span>
                        )}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>

            {(() => {
              const shortenIn = (raw = "") => {
                let s = String(raw || "");
                (m.teams || []).forEach((t) => {
                  if (!t?.name) return;
                  const abbr = shortTeamName(t.name);
                  if (abbr && abbr !== t.name) s = s.replace(t.name, abbr);
                });
                return s;
              };
              const statusFull = activeLive ? liveSummaryText(m) : m.result || "";
              const statusShort = shortenIn(statusFull);
              const metaFull = [m.toss, m.venue && m.venue, m.overs && `${m.overs} overs a side`].filter(Boolean).join(" · ");
              const metaShort = shortenIn(metaFull);
              return (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 sm:flex-1">
                    <p className="text-base font-bold leading-snug text-amber-300 sm:text-xl">
                      <span className="sm:hidden">{statusShort}</span>
                      <span className="hidden sm:inline">{statusFull}</span>
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300 sm:text-sm">
                      <span className="sm:hidden">{metaShort}</span>
                      <span className="hidden sm:inline">{metaFull}</span>
                    </p>
                  </div>
                  {m.watchUrl && (
                    <div className="shrink-0 self-start sm:self-center">
                      <WatchMatchButton url={m.watchUrl} offsetSeconds={m.watchOffsetSeconds} dark />
                    </div>
                  )}
                </div>
              );
            })()}
            <PotmPrizeStrip
              player={m.playerOfMatch}
              prize={m.potmPrize}
              renderPlayerLink={
                m.playerOfMatch
                  ? (node) => (
                      <Link
                        to={`/players/${m.playerOfMatch.id}`}
                        className="group min-w-0 transition hover:opacity-90"
                      >
                        {node}
                      </Link>
                    )
                  : null
              }
            />
          </section>

          {activeLive && m.live && <LiveCrease live={m.live} />}

          <div className="mt-8">
            <Scorecard innings={m.scorecard} />
          </div>
        </>
      )}
    </PublicLayout>
  );
}
