// Dialog for overriding a single match's overs (before start) and bowling quota rule (scheduled and live matches).
import React, { useState } from "react";
import tournamentApi from "../../../api/tournamentApi1";
import { Alert, Button, Dialog } from "../../ui/kit";
import { field, label } from "../../ui/classes";
import { formatBowlingRule } from "../../Scoring/scoreUtils";

export default function BowlingLimitDialog({ tournamentId, match, onClose, onSaved }) {
  const initialOvers = Number(match?.overs) || 5;
  const canEditOvers = match?.status === "scheduled" && !match?.match_id;
  const [oversInput, setOversInput] = useState(String(initialOvers));
  const [maxOversPerBowler, setMaxOversPerBowler] = useState(
    match?.max_overs_per_bowler != null ? String(match.max_overs_per_bowler) : ""
  );
  const [maxBowlersAtMax, setMaxBowlersAtMax] = useState(
    match?.max_bowlers_at_max != null ? String(match.max_bowlers_at_max) : ""
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const parsedOvers = Number(oversInput);
  const oversValid = Number.isInteger(parsedOvers) && parsedOvers >= 1 && parsedOvers <= 50;
  const overs = canEditOvers && oversValid ? parsedOvers : initialOvers;

  const handleOversChange = (value) => {
    setOversInput(value);
    setError("");
    const next = Number(value);
    if (Number.isInteger(next) && next >= 1 && maxOversPerBowler !== "" && Number(maxOversPerBowler) > next) {
      setMaxOversPerBowler(String(next));
      if (next <= 1) setMaxBowlersAtMax("");
    }
  };

  const applyPreset = (cap, cnt) => {
    setMaxOversPerBowler(cap === null ? "" : String(cap));
    setMaxBowlersAtMax(cnt === null ? "" : String(cnt));
    setError("");
  };

  const previewText = formatBowlingRule({
    maxOvers: overs,
    maxOversPerBowler: maxOversPerBowler === "" ? null : Number(maxOversPerBowler),
    maxBowlersAtMax: maxBowlersAtMax === "" ? null : Number(maxBowlersAtMax),
  });

  const save = async (e) => {
    e.preventDefault();
    if (canEditOvers && !oversValid) {
      setError("Match overs must be a whole number between 1 and 50.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await tournamentApi.updateMatchBowlingLimit(tournamentId, match.id, {
        ...(canEditOvers ? { overs: parsedOvers } : {}),
        maxOversPerBowler: maxOversPerBowler === "" ? null : Number(maxOversPerBowler),
        maxBowlersAtMax: maxOversPerBowler === "" || Number(maxOversPerBowler) <= 1 || maxBowlersAtMax === "" ? null : Number(maxBowlersAtMax),
      });
      if (onSaved) onSaved(res);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || err.message || "Could not update match settings.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      title={`Match settings · Match ${match.match_no}`}
      subtitle={`${match.team1_name || "TBD"} vs ${match.team2_name || "TBD"} · ${overs} overs`}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="bowling-limit-form" busy={saving}>
            Save settings
          </Button>
        </div>
      }
    >
      <form id="bowling-limit-form" onSubmit={save} className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}

        <div>
          <label className={label} htmlFor="match-overs">
            Overs per innings
          </label>
          <input
            id="match-overs"
            type="number"
            min="1"
            max="50"
            step="1"
            disabled={!canEditOvers}
            value={oversInput}
            onChange={(e) => handleOversChange(e.target.value)}
            className={field}
          />
          {!canEditOvers && (
            <p className="mt-1 text-xs text-slate-500">Overs can only be changed before the match starts.</p>
          )}
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Quick bowling presets</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => applyPreset(null, null)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 transition ${
                maxOversPerBowler === "" ? "bg-ink-950 text-white ring-ink-950" : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
              }`}
            >
              Standard (1/5th)
            </button>
            {overs >= 2 && (
              <button
                type="button"
                onClick={() => applyPreset(2, 1)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 transition ${
                  maxOversPerBowler === "2" && maxBowlersAtMax === "1"
                    ? "bg-spark-600 text-white ring-spark-600"
                    : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
                }`}
              >
                1 bowler × 2, rest 1
              </button>
            )}
            {overs >= 4 && (
              <button
                type="button"
                onClick={() => applyPreset(2, null)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold ring-1 transition ${
                  maxOversPerBowler === "2" && maxBowlersAtMax === ""
                    ? "bg-spark-600 text-white ring-spark-600"
                    : "bg-white text-slate-700 ring-slate-300 hover:bg-slate-50"
                }`}
              >
                Up to 2 overs each
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="bl-cap">
              Max overs per bowler
            </label>
            <input
              id="bl-cap"
              type="number"
              min="1"
              max={overs}
              value={maxOversPerBowler}
              onChange={(e) => setMaxOversPerBowler(e.target.value)}
              placeholder={`Default (${Math.ceil(overs / 5)})`}
              className={field}
            />
          </div>
          <div>
            <label className={label} htmlFor="bl-cnt">
              Bowlers allowed at max
            </label>
            <input
              id="bl-cnt"
              type="number"
              min="1"
              max="11"
              disabled={maxOversPerBowler === "" || Number(maxOversPerBowler) <= 1}
              value={maxOversPerBowler !== "" && Number(maxOversPerBowler) > 1 ? maxBowlersAtMax : ""}
              onChange={(e) => setMaxBowlersAtMax(e.target.value)}
              placeholder="Unlimited"
              className={field}
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
          <span className="font-bold text-slate-900">Active rule:</span> {previewText}
        </div>
        <p className="text-xs text-slate-500">
          Leave <strong>Max overs per bowler</strong> blank to use the standard 1/5th rule. If you set{" "}
          <strong>Bowlers allowed at max</strong> to <code>1</code> with max <code>2</code>, only one bowler can bowl 2 overs and everyone else is capped at 1 over each.
        </p>
      </form>
    </Dialog>
  );
}
