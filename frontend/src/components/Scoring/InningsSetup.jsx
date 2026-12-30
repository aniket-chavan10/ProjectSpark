import { useState } from "react";
import { LuCheck, LuPlay, LuX } from "react-icons/lu";
import { fileUrl } from "../../api/sparkApi";
import { cx, TeamLogo } from "../ui/kit";
import MonthlyStarBadge, { TeamStarBadge } from "../Public/MonthlyStarBadge";

function initialsOf(name = "") {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function PickerAvatar({ name, photo, selected, isDark }) {
  const src = photo ? fileUrl(photo) : null;
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        width={30}
        height={30}
        className={cx(
          "h-[30px] w-[30px] shrink-0 rounded-full object-cover object-top",
          selected ? "ring-2 ring-orange-500" : isDark ? "ring-1 ring-white/15" : "ring-1 ring-slate-200"
        )}
      />
    );
  }
  return (
    <span
      className={cx(
        "inline-flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full text-[10.5px] font-extrabold tracking-wide",
        selected
          ? "bg-orange-500 text-white"
          : isDark
            ? "bg-zinc-800 text-zinc-200 ring-1 ring-inset ring-zinc-700"
            : "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200"
      )}
      aria-hidden="true"
    >
      {initialsOf(name)}
    </span>
  );
}

