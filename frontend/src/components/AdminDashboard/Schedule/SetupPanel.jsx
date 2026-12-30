import React from "react";
import { LuCalendarDays, LuCheck, LuClock, LuCopy, LuSparkles, LuTrophy } from "react-icons/lu";
import { btn, card, field, label } from "../../ui/classes";
import { dayLabel, defaultDuration, durationText } from "./timeUtils";

/** Build human-readable distribution summary + optional validation warning for any overs/cap/count combo. */
function analyzeBowlingRule(oversRaw, capRaw, countRaw) {
  const overs = Number(oversRaw) > 0 ? Math.floor(Number(oversRaw)) : 5;
  const hasCap = capRaw !== "" && capRaw !== null && capRaw !== undefined && Number(capRaw) > 0;
  const cap = hasCap ? Math.min(Math.floor(Number(capRaw)), overs) : Math.ceil(overs / 5);
  const hasCount =
    cap > 1 && countRaw !== "" && countRaw !== null && countRaw !== undefined && Number(countRaw) > 0;
  const count = hasCount ? Math.floor(Number(countRaw)) : null;

  if (hasCap && Number(capRaw) > overs) {
    return {
      text: `Max overs per bowler cannot exceed ${overs}.`,
      warn: true,
    };
  }
  if (count !== null && count > 11) {
    return {
      text: "At most 11 bowlers can bowl in an innings.",
      warn: true,
    };
  }

  if (cap === 1) {
    return {
      text: `${overs}×1 over (${overs} bowler${overs === 1 ? "" : "s"} total)`,
      warn: false,
    };
  }

  if (count !== null) {
    const maxPossibleAtCap = Math.floor(overs / cap);
    if (count > maxPossibleAtCap) {
      return {
        text: `Only up to ${maxPossibleAtCap} bowler${maxPossibleAtCap === 1 ? "" : "s"} can bowl ${cap} overs in ${overs} overs.`,
        warn: true,
      };
    }
    const remOvers = overs - count * cap;
    const lowerCap = cap - 1;
    if (remOvers === 0) {
      return {
        text: `${count}×${cap} overs (${count} bowler${count === 1 ? "" : "s"} total)`,
        warn: false,
      };
    }
    if (lowerCap === 1) {
      const totalBowlers = count + remOvers;
      return {
        text: `${count}×${cap} + ${remOvers}×1 (${totalBowlers} bowler${totalBowlers === 1 ? "" : "s"} total)`,
        warn: false,
      };
    }
    const minLowerBowlers = Math.ceil(remOvers / lowerCap);
    return {
      text: `${count}×${cap} overs, rest max ${lowerCap} (${count + minLowerBowlers}+ bowlers)`,
      warn: false,
    };
  }

  const minBowlers = Math.ceil(overs / cap);
  return {
    text: hasCap
      ? `Max ${cap} overs each (${minBowlers}+ bowlers)`
      : `Standard: max ${cap} over${cap === 1 ? "" : "s"} each (${minBowlers}+ bowlers)`,
    warn: false,
  };
}

/** Generate up to 4 logical one-tap bowling presets for the given number of overs. */
function buildPresets(oversRaw) {
  const ov = Math.floor(Number(oversRaw) || 5);
  if (ov <= 1) return [{ label: "1 each", max: 1, count: "" }];
  const list = [];
  const cap2Max = Math.floor(ov / 2);
  // e.g. for 5 overs -> 1×2 + 3×1 (4 bowlers), 2×2 + 1×1 (3 bowlers), 1 each (5 bowlers)
  if (cap2Max >= 1) {
    const r1 = ov - 2;
    list.push({
      label: r1 > 0 ? `1×2 + ${r1}×1 (${1 + r1}B)` : "1×2",
      max: 2,
      count: 1,
    });
  }
  if (cap2Max >= 2 && ov <= 10) {
    const r2 = ov - 4;
    list.push({
      label: r2 > 0 ? `2×2 + ${r2}×1 (${2 + r2}B)` : `2×2 (2B)`,
      max: 2,
      count: 2,
    });
  }
  if (ov <= 6) {
    list.push({ label: `1 each (${ov}B)`, max: 1, count: "" });
  } else {
    const std = Math.ceil(ov / 5);
    list.push({ label: `Max ${std} each`, max: std, count: "" });
  }
  return list.slice(0, 3);
}

