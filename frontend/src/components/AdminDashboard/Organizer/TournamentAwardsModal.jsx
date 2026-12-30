import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { LuCheck, LuTrophy, LuX } from "react-icons/lu";
import tournamentApi from "../../../api/tournamentApi1";
import { PlayerAchievementCrest } from "../AchievementBadge";

const AWARD_SORT = {
  player_of_tournament: (a, b) => (b.runs * 1 + b.wickets * 20 + b.fielding * 10) - (a.runs * 1 + a.wickets * 20 + a.fielding * 10) || a.name.localeCompare(b.name),
  tournament_best_batter: (a, b) => b.runs - a.runs || a.balls - b.balls || a.name.localeCompare(b.name),
  tournament_best_bowler: (a, b) => b.wickets - a.wickets || a.runsConceded - b.runsConceded || a.name.localeCompare(b.name),
  tournament_best_fielder: (a, b) => b.fielding - a.fielding || b.catches - a.catches || a.name.localeCompare(b.name),
};

function playerStatHint(awardKey, p) {
  if (awardKey === "tournament_best_batter") return `${p.runs} runs`;
  if (awardKey === "tournament_best_bowler") return `${p.wickets} wkts`;
  if (awardKey === "tournament_best_fielder") return `${p.catches} ct · ${p.runOuts} ro · ${p.stumpings} st`;
  const parts = [];
  if (p.runs) parts.push(`${p.runs}r`);
  if (p.wickets) parts.push(`${p.wickets}w`);
  if (p.fielding) parts.push(`${p.fielding}f`);
  return parts.join(" ") || "0 stats";
}

/**
 * Pop-up modal for the tournament organizer to manually choose & publish the 4 tournament awards
 * once all matches of the tournament have finished. Never auto-selects or auto-publishes.
 */
export default function TournamentAwardsModal({ state, onClose, onSaved }) {
  const [picks, setPicks] = useState(() => {
    const init = {};
    (state?.awards || []).forEach((a) => {
      init[a.key] = a.playerId ? String(a.playerId) : "";
    });
    return init;
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    const init = {};
    (state?.awards || []).forEach((a) => {
      init[a.key] = a.playerId ? String(a.playerId) : "";
    });
    setPicks(init);
    setError("");
    setSavedMsg("");
  }, [state?.tournamentId]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [busy, onClose]);

  const sortedByAward = useMemo(() => {
    const players = state?.players || [];
    const out = {};
    (state?.awards || []).forEach((a) => {
      const cmp = AWARD_SORT[a.key] || AWARD_SORT.player_of_tournament;
      out[a.key] = [...players].sort(cmp);
    });
    return out;
  }, [state]);

  if (!state) return null;

  const chosenCount = (state.awards || []).filter((a) => Boolean(picks[a.key])).length;

  const handleSave = async (e) => {
    e.preventDefault();
    if (chosenCount === 0) {
      setError("Please select at least one award winner.");
      return;
    }
    setBusy(true);
    setError("");
    setSavedMsg("");
    try {
      const payload = {};
      (state.awards || []).forEach((a) => {
        if (picks[a.key]) payload[a.key] = Number(picks[a.key]);
      });
      const updated = await tournamentApi.saveTournamentAwards(state.tournamentId, payload);
      setSavedMsg("Awards saved and published!");
      if (onSaved) onSaved(updated);
      setTimeout(() => onClose(true), 600);
    } catch (err) {
      setError(err?.response?.data?.message || err.message || "Could not save tournament awards.");
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9990] flex items-center justify-center bg-[#040c18]/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tour-awards-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#d4af57]/35 bg-white text-slate-900 shadow-2xl">
        {/* Royal Navy & Gold Header */}
        <div className="relative bg-[#0b1f3a] px-5 pb-4 pt-5 text-white sm:px-6">
          <div className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#d4af57] via-[#f0c243] to-[#d4af57]" aria-hidden="true" />
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#d4af57]/20 text-[#f0c243]">
                <LuTrophy className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af57]">
                  Tournament Finished · Final Step
                </p>
                <h2 id="tour-awards-title" className="mt-0.5 text-lg font-extrabold leading-snug text-white sm:text-xl">
                  Choose Tournament Awards
                </h2>
                <p className="mt-0.5 text-xs text-slate-300">
                  {state.name} · All {state.totalMatches} matches completed
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onClose(false)}
              disabled={busy}
              aria-label="Close"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white disabled:opacity-40"
            >
              <LuX className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5">
            <p className="text-xs leading-relaxed text-slate-600">
              Select the official winners below. Stats are shown next to each name for reference — nothing is chosen automatically.
            </p>

            {error && (
              <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}
            {savedMsg && (
              <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700">
                <LuCheck className="h-4 w-4" aria-hidden="true" />
                {savedMsg}
              </div>
            )}

            {(state.awards || []).map((a) => {
              const opts = sortedByAward[a.key] || [];
              return (
                <div
                  key={a.key}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                >
                  <PlayerAchievementCrest category={a.key} source="season_award" size={40} />
                  <div className="min-w-0 flex-1">
                    <label
                      htmlFor={`award-${a.key}`}
                      className="block text-xs font-bold uppercase tracking-wider text-[#0b1f3a]"
                    >
                      {a.label}
                    </label>
                    <select
                      id={`award-${a.key}`}
                      value={picks[a.key] || ""}
                      onChange={(e) => setPicks((prev) => ({ ...prev, [a.key]: e.target.value }))}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900 focus:border-[#0b1f3a] focus:outline-none focus:ring-2 focus:ring-[#0b1f3a]/15"
                    >
                      <option value="">Select player…</option>
                      {opts.map((p) => (
                        <option key={p.playerId} value={p.playerId}>
                          {p.name}
                          {p.teamName ? ` (${p.teamName})` : ""} — {playerStatHint(a.key, p)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer actions */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-6">
            <button
              type="button"
              onClick={() => onClose(false)}
              disabled={busy}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50 sm:text-sm"
            >
              Decide later
            </button>
            <button
              type="submit"
              disabled={busy || chosenCount === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0b1f3a] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#132f56] disabled:opacity-50 sm:text-sm"
            >
              <LuTrophy className="h-4 w-4 text-[#d4af57]" aria-hidden="true" />
              {busy ? "Saving…" : "Save & publish awards"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