/** One clean selectable column: On strike / Non-striker / Opening bowler. */
function SlotColumn({ step, title, team, value, onChange, skip, skipLabel, isDark }) {
  const chosen = team.players.find((p) => String(p.playerId) === String(value));

  return (
    <section
      className={cx(
        "flex min-h-0 min-w-0 flex-col overflow-hidden rounded-2xl border shadow-sm",
        isDark ? "border-zinc-800 bg-zinc-900" : "border-slate-200 bg-white"
      )}
    >
      {/* Column header */}
      <div
        className={cx(
          "flex shrink-0 items-center gap-3 border-b px-3.5 py-3",
          chosen
            ? isDark
              ? "border-orange-500/30 bg-orange-500/10"
              : "border-orange-200 bg-orange-50/70"
            : isDark
              ? "border-zinc-800 bg-zinc-900"
              : "border-slate-100 bg-slate-50/80"
        )}
      >
        <span
          className={cx(
            "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular-nums transition",
            chosen
              ? "bg-orange-500 text-white"
              : isDark
                ? "bg-zinc-800 text-zinc-300 ring-1 ring-inset ring-zinc-700"
                : "bg-slate-900 text-white"
          )}
        >
          {chosen ? <LuCheck className="h-3.5 w-3.5" aria-hidden="true" /> : step}
        </span>

        <div className="min-w-0 flex-1">
          <p className={cx("text-sm font-bold leading-tight", isDark ? "text-white" : "text-slate-900")}>
            {title}
          </p>
          <p
            className={cx(
              "mt-0.5 truncate text-xs font-medium",
              chosen
                ? isDark
                  ? "text-orange-300"
                  : "text-orange-700"
                : isDark
                  ? "text-zinc-400"
                  : "text-slate-500"
            )}
          >
            {chosen ? chosen.name : `Tap a player from ${team.name}`}
          </p>
        </div>

        {chosen && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label={`Clear ${title}`}
            title="Clear selection"
            className={cx(
              "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition",
              isDark ? "text-zinc-300 hover:bg-zinc-800 hover:text-white" : "text-slate-500 hover:bg-orange-100 hover:text-orange-800"
            )}
          >
            <LuX className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Player rows */}
      <ul className="min-h-0 flex-1 space-y-1 overflow-y-auto p-2">
        {team.players.map((p) => {
          const id = String(p.playerId);
          const on = id === String(value);
          const off = Boolean(skip && skip.includes(id));

          return (
            <li key={p.playerId}>
              <button
                type="button"
                disabled={off}
                onClick={() => onChange(id)}
                className={cx(
                  "flex h-11 w-full items-center gap-2.5 rounded-xl border px-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500",
                  on
                    ? isDark
                      ? "border-orange-500 bg-orange-500/15 text-white"
                      : "border-orange-500 bg-orange-50 text-slate-950 shadow-[0_1px_2px_rgba(249,115,22,0.12)]"
                    : isDark
                      ? "border-transparent text-zinc-200 hover:bg-zinc-800"
                      : "border-transparent text-slate-800 hover:bg-slate-100",
                  off && "cursor-not-allowed opacity-40 hover:bg-transparent"
                )}
              >
                <PickerAvatar name={p.name} photo={p.profilePicture} selected={on} isDark={isDark} />

                <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">
                  {p.name}
                </span>

                {/* Single compact badge icon (shows total count if player has multiple) */}
                <MonthlyStarBadge playerId={p.playerId} size="sm" compact />

                {off && skipLabel ? (
                  <span
                    className={cx(
                      "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                      isDark ? "bg-zinc-800 text-zinc-400" : "bg-slate-200 text-slate-600"
                    )}
                  >
                    {skipLabel}
                  </span>
                ) : (
                  p.jerseyNumber != null && (
                    <span
                      className={cx(
                        "shrink-0 text-xs font-semibold tabular-nums",
                        on
                          ? isDark
                            ? "text-orange-300"
                            : "text-orange-700"
                          : isDark
                            ? "text-zinc-500"
                            : "text-slate-400"
                      )}
                    >
                      #{p.jerseyNumber}
                    </span>
                  )
                )}

                {on && (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-orange-500 text-white">
                    <LuCheck className="h-3 w-3" aria-hidden="true" />
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** Before the first ball of an innings: clean, effortless opener & opening bowler selection. */
export default function InningsSetup({ inningsNumber, battingTeam, bowlingTeam, banner, onSubmit, busy, theme = "light" }) {
  const isDark = theme === "dark";
  const [strikerId, setStrikerId] = useState("");
  const [nonStrikerId, setNonStrikerId] = useState("");
  const [bowlerId, setBowlerId] = useState("");

  const same = strikerId && strikerId === nonStrikerId;
  const ready = strikerId && nonStrikerId && bowlerId && !same;
  const pickedCount = [strikerId, nonStrikerId, bowlerId].filter(Boolean).length;
  const thin = battingTeam.players.length < 2 || bowlingTeam.players.length < 1;

  return (
    <section className="flex h-full min-h-0 flex-col gap-3" aria-labelledby="setup-title">
      {banner && (
        <p
          className={cx(
            "shrink-0 rounded-xl border px-4 py-2.5 text-[13px] font-semibold",
            isDark
              ? "border-orange-500/40 bg-orange-500/10 text-orange-200"
              : "border-orange-200 bg-orange-50 text-orange-900"
          )}
        >
          {banner}
        </p>
      )}

      {/* Clean header bar */}
      <div
        className={cx(
          "flex shrink-0 flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-sm",
          isDark ? "border-zinc-800 bg-zinc-900" : "border-slate-200 bg-white"
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <TeamLogo team={battingTeam} size={42} className={isDark ? "ring-1 ring-white/15" : "ring-1 ring-slate-200"} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="setup-title" className={cx("truncate text-base font-bold sm:text-lg", isDark ? "text-white" : "text-slate-950")}>
                {inningsNumber === 1 ? "Start the match" : "Start the chase"}
              </h2>
              <TeamStarBadge teamId={battingTeam.id} size="sm" compact />
              <span
                className={cx(
                  "rounded-full px-2 py-0.5 text-[10.5px] font-bold tabular-nums",
                  pickedCount === 3
                    ? isDark
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                    : isDark
                      ? "bg-zinc-800 text-zinc-300"
                      : "bg-slate-100 text-slate-600"
                )}
              >
                {pickedCount}/3 picked
              </span>
            </div>
            <p className={cx("truncate text-xs sm:text-[13px]", isDark ? "text-zinc-400" : "text-slate-500")}>
              <strong className={isDark ? "text-zinc-200" : "text-slate-800"}>{battingTeam.name}</strong> bat first · Pick two openers and the opening bowler.
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={!ready || thin || busy}
          onClick={() => onSubmit({ strikerId: Number(strikerId), nonStrikerId: Number(nonStrikerId), bowlerId: Number(bowlerId) })}
          className={cx(
            "inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-bold transition disabled:cursor-not-allowed",
            ready && !thin && !busy
              ? "bg-spark-grad text-white shadow-glow hover:brightness-110"
              : isDark
                ? "bg-zinc-800 text-zinc-500"
                : "bg-slate-200 text-slate-400"
          )}
        >
          <LuPlay className="h-4 w-4 shrink-0" aria-hidden="true" />
          {busy ? "Starting…" : "Start scoring"}
        </button>
      </div>

      {thin ? (
        <p
          className={cx(
            "rounded-xl border px-4 py-3 text-sm",
            isDark
              ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
              : "border-amber-200 bg-amber-50 text-amber-900"
          )}
        >
          A playing XI has not been set for one of the teams, so there is nobody to choose. Set the playing XI first.
        </p>
      ) : (
        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-3">
          <SlotColumn
            step="1"
            title="On strike"
            team={battingTeam}
            value={strikerId}
            onChange={setStrikerId}
            skip={[nonStrikerId]}
            skipLabel="Non-striker"
            isDark={isDark}
          />
          <SlotColumn
            step="2"
            title="Non-striker"
            team={battingTeam}
            value={nonStrikerId}
            onChange={setNonStrikerId}
            skip={[strikerId]}
            skipLabel="On strike"
            isDark={isDark}
          />
          <SlotColumn
            step="3"
            title="Opening bowler"
            team={bowlingTeam}
            value={bowlerId}
            onChange={setBowlerId}
            isDark={isDark}
          />
        </div>
      )}

      {same && <p className="shrink-0 text-sm font-medium text-red-500">The two openers must be different players.</p>}
    </section>
  );
}
