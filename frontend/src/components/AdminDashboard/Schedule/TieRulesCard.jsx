import React, { useEffect, useState } from "react";
import { tieBreakApi } from "../../../api/sparkApi";
import { btn, card, field, label } from "../../ui/classes";

const OPTIONS = [
  { id: "super_over", name: "Super over (scorer enters scores)" },
  { id: "batted_first", name: "Team that batted first wins" },
  { id: "manual", name: "Host decides" },
];

/** Clean single-row card for configuring tie-break rules. */
export default function TieRulesCard({ tournamentId }) {
  const [rules, setRules] = useState(null);
  const [state, setState] = useState({ busy: false, error: "", saved: false });

  useEffect(() => {
    tieBreakApi
      .getRules(tournamentId)
      .then(setRules)
      .catch((e) => setState((s) => ({ ...s, error: e.message })));
  }, [tournamentId]);

  const save = async () => {
    setState({ busy: true, error: "", saved: false });
    try {
      await tieBreakApi.setRules(tournamentId, rules);
      setState({ busy: false, error: "", saved: true });
    } catch (e) {
      setState({ busy: false, error: e.message, saved: false });
    }
  };

  if (!rules) return state.error ? <p className="text-sm text-red-700">{state.error}</p> : null;
  const set = (k) => (e) => {
    setRules({ ...rules, [k]: e.target.value });
    setState((s) => ({ ...s, saved: false }));
  };

  return (
    <section className={`${card} p-4 sm:px-6 sm:py-4`} aria-label="Tie-break rules">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:gap-4">
        <div className="lg:w-52 lg:shrink-0 lg:pb-1">
          <h3 className="text-sm font-bold text-[#0b1f3a]">If a match is tied</h3>
          <p className="text-[11px] text-slate-500">Applies to all knock-out games.</p>
        </div>

        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={label} htmlFor="tie-group">
              Group matches
            </label>
            <select id="tie-group" className={`${field} py-2`} value={rules.group} onChange={set("group")}>
              {OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={label} htmlFor="tie-ko">
              Semi-finals, 3rd place & Final
            </label>
            <select id="tie-ko" className={`${field} py-2`} value={rules.knockout} onChange={set("knockout")}>
              {OPTIONS.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 lg:pb-0.5">
          <button
            type="button"
            className={`${btn.dark} py-2 text-xs`}
            disabled={state.busy}
            onClick={save}
          >
            {state.busy ? "Saving…" : "Save"}
          </button>
          {state.saved && <span className="text-xs font-bold text-emerald-700">Saved</span>}
          {state.error && (
            <span role="alert" className="text-xs font-medium text-red-700">
              {state.error}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}
