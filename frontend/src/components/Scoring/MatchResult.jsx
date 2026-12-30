import { useEffect, useState } from "react";
import { LuAward, LuTrophy } from "react-icons/lu";
import tournamentApi from "../../api/tournamentApi1";
import { overlayApi } from "../../api/sparkApi";
import TournamentAwardsModal from "../AdminDashboard/Organizer/TournamentAwardsModal";
import PlayerOfMatchModal from "../AdminDashboard/Organizer/PlayerOfMatchModal";
import { TeamLogo } from "../ui/kit";
import { CButton } from "./console";
import { teamColor } from "./scoreUtils";

const MARGIN = {
  wickets: (v) => `by ${v} wicket${v === 1 ? "" : "s"}`,
  runs: (v) => `by ${v} run${v === 1 ? "" : "s"}`,
};

/** The result once the match is over. Prompts for Player of the Match first, then tournament awards after the last match. */
export default function MatchResult({ sb, onBack }) {
  const [potm, setPotm] = useState(null);
  const [showPotm, setShowPotm] = useState(false);
  const [potmChecked, setPotmChecked] = useState(false);
  const [awardState, setAwardState] = useState(null);
  const [showAwards, setShowAwards] = useState(false);

  // Check if Player of the Match is already selected; auto-open picker if missing
  useEffect(() => {
    const mid = sb?.matchId;
    if (!mid) return undefined;
    let alive = true;
    overlayApi
      .get(mid)
      .then((res) => {
        if (!alive) return;
        const current = res?.playerOfMatch || null;
        setPotm(current);
        setPotmChecked(true);
        if (!current) setShowPotm(true);
      })
      .catch(() => {
        if (alive) setPotmChecked(true);
      });
    return () => {
      alive = false;
    };
  }, [sb?.matchId]);

  // Check if this was the final match waiting for tournament awards
  useEffect(() => {
    const tid = sb?.tournamentId;
    if (!tid) return undefined;
    let alive = true;
    tournamentApi
      .getTournamentAwards(tid)
      .then((res) => {
        if (!alive || !res) return;
        if (res.allMatchesDone && res.players?.length > 0) {
          setAwardState(res);
          // Only auto-open tournament awards immediately if POTM is already picked (avoids stacked modals)
          if (!res.allAwardsSet && potmChecked && !showPotm && potm) setShowAwards(true);
        }
      })
      .catch(() => {
        // Non-organizer or network hiccup: fail silently so scoring screen stays clean
      });
    return () => {
      alive = false;
    };
  }, [sb?.tournamentId, sb?.matchId, potmChecked, potm, showPotm]);

  const r = sb.matchResult;
  const tie = r && r.marginType === "tie";
  const settled = r && r.marginType === "tiebreak";
  const so = sb.superOver && sb.superOver.phase === "settled" ? sb.superOver : null;
  const headline = !r ? "Match completed" : tie ? "Match tied" : so ? `${r.winnerTeamName} won the super over` : `${r.winnerTeamName} won`;
  const detail = !r ? "" : so ? "The scores were level, so one over each decided it." : settled ? "The scores were level. The tie was settled." : tie ? "Scores are level. The organiser decides the winner (for example with a super over)." : (MARGIN[r.marginType] || (() => ""))(r.marginValue);
  const team = (id) => (Number(id) === Number(sb.teams.team1.id) ? sb.teams.team1 : sb.teams.team2);

  return (
    <section className="rounded-lg border border-zinc-800 bg-zinc-900 p-6 text-center" aria-label="Result" style={r && r.winnerTeamId ? { borderTop: `3px solid ${teamColor(r.winnerTeamId)}` } : undefined}>
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-lg bg-amber-400 text-amber-950">
        <LuTrophy className="h-6 w-6" aria-hidden="true" />
      </span>
      <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-zinc-500">Full time</p>
      <h2 className="mt-1 font-display text-4xl font-bold uppercase tracking-wide text-white">{headline}</h2>
      {detail && <p className="mt-1 text-base text-zinc-300">{detail}</p>}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        {sb.innings.map((i) => (
          <div key={i.inningId} className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-950/50 px-4 py-2.5">
            <TeamLogo team={team(i.teamId)} size={32} />
            <span className="tabular text-left">
              <span className="block text-xs text-zinc-400">{team(i.teamId).name}</span>
              <span className="font-display text-2xl font-bold text-white">
                {i.totalRuns}/{i.wickets} <span className="text-sm font-medium text-zinc-500">({i.overs})</span>
              </span>
            </span>
          </div>
        ))}
      </div>
      {so && (
        <p className="mt-3 text-sm font-medium text-zinc-400">
          {so.rounds.map((rd) => `Super over${so.rounds.length > 1 ? ` ${rd.round}` : ""}: ${rd.innings.map((i) => `${i.teamName} ${i.runs}/${i.wickets}`).join(" · ")}`).join("   |   ")}
        </p>
      )}
      {potm && (
        <div className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full border border-[#d4af57]/40 bg-[#d4af57]/10 px-4 py-1.5 text-sm font-semibold text-[#f0d17a]">
          <LuAward className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Player of the Match: <strong className="text-white">{potm.name}</strong></span>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
        {sb?.matchId && (
          <button
            type="button"
            onClick={() => setShowPotm(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-bold text-white transition hover:bg-zinc-700"
          >
            <LuAward className="h-4 w-4 text-[#f0d17a]" aria-hidden="true" />
            {potm ? "Change Player of Match" : "Select Player of Match"}
          </button>
        )}
        {awardState && (
          <button
            type="button"
            onClick={() => setShowAwards(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#d4af57] px-4 py-2 text-sm font-extrabold text-[#071529] transition hover:brightness-105"
          >
            <LuTrophy className="h-4 w-4" aria-hidden="true" />
            {awardState.allAwardsSet ? "Edit tournament awards" : "Choose tournament awards"}
          </button>
        )}
        {onBack && <CButton onClick={onBack}>Close the console</CButton>}
      </div>

      {showPotm && sb?.matchId && (
        <PlayerOfMatchModal
          matchId={sb.matchId}
          title={`${sb.teams.team1.name} vs ${sb.teams.team2.name}`}
          onClose={() => {
            setShowPotm(false);
            if (awardState && !awardState.allAwardsSet) setShowAwards(true);
          }}
          onSaved={(picked) => {
            if (picked) setPotm(picked);
            if (awardState && !awardState.allAwardsSet) setShowAwards(true);
          }}
        />
      )}

      {showAwards && awardState && (
        <TournamentAwardsModal
          state={awardState}
          onClose={() => setShowAwards(false)}
          onSaved={(updated) => setAwardState(updated)}
        />
      )}
    </section>
  );
}