const StepBadge = ({ n }) => (
  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0b1f3a] text-xs font-extrabold text-[#f0d17a]">
    {n}
  </span>
);

/** Which group winners meet: pick the opponent of the first group's winner, the other two meet each other. */
function SemiPairs({ groupNames, semiPairs, onChange, disabled }) {
  if (groupNames.length !== 4) return null;
  const first = groupNames[0];
  const partner = (semiPairs.find((p) => p.includes(first)) || []).find((g) => g !== first);
  const choose = (g) => {
    const rest = groupNames.filter((n) => n !== first && n !== g);
    onChange([[first, g], rest]);
  };
  return (
    <div>
      <label className={label} htmlFor="semi-partner">
        Semi-final pairing
      </label>
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
        <span className="font-medium">Group {first} winner plays</span>
        <select
          id="semi-partner"
          disabled={disabled}
          className={`${field} !w-auto py-2`}
          value={partner}
          onChange={(e) => choose(e.target.value)}
        >
          {groupNames
            .filter((g) => g !== first)
            .map((g) => (
              <option key={g} value={g}>
                Group {g} winner
              </option>
            ))}
        </select>
      </div>
      <p className="mt-1 text-xs text-slate-500">
        {semiPairs.map((p) => p.join(" vs ")).join("  ·  ")}
      </p>
    </div>
  );
}

