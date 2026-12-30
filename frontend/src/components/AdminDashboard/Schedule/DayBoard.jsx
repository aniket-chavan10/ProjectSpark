import React, { useEffect, useMemo, useState } from "react";
import { LuArrowDown, LuArrowLeft, LuArrowRight, LuArrowUp, LuGripVertical } from "react-icons/lu";
import { btn, card, field, label, stageName, stageStyle } from "../../ui/classes";
import { clock, dayLabel, defaultDuration, durationText, endTime } from "./timeUtils";

const sortBySlot = (a, b) => (a.slot.start_time || "").localeCompare(b.slot.start_time || "") || a.fixture.match_no - b.fixture.match_no;

const toMin = (hhmm) => {
  const [h, m] = String(hhmm || "00:00").split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};
const fromMin = (total) => {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(total)));
  return `${String(Math.floor(clamped / 60)).padStart(2, "0")}:${String(clamped % 60).padStart(2, "0")}`;
};

/** Pack an ordered list of rows on one day sequentially from dayStart, skipping lunch break cleanly. */
function packDaySlots(dayRows, date, settings = {}) {
  const dayStart = toMin(settings.dayStart || "09:00");
  const gap = Math.max(0, Number(settings.gapMinutes ?? 10) || 0);
  const useBreak = Boolean(settings.useBreak && settings.breakStart && settings.breakEnd);
  const bs = useBreak ? toMin(settings.breakStart) : null;
  const be = useBreak ? toMin(settings.breakEnd) : null;

  let cursor = dayStart;
  const updates = {};
  for (const r of dayRows) {
    const dur = Math.max(5, Number(r.slot.duration_minutes) || 30);
    if (bs !== null && be !== null && bs < be) {
      if (cursor >= bs && cursor < be) cursor = be;
      if (cursor < bs && cursor + dur > bs) cursor = be;
    }
    updates[r.fixture.match_no] = {
      ...r.slot,
      match_date: date,
      start_time: fromMin(cursor),
      end_time: fromMin(cursor + dur),
    };
    cursor += dur + gap;
  }
  return updates;
}