export default function SetupPanel({
  plan,
  settings,
  onSettings,
  thirdPlaceMatch,
  onThirdPlace,
  semiPairs,
  onSemiPairs,
  groupNames,
  oversKeys,
  onAutoFill,
  building,
  hasSchedule,
  disabled,
}) {
  const set = (patch) => onSettings({ ...settings, ...patch });

  const toggleDay = (d) => {
    const days = settings.days.includes(d)
      ? settings.days.filter((x) => x !== d)
      : [...settings.days, d].sort();
    set({ days });
  };

  const setOvers = (key, value) => {
    const nextOv = value === "" ? "" : Math.max(1, Math.min(50, Number(value)));
    const curBl = (settings.bowlingLimits && settings.bowlingLimits[key]) || {};
    // Clamp maxOversPerBowler cleanly if overs decreased below it
    const nextBl =
      nextOv !== "" && curBl.maxOversPerBowler && Number(curBl.maxOversPerBowler) > nextOv
        ? { ...curBl, maxOversPerBowler: String(nextOv), maxBowlersAtMax: nextOv === 1 ? "" : curBl.maxBowlersAtMax }
        : curBl;
    set({
      overs: { ...settings.overs, [key]: nextOv },
      bowlingLimits: { ...(settings.bowlingLimits || {}), [key]: nextBl },
    });
  };

  const setBowlingLimit = (key, patch) => {
    const cur = (settings.bowlingLimits && settings.bowlingLimits[key]) || {
      maxOversPerBowler: "",
      maxBowlersAtMax: "",
    };
    const next = { ...cur, ...patch };
    const ov = Math.max(1, Number(settings.overs[key]) || 5);

    // If user types "Bowlers at max" while Max/bowler is blank, auto-fill sensible Max/bowler so it is never blocked!
    if (
      patch.maxBowlersAtMax !== undefined &&
      patch.maxBowlersAtMax !== "" &&
      (!next.maxOversPerBowler || Number(next.maxOversPerBowler) <= 1)
    ) {
      next.maxOversPerBowler = String(Math.min(ov, Math.max(2, Math.ceil(ov / 5))));
    }

    // If Max/bowler is lowered to 1, clear Bowlers at max (everyone bowls max 1)
    if (patch.maxOversPerBowler !== undefined && Number(patch.maxOversPerBowler) === 1) {
      next.maxBowlersAtMax = "";
    }

    set({
      bowlingLimits: {
        ...(settings.bowlingLimits || {}),
        [key]: next,
      },
    });
  };

  const applyPreset = (key, preset) => {
    set({
      bowlingLimits: {
        ...(settings.bowlingLimits || {}),
        [key]: {
          maxOversPerBowler: String(preset.max),
          maxBowlersAtMax: preset.count === "" ? "" : String(preset.count),
        },
      },
    });
  };

  const copyFirstToAll = () => {
    if (!oversKeys.length) return;
    const firstKey = oversKeys[0].key;
    const firstOvers = settings.overs[firstKey];
    const firstBl = (settings.bowlingLimits && settings.bowlingLimits[firstKey]) || {
      maxOversPerBowler: "",
      maxBowlersAtMax: "",
    };
    const nextOvers = { ...settings.overs };
    const nextLimits = { ...(settings.bowlingLimits || {}) };
    oversKeys.forEach(({ key }) => {
      if (firstOvers !== "" && firstOvers !== undefined) nextOvers[key] = firstOvers;
      nextLimits[key] = { ...firstBl };
    });
    set({ overs: nextOvers, bowlingLimits: nextLimits });
  };

  return (
    <div className="space-y-5">
      {/* 1. Days & Daily Timing */}
      <section className={`${card} p-4 sm:p-6`} aria-labelledby="timing-title">
        <div className="mb-4 flex items-center gap-3">
          <StepBadge n={1} />
          <div>
            <h2 id="timing-title" className="text-base font-bold text-[#0b1f3a] sm:text-lg">
              Playing days & timing
            </h2>
            <p className="text-xs text-slate-500">
              Select which days you will play and your daily start/end times.
            </p>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr] lg:items-start">
          {/* Playing days */}
          <div>
            <span className={`${label} flex items-center gap-1.5`}>
              <LuCalendarDays className="h-3.5 w-3.5 text-[#b8922f]" aria-hidden="true" />
              Playing days
            </span>
            <div className="flex flex-wrap gap-2">
              {plan.days.map((d) => {
                const on = settings.days.includes(d);
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={disabled}
                    aria-pressed={on}
                    onClick={() => toggleDay(d)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition sm:text-sm ${
                      on
                        ? "border-[#0b1f3a] bg-[#0b1f3a] text-white shadow-sm"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    {on && <LuCheck className="h-3.5 w-3.5 text-[#f0d17a]" aria-hidden="true" />}
                    {dayLabel(d)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Timing inputs */}
          <div>
            <span className={`${label} flex items-center gap-1.5`}>
              <LuClock className="h-3.5 w-3.5 text-[#b8922f]" aria-hidden="true" />
              Daily timing
            </span>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500" htmlFor="day-start">
                  First match
                </label>
                <input
                  id="day-start"
                  type="time"
                  className={`${field} py-2`}
                  value={settings.dayStart}
                  disabled={disabled}
                  onChange={(e) => set({ dayStart: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500" htmlFor="day-end">
                  Last ends by
                </label>
                <input
                  id="day-end"
                  type="time"
                  className={`${field} py-2`}
                  value={settings.dayEnd}
                  disabled={disabled}
                  onChange={(e) => set({ dayEnd: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-500" htmlFor="gap">
                  Gap (min)
                </label>
                <input
                  id="gap"
                  type="number"
                  min="0"
                  max="60"
                  className={`${field} py-2`}
                  value={settings.gapMinutes}
                  disabled={disabled}
                  onChange={(e) => set({ gapMinutes: e.target.value === "" ? "" : Number(e.target.value) })}
                />
              </div>
              <div className="flex items-end">
                <label className="flex h-[38px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-100">
                  <input
                    type="checkbox"
                    className="h-4 w-4 rounded border-slate-300 text-[#0b1f3a] focus:ring-[#0b1f3a]"
                    checked={settings.useBreak}
                    disabled={disabled}
                    onChange={(e) => set({ useBreak: e.target.checked })}
                  />
                  Lunch break
                </label>
              </div>
            </div>

            {settings.useBreak && (
              <div className="mt-3 grid grid-cols-2 gap-3 sm:max-w-sm">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500" htmlFor="break-start">
                    Break from
                  </label>
                  <input
                    id="break-start"
                    type="time"
                    className={`${field} py-2`}
                    value={settings.breakStart}
                    disabled={disabled}
                    onChange={(e) => set({ breakStart: e.target.value })}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-500" htmlFor="break-end">
                    Break to
                  </label>
                  <input
                    id="break-end"
                    type="time"
                    className={`${field} py-2`}
                    value={settings.breakEnd}
                    disabled={disabled}
                    onChange={(e) => set({ breakEnd: e.target.value })}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 2. Full-width Overs & Bowling Rules per Round */}
      <section className={`${card} overflow-hidden`} aria-labelledby="bowling-title">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <StepBadge n={2} />
            <div>
              <h2 id="bowling-title" className="text-base font-bold text-[#0b1f3a] sm:text-lg">
                Overs & bowling rules per round
              </h2>
              <p className="text-xs text-slate-500">
                Set overs and how many bowlers can bowl max overs (e.g. 5 overs: <strong>1</strong> bowler bowls <strong>2</strong>, rest bowl <strong>1</strong> each = 4 bowlers).
              </p>
            </div>
          </div>

          {oversKeys.length > 1 && (
            <button
              type="button"
              disabled={disabled}
              onClick={copyFirstToAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-[#0b1f3a] transition hover:bg-slate-100 disabled:opacity-45"
            >
              <LuCopy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy {oversKeys[0]?.name} to all
            </button>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {oversKeys.map(({ key, name }) => {
            const ov = settings.overs[key] ?? "";
            const bl = (settings.bowlingLimits && settings.bowlingLimits[key]) || {
              maxOversPerBowler: "",
              maxBowlersAtMax: "",
            };
            const analysis = analyzeBowlingRule(ov || 5, bl.maxOversPerBowler, bl.maxBowlersAtMax);
            const presets = buildPresets(ov || 5);

            return (
              <div key={key} className="p-4 transition hover:bg-slate-50/40 sm:px-6 sm:py-3.5">
                <div className="grid gap-3 lg:grid-cols-[190px_1fr_240px] lg:items-center">
                  {/* Round name + estimated duration */}
                  <div>
                    <p className="text-sm font-bold text-[#0b1f3a]">{name}</p>
                    <p className="text-[11px] font-medium text-slate-500">
                      Est. {ov ? durationText(defaultDuration(ov)) : "—"} / match
                    </p>
                  </div>

                  {/* 3 clean inputs: Overs, Max/bowler, Bowlers at max (NEVER locked!) */}
                  <div className="grid grid-cols-3 gap-2 sm:gap-3">
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wider text-slate-400" htmlFor={`overs-${key}`}>
                        Overs
                      </label>
                      <input
                        id={`overs-${key}`}
                        type="number"
                        min="1"
                        max="50"
                        className={`${field} py-2 text-center font-bold`}
                        value={ov}
                        disabled={disabled}
                        onChange={(e) => setOvers(key, e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wider text-slate-400" htmlFor={`bl-max-${key}`}>
                        Max / bowler
                      </label>
                      <input
                        id={`bl-max-${key}`}
                        type="number"
                        min="1"
                        max={ov || 50}
                        placeholder={String(Math.ceil((Number(ov) || 5) / 5))}
                        className={`${field} py-2 text-center font-bold`}
                        value={bl.maxOversPerBowler ?? ""}
                        disabled={disabled}
                        onChange={(e) => setBowlingLimit(key, { maxOversPerBowler: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-bold uppercase tracking-wider text-slate-400" htmlFor={`bl-cnt-${key}`}>
                        Bowlers at max
                      </label>
                      <input
                        id={`bl-cnt-${key}`}
                        type="number"
                        min="1"
                        max="11"
                        placeholder="Any"
                        title="How many bowlers are allowed to bowl the max overs"
                        className={`${field} py-2 text-center font-bold`}
                        disabled={disabled}
                        value={bl.maxBowlersAtMax ?? ""}
                        onChange={(e) => setBowlingLimit(key, { maxBowlersAtMax: e.target.value })}
                      />
                    </div>
                  </div>

                  {/* Live split preview + quick one-tap presets */}
                  <div className="space-y-1.5 lg:text-right">
                    <p
                      className={`text-xs font-bold ${
                        analysis.warn ? "text-red-600" : "text-emerald-700"
                      }`}
                    >
                      {analysis.text}
                    </p>
                    {!disabled && (
                      <div className="flex flex-wrap gap-1 lg:justify-end">
                        {presets.map((pr) => {
                          const active =
                            String(bl.maxOversPerBowler ?? "") === String(pr.max) &&
                            String(bl.maxBowlersAtMax ?? "") === String(pr.count);
                          return (
                            <button
                              key={pr.label}
                              type="button"
                              onClick={() => applyPreset(key, pr)}
                              className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold transition ${
                                active
                                  ? "bg-[#0b1f3a] text-[#f0d17a]"
                                  : "border border-slate-200 bg-white text-slate-600 hover:border-[#0b1f3a]/40 hover:text-[#0b1f3a]"
                              }`}
                            >
                              {pr.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. Knockout Format & Auto-fill */}
      <section className={`${card} p-4 sm:p-6`} aria-labelledby="finals-title">
        <div className="mb-4 flex items-center gap-3">
          <StepBadge n={3} />
          <div>
            <h2 id="finals-title" className="text-base font-bold text-[#0b1f3a] sm:text-lg">
              Knockout options & generate
            </h2>
            <p className="text-xs text-slate-500">
              Choose bracket options and let Spark place every match into your playing days.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:items-start">
          <SemiPairs groupNames={groupNames} semiPairs={semiPairs} onChange={onSemiPairs} disabled={disabled} />

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm text-slate-700 transition hover:bg-slate-100/70">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0b1f3a] focus:ring-[#0b1f3a]"
              checked={thirdPlaceMatch}
              disabled={disabled || groupNames.length !== 4}
              onChange={(e) => onThirdPlace(e.target.checked)}
            />
            <span>
              <span className="flex items-center gap-1.5 font-semibold text-[#0b1f3a]">
                <LuTrophy className="h-3.5 w-3.5 text-[#b8922f]" aria-hidden="true" />
                Third-place match
              </span>
              <span className="mt-0.5 block text-[11px] text-slate-500">
                If skipped, 3rd place goes to the loser against the champion.
              </span>
            </span>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-sm text-slate-700 transition hover:bg-slate-100/70">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#0b1f3a] focus:ring-[#0b1f3a]"
              checked={settings.restFriendly}
              disabled={disabled}
              onChange={(e) => set({ restFriendly: e.target.checked })}
            />
            <span>
              <span className="font-semibold text-[#0b1f3a]">Give winners a rest</span>
              <span className="mt-0.5 block text-[11px] text-slate-500">
                Finish Round 1 of a group before starting its Round 2.
              </span>
            </span>
          </label>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <p className="text-xs text-slate-500">
            {hasSchedule
              ? "Re-filling replaces the match times below using these settings."
              : "Groups are scheduled in order, followed by semi-finals and the final."}
          </p>
          <button
            type="button"
            className={btn.dark}
            onClick={onAutoFill}
            disabled={disabled || building || !settings.days.length}
          >
            <LuSparkles className="h-4 w-4 text-[#f0d17a]" aria-hidden="true" />
            {building ? "Generating…" : hasSchedule ? "Re-fill schedule" : "Auto-fill schedule"}
          </button>
        </div>
      </section>
    </div>
  );
}