function Editor({ fixture, slot, days, onChange, onDone }) {
  const dates = days.includes(slot.match_date) ? days : [slot.match_date, ...days].filter(Boolean);
  return (
    <div className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-5">
      <div className="col-span-2 sm:col-span-1">
        <label className={label} htmlFor={`day-${fixture.match_no}`}>
          Day
        </label>
        <select id={`day-${fixture.match_no}`} className={`${field} py-2`} value={slot.match_date || ""} onChange={(e) => onChange({ match_date: e.target.value })}>
          {dates.map((d) => (
            <option key={d} value={d}>
              {dayLabel(d)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className={label} htmlFor={`start-${fixture.match_no}`}>
          Starts
        </label>
        <input id={`start-${fixture.match_no}`} type="time" step="300" className={`${field} py-2`} value={slot.start_time || ""} onChange={(e) => onChange({ start_time: e.target.value })} />
      </div>
      <div>
        <label className={label} htmlFor={`overs-${fixture.match_no}`}>
          Overs
        </label>
        <input
          id={`overs-${fixture.match_no}`}
          type="number"
          min="1"
          max="50"
          className={`${field} py-2`}
          value={slot.overs ?? ""}
          onChange={(e) => {
            const overs = e.target.value === "" ? "" : Number(e.target.value);
            onChange({ overs, ...(overs ? { duration_minutes: defaultDuration(overs) } : {}) });
          }}
        />
      </div>
      <div>
        <label className={label} htmlFor={`dur-${fixture.match_no}`}>
          Length (min)
        </label>
        <input id={`dur-${fixture.match_no}`} type="number" min="5" max="600" step="5" className={`${field} py-2`} value={slot.duration_minutes ?? ""} onChange={(e) => onChange({ duration_minutes: e.target.value === "" ? "" : Number(e.target.value) })} />
      </div>
      <div className="flex items-end">
        <button type="button" className={`${btn.secondary} w-full py-2 text-xs`} onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}

function Row({
  fixture,
  slot,
  teams,
  issues,
  editing,
  onEdit,
  days,
  dayIndex,
  rowIndex,
  totalRows,
  onMoveDay,
  onReorder,
  onSlot,
  readOnly,
  action,
  highlight,
  isDragging,
  isDropTarget,
  dragHandlers,
}) {
  const hasError = issues.some((i) => i.level === "error");
  const border = hasError ? "border-l-red-500" : issues.length ? "border-l-amber-400" : "border-l-transparent";
  const end = endTime(slot.start_time, slot.duration_minutes);
  const canMovePrev = !readOnly && dayIndex > 0 && onMoveDay;
  const canMoveNext = !readOnly && dayIndex >= 0 && dayIndex < days.length - 1 && onMoveDay;
  const canReorder = !readOnly && totalRows > 1 && onReorder;

  return (
    <li
      id={`match-row-${fixture.match_no}`}
      draggable={canReorder && !editing}
      {...(canReorder ? dragHandlers : {})}
      className={`border-l-4 px-3 py-3 transition-colors sm:px-4 ${border} ${
        highlight ? "bg-amber-50/70" : ""
      } ${isDragging ? "opacity-45" : ""} ${
        isDropTarget ? "border-t-2 border-t-[#d4af57] bg-amber-50/40" : ""
      }`}
    >
      <div className="flex items-start gap-2 sm:gap-3">
        {/* Drag handle for reordering matches within a day */}
        {canReorder && (
          <span
            title="Drag to reorder match"
            className="mt-0.5 hidden shrink-0 cursor-grab text-slate-300 transition hover:text-[#0b1f3a] active:cursor-grabbing sm:inline-flex"
            aria-hidden="true"
          >
            <LuGripVertical className="h-4 w-4" />
          </span>
        )}

        <div className="w-[4.5rem] shrink-0 sm:w-[5.25rem]">
          <div className="text-sm font-bold text-[#0b1f3a] tabular-nums">{clock(slot.start_time) || "—"}</div>
          <div className="text-[11px] text-slate-500 tabular-nums">{end ? `to ${clock(end)}` : ""}</div>
          {slot.duration_minutes ? <div className="text-[10.5px] text-slate-400">{durationText(Number(slot.duration_minutes))}</div> : null}
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${stageStyle[fixture.stage] || stageStyle.group}`}>{fixture.label || stageName[fixture.stage]}</span>
            <span className="text-slate-400">Match {fixture.match_no}</span>
            {slot.overs ? <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-600">{slot.overs} ov</span> : null}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 text-sm">
            <span className={teams[0].known ? "font-semibold text-[#0b1f3a]" : "text-slate-500"}>{teams[0].text}</span>
            <span className="text-[11px] font-semibold uppercase text-slate-400">vs</span>
            <span className={teams[1].known ? "font-semibold text-[#0b1f3a]" : "text-slate-500"}>{teams[1].text}</span>
          </div>
          {issues.map((i, k) => (
            <p key={k} className={`mt-1.5 text-xs font-medium ${i.level === "error" ? "text-red-600" : "text-amber-700"}`}>
              {i.level === "error" ? "Fix: " : "Check: "}
              {i.message}
            </p>
          ))}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center">
          {/* Up / Down order controls (easy on phone & desktop) */}
          {canReorder && (
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                disabled={rowIndex === 0}
                title="Move up (play earlier)"
                aria-label={`Move Match ${fixture.match_no} up`}
                onClick={() => onReorder(rowIndex, rowIndex - 1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:border-[#0b1f3a]/40 hover:bg-slate-50 hover:text-[#0b1f3a] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <LuArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={rowIndex === totalRows - 1}
                title="Move down (play later)"
                aria-label={`Move Match ${fixture.match_no} down`}
                onClick={() => onReorder(rowIndex, rowIndex + 1)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:border-[#0b1f3a]/40 hover:bg-slate-50 hover:text-[#0b1f3a] disabled:cursor-not-allowed disabled:opacity-30"
              >
                <LuArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Move across days */}
          {!readOnly && days.length > 1 && dayIndex >= 0 && (
            <div className="flex items-center gap-1">
              {canMovePrev && (
                <button
                  type="button"
                  title={`Move to end of ${dayLabel(days[dayIndex - 1])}`}
                  onClick={() => onMoveDay(fixture.match_no, days[dayIndex - 1])}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 text-[10.5px] font-bold text-slate-600 transition hover:border-[#0b1f3a]/40 hover:bg-slate-50 hover:text-[#0b1f3a]"
                >
                  <LuArrowLeft className="h-3 w-3" aria-hidden="true" />
                  <span className="hidden sm:inline">D{dayIndex}</span>
                </button>
              )}
              {canMoveNext && (
                <button
                  type="button"
                  title={`Move to start of ${dayLabel(days[dayIndex + 1])}`}
                  onClick={() => onMoveDay(fixture.match_no, days[dayIndex + 1])}
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-slate-200 bg-white px-1.5 text-[10.5px] font-bold text-slate-600 transition hover:border-[#0b1f3a]/40 hover:bg-slate-50 hover:text-[#0b1f3a]"
                >
                  <span className="hidden sm:inline">D{dayIndex + 2}</span>
                  <LuArrowRight className="h-3 w-3" aria-hidden="true" />
                </button>
              )}
            </div>
          )}

          {readOnly ? action : (
            <button
              type="button"
              onClick={onEdit}
              aria-expanded={editing}
              className="rounded-md px-2.5 py-1.5 text-xs font-bold text-[#0b1f3a] transition hover:bg-slate-100"
            >
              {editing ? "Close" : "Edit"}
            </button>
          )}
        </div>
      </div>
      {editing && !readOnly && <Editor fixture={fixture} slot={slot} days={days} onChange={(patch) => onSlot(fixture.match_no, patch)} onDone={onEdit} />}
    </li>
  );
}

/**
 * The schedule, one tab per day, matches in time order.
 * Includes day-split sliders, 1-tap cross-day buttons, AND drag-and-drop / up-down reordering within each day.
 */
export default function DayBoard({ days, fixtures, slots, teamsOf, problems = [], onSlot, onBulkSlots, scheduleSettings, readOnly = false, renderAction, focus }) {
  const [active, setActive] = useState(null);
  const [editing, setEditing] = useState(null);
  const [dragIdx, setDragIdx] = useState(null);
  const [dropIdx, setDropIdx] = useState(null);

  const rows = useMemo(
    () => fixtures.map((fixture) => ({ fixture, slot: slots[fixture.match_no] || {} })),
    [fixtures, slots]
  );

  const issuesByMatch = useMemo(() => {
    const out = {};
    problems.forEach((p) => (out[p.matchNo] ||= []).push(p));
    return out;
  }, [problems]);

  // Move one specific match to an adjacent day and cleanly re-pack both days.
  // Moving forward (e.g. D1 -> D2) places it at the TOP of the next day; moving back appends it to the end.
  const moveMatchToDay = (matchNo, targetDate) => {
    if (!onBulkSlots || readOnly) return;
    const targetRow = rows.find((r) => r.fixture.match_no === matchNo);
    if (!targetRow) return;
    const sourceDate = targetRow.slot.match_date;
    if (sourceDate === targetDate) return;

    const movingForward = days.indexOf(targetDate) > days.indexOf(sourceDate);
    const sourceList = rows
      .filter((r) => r.slot.match_date === sourceDate && r.fixture.match_no !== matchNo)
      .sort(sortBySlot);
    const existingDest = rows.filter((r) => r.slot.match_date === targetDate).sort(sortBySlot);
    const destList = movingForward ? [targetRow, ...existingDest] : [...existingDest, targetRow];

    const nextSlots = {
      ...slots,
      ...packDaySlots(sourceList, sourceDate, scheduleSettings),
      ...packDaySlots(destList, targetDate, scheduleSettings),
    };
    onBulkSlots(nextSlots);
  };

  // Reorder matches within the currently open day and automatically recalculate start/end times
  const reorderCurrentDay = (date, fromIndex, toIndex) => {
    if (!onBulkSlots || readOnly || fromIndex === toIndex) return;
    const dayList = rows.filter((r) => r.slot.match_date === date).sort(sortBySlot);
    if (fromIndex < 0 || fromIndex >= dayList.length || toIndex < 0 || toIndex >= dayList.length) return;
    const nextList = [...dayList];
    const [moved] = nextList.splice(fromIndex, 1);
    nextList.splice(toIndex, 0, moved);

    onBulkSlots({
      ...slots,
      ...packDaySlots(nextList, date, scheduleSettings),
    });
  };

  // Slide the split point between Day i and Day i+1 (move boundary matches smoothly & repack times)
  const slideBoundary = (boundaryIdx, newLeftCount) => {
    if (!onBulkSlots || readOnly) return;
    const leftDate = days[boundaryIdx];
    const rightDate = days[boundaryIdx + 1];
    const leftRows = rows.filter((r) => r.slot.match_date === leftDate).sort(sortBySlot);
    const rightRows = rows.filter((r) => r.slot.match_date === rightDate).sort(sortBySlot);
    const combined = [...leftRows, ...rightRows];
    const split = Math.max(0, Math.min(combined.length, Number(newLeftCount)));

    const nextLeft = combined.slice(0, split);
    const nextRight = combined.slice(split);
    const nextSlots = {
      ...slots,
      ...packDaySlots(nextLeft, leftDate, scheduleSettings),
      ...packDaySlots(nextRight, rightDate, scheduleSettings),
    };
    onBulkSlots(nextSlots);
  };

  // tabs: the tournament days, then a catch-all for anything outside them or without a time
  const outside = rows.filter((r) => !r.slot.match_date || !days.includes(r.slot.match_date));
  const tabs = [...days.map((d) => ({ id: d, name: dayLabel(d) })), ...(outside.length ? [{ id: "outside", name: "Outside the days" }] : [])];
  const current = tabs.find((t) => t.id === active) ? active : tabs[0]?.id;
  const shown = (current === "outside" ? outside : rows.filter((r) => r.slot.match_date === current)).sort(sortBySlot);
  const currentDayIdx = days.indexOf(current);

  // jump to a match when a problem is clicked
  useEffect(() => {
    if (!focus) return;
    const row = rows.find((r) => r.fixture.match_no === focus.matchNo);
    if (!row) return;
    setActive(row.slot.match_date && days.includes(row.slot.match_date) ? row.slot.match_date : "outside");
    setTimeout(() => document.getElementById(`match-row-${focus.matchNo}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps

  const minutesOf = (list) => list.reduce((a, r) => a + (Number(r.slot.duration_minutes) || 0), 0);

  return (
    <div className="space-y-4">
      {/* Quick day-split sliders */}
      {!readOnly && days.length > 1 && onBulkSlots && (
        <div className={`${card} p-4 sm:px-5 sm:py-4`}>
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#0b1f3a]">Balance matches across days</h3>
            <p className="text-xs text-slate-500">
              Slide to move matches between days, or drag any match up/down inside a day to reorder times automatically.
            </p>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {days.slice(0, -1).map((d, idx) => {
              const nextD = days[idx + 1];
              const leftCount = rows.filter((r) => r.slot.match_date === d).length;
              const rightCount = rows.filter((r) => r.slot.match_date === nextD).length;
              const combined = leftCount + rightCount;
              return (
                <div key={`${d}-${nextD}`} className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5">
                  <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#0b1f3a]">
                      Day {idx + 1} <span className="font-medium text-slate-500">({leftCount})</span>
                    </span>
                    <span className="text-[10.5px] font-semibold text-slate-400">
                      {dayLabel(d)} ↔ {dayLabel(nextD)}
                    </span>
                    <span className="font-bold text-[#0b1f3a]">
                      Day {idx + 2} <span className="font-medium text-slate-500">({rightCount})</span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={combined}
                    step={1}
                    disabled={combined === 0}
                    value={leftCount}
                    onChange={(e) => slideBoundary(idx, e.target.value)}
                    aria-label={`Balance matches between Day ${idx + 1} and Day ${idx + 2}`}
                    className="h-1.5 w-full cursor-pointer accent-[#0b1f3a] disabled:opacity-40"
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className={card}>
        <div role="tablist" aria-label="Days" className="flex gap-1 overflow-x-auto border-b border-slate-200 px-2 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {tabs.map((t) => {
            const list = t.id === "outside" ? outside : rows.filter((r) => r.slot.match_date === t.id);
            const on = t.id === current;
            return (
              <button
                key={t.id}
                role="tab"
                aria-selected={on}
                type="button"
                onClick={() => {
                  setActive(t.id);
                  setDragIdx(null);
                  setDropIdx(null);
                }}
                className={`shrink-0 rounded-t-lg border-b-2 px-4 py-2.5 text-sm font-bold transition ${
                  on ? "border-[#0b1f3a] text-[#0b1f3a]" : "border-transparent text-slate-500 hover:text-slate-800"
                } ${t.id === "outside" ? "text-red-600" : ""}`}
              >
                {t.name}
                <span className={`ml-2 rounded-full px-2 py-0.5 text-xs ${on ? "bg-[#0b1f3a] text-[#f0d17a]" : "bg-slate-100 text-slate-600"}`}>
                  {list.length}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs text-slate-500">
          <span>
            {shown.length ? `${shown.length} matches · ${durationText(minutesOf(shown))} of play` : "No matches on this day"}
            {!readOnly && shown.length > 1 && <span className="ml-2 hidden text-slate-400 sm:inline">· Drag ⋮⋮ or use ↑ ↓ to reorder</span>}
          </span>
          {shown.length > 0 && shown[0].slot.start_time && (
            <span className="font-medium tabular-nums">
              {clock(shown[0].slot.start_time)} – {clock(endTime(shown.at(-1).slot.start_time, shown.at(-1).slot.duration_minutes))}
            </span>
          )}
        </div>

        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {shown.map(({ fixture, slot }, idx) => (
            <Row
              key={fixture.match_no}
              fixture={fixture}
              slot={slot}
              teams={teamsOf(fixture)}
              issues={issuesByMatch[fixture.match_no] || []}
              editing={editing === fixture.match_no}
              onEdit={() => setEditing(editing === fixture.match_no ? null : fixture.match_no)}
              days={days}
              dayIndex={currentDayIdx}
              rowIndex={idx}
              totalRows={shown.length}
              onMoveDay={moveMatchToDay}
              onReorder={current !== "outside" ? (fromI, toI) => reorderCurrentDay(current, fromI, toI) : null}
              onSlot={onSlot}
              readOnly={readOnly}
              action={renderAction ? renderAction(fixture) : null}
              highlight={focus?.matchNo === fixture.match_no}
              isDragging={dragIdx === idx}
              isDropTarget={dropIdx === idx && dragIdx !== null && dragIdx !== idx}
              dragHandlers={{
                onDragStart: (e) => {
                  setDragIdx(idx);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", String(idx));
                },
                onDragOver: (e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dropIdx !== idx) setDropIdx(idx);
                },
                onDrop: (e) => {
                  e.preventDefault();
                  const fromI = dragIdx !== null ? dragIdx : Number(e.dataTransfer.getData("text/plain"));
                  if (Number.isInteger(fromI) && fromI !== idx && current !== "outside") {
                    reorderCurrentDay(current, fromI, idx);
                  }
                  setDragIdx(null);
                  setDropIdx(null);
                },
                onDragEnd: () => {
                  setDragIdx(null);
                  setDropIdx(null);
                },
              }}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}
