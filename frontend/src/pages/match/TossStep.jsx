import { useState } from "react";
import { LuArrowLeft, LuCircleCheck, LuPlay } from "react-icons/lu";
import { Alert, Button, cx, TeamLogo } from "../../components/ui/kit";
import { TeamStarBadge } from "../../components/Public/MonthlyStarBadge";

// Minimal cricket bat and ball icons
const BatIcon = ({ className }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <path d="M30.5 5.5 42.5 17.5 19 41c-1.6 1.6-4.2 1.6-5.8 0l-6.2-6.2c-1.6-1.6-1.6-4.2 0-5.8L30.5 5.5Z" fill="currentColor" opacity=".16" />
    <path d="M30.5 5.5 42.5 17.5 19 41c-1.6 1.6-4.2 1.6-5.8 0l-6.2-6.2c-1.6-1.6-1.6-4.2 0-5.8L30.5 5.5Z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
    <path d="m13 35-8 8" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

const BallIcon = ({ className }) => (
  <svg viewBox="0 0 48 48" className={className} fill="none" aria-hidden="true">
    <circle cx="24" cy="24" r="17" fill="currentColor" opacity=".16" />
    <circle cx="24" cy="24" r="17" stroke="currentColor" strokeWidth="2.4" />
    <path d="M12 12c6 5 6 19 0 24M36 12c-6 5-6 19 0 24" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);

function SectionHeading({ n, title, sub, isDark }) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span
        className={cx(
          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular-nums",
          isDark ? "bg-amber-400 text-amber-950" : "bg-slate-900 text-white"
        )}
      >
        {n}
      </span>
      <div className="min-w-0">
        <h2 className={cx("text-base font-bold leading-tight", isDark ? "text-white" : "text-slate-900")}>
          {title}
        </h2>
        {sub && <p className={cx("text-xs", isDark ? "text-slate-400" : "text-slate-500")}>{sub}</p>}
      </div>
    </div>
  );
}

function TeamOption({ team, selected, onClick, disabled, isDark }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "group relative flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:cursor-not-allowed sm:p-5",
        selected
          ? isDark
            ? "border-orange-500 bg-orange-500/10 ring-1 ring-inset ring-orange-500/40"
            : "border-orange-500 bg-orange-50/60 shadow-sm ring-1 ring-inset ring-orange-500/20"
          : isDark
            ? "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
            : "border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white"
      )}
    >
      <div
        className={cx(
          "shrink-0 rounded-full p-[1px]",
          selected ? "ring-2 ring-orange-500" : isDark ? "ring-1 ring-white/15" : "ring-1 ring-slate-200"
        )}
      >
        <TeamLogo team={team} size={56} />
      </div>

      <div className="min-w-0 flex-1">
        <p
          className={cx(
            "truncate font-display text-xl font-extrabold uppercase leading-tight tracking-wide sm:text-2xl",
            isDark ? "text-white" : "text-slate-950"
          )}
        >
          {team.team_name}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <TeamStarBadge teamId={team.id} size="sm" compact />
          <span
            className={cx(
              "text-xs font-semibold",
              selected
                ? isDark
                  ? "text-orange-300"
                  : "text-orange-700"
                : isDark
                  ? "text-slate-400"
                  : "text-slate-500"
            )}
          >
            {selected ? "Won the toss" : "Tap to select"}
          </span>
        </div>
      </div>

      <span
        className={cx(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition",
          selected
            ? "border-orange-500 bg-orange-500 text-white"
            : isDark
              ? "border-white/20 bg-transparent"
              : "border-slate-300 bg-white"
        )}
        aria-hidden="true"
      >
        {selected && <LuCircleCheck className="h-4 w-4" />}
      </span>
    </button>
  );
}

function DecisionOption({ selected, onClick, disabled, icon: Icon, title, hint, isDark }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={cx(
        "flex w-full items-center gap-4 rounded-2xl border p-4 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 disabled:cursor-not-allowed sm:p-5",
        selected
          ? isDark
            ? "border-orange-500 bg-orange-500/10 ring-1 ring-inset ring-orange-500/40"
            : "border-orange-500 bg-orange-50/60 shadow-sm ring-1 ring-inset ring-orange-500/20"
          : isDark
            ? "border-white/10 bg-white/[0.03] hover:border-white/25 hover:bg-white/[0.06]"
            : "border-slate-200 bg-slate-50/60 hover:border-slate-300 hover:bg-white"
      )}
    >
      <span
        className={cx(
          "flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition",
          selected
            ? "bg-orange-500 text-white"
            : isDark
              ? "bg-white/[0.06] text-slate-300"
              : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200"
        )}
      >
        <Icon className="h-6 w-6" />
      </span>

      <div className="min-w-0 flex-1">
        <p className={cx("text-base font-bold leading-tight", isDark ? "text-white" : "text-slate-900")}>
          {title}
        </p>
        <p className={cx("mt-0.5 text-xs", isDark ? "text-slate-400" : "text-slate-500")}>
          {hint}
        </p>
      </div>

      <span
        className={cx(
          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition",
          selected
            ? "border-orange-500 bg-orange-500 text-white"
            : isDark
              ? "border-white/20 bg-transparent"
              : "border-slate-300 bg-white"
        )}
        aria-hidden="true"
      >
        {selected && <LuCircleCheck className="h-4 w-4" />}
      </span>
    </button>
  );
}

/** Step 2: clean, minimal toss & decision screen supporting Light (default) and Dark mode. */
export default function TossStep({ details, onBack, onConfirm, busy, error, theme = "light" }) {
  const isDark = theme === "dark";
  const { match, team1, team2 } = details;
  const [winnerId, setWinnerId] = useState(null);
  const [decision, setDecision] = useState(null);

  const winner = [team1, team2].find((t) => t.id === winnerId);
  const other = winner ? (winner.id === team1.id ? team2 : team1) : null;
  const batting = winner && decision ? (decision === "bat" ? winner : other) : null;

  const cardCls = isDark
    ? "rounded-2xl border border-white/10 bg-[#101520] p-5 sm:p-6"
    : "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6";

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-24">
      {/* Compact match eyebrow */}
      <div className="text-center">
        <p className={cx("text-[11px] font-bold uppercase tracking-[0.2em]", isDark ? "text-amber-300" : "text-orange-600")}>
          {match?.tournament_name || "Match"} {match?.match_no ? `· Match ${match.match_no}` : ""}
        </p>
        <h1 className={cx("mt-1 font-display text-2xl font-extrabold uppercase tracking-wide sm:text-3xl", isDark ? "text-white" : "text-slate-950")}>
          Toss &amp; Decision
        </h1>
      </div>

      {/* Step 1: Toss Winner */}
      <section className={cardCls}>
        <SectionHeading
          n="1"
          title="Who won the toss?"
          sub="Select the team that called it right."
          isDark={isDark}
        />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TeamOption
            team={team1}
            selected={winnerId === team1.id}
            onClick={() => setWinnerId(team1.id)}
            disabled={busy}
            isDark={isDark}
          />
          <TeamOption
            team={team2}
            selected={winnerId === team2.id}
            onClick={() => setWinnerId(team2.id)}
            disabled={busy}
            isDark={isDark}
          />
        </div>
      </section>

      {/* Step 2: Decision */}
      <section
        className={cx(cardCls, "transition-opacity", !winner && "opacity-55")}
        aria-disabled={!winner}
      >
        <SectionHeading
          n="2"
          title={winner ? `What did ${winner.team_name} choose?` : "The decision"}
          sub={winner ? "Choose whether they will bat or bowl first." : "Select the toss winner first."}
          isDark={isDark}
        />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <DecisionOption
            selected={decision === "bat"}
            onClick={() => setDecision("bat")}
            disabled={busy || !winner}
            icon={BatIcon}
            title="Bat first"
            hint="Set a target for the opposition"
            isDark={isDark}
          />
          <DecisionOption
            selected={decision === "bowl"}
            onClick={() => setDecision("bowl")}
            disabled={busy || !winner}
            icon={BallIcon}
            title="Bowl first"
            hint="Chase whatever they score"
            isDark={isDark}
          />
        </div>
      </section>

      {/* Clean Toss Summary */}
      {batting && (
        <section
          aria-live="polite"
          className={cx(
            "flex items-center gap-4 rounded-2xl border-l-4 border-l-orange-500 px-5 py-4",
            isDark
              ? "border border-white/10 border-l-orange-500 bg-[#141a27] text-white"
              : "border border-slate-200 border-l-orange-500 bg-white text-slate-900 shadow-sm"
          )}
        >
          <TeamLogo team={winner} size={46} className={cx("shrink-0", isDark ? "ring-1 ring-white/20" : "ring-1 ring-slate-200")} />
          <div className="min-w-0 flex-1">
            <p className={cx("text-[10px] font-bold uppercase tracking-[0.18em]", isDark ? "text-orange-300" : "text-orange-600")}>
              Toss summary
            </p>
            <p className="mt-0.5 text-sm font-bold sm:text-base">
              {winner.team_name} won the toss and chose to <span className="uppercase">{decision}</span> first.
            </p>
            <p className={cx("text-xs", isDark ? "text-slate-400" : "text-slate-500")}>
              {batting.team_name} will bat in the 1st innings.
            </p>
          </div>
        </section>
      )}

      {error && <Alert tone="error">{error}</Alert>}

      {/* Sticky Bottom Bar */}
      <div
        className={cx(
          "fixed inset-x-0 bottom-0 z-20 border-t backdrop-blur-xl",
          isDark ? "border-white/10 bg-[#0b0f18]/95" : "border-slate-200 bg-white/95"
        )}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Button
            variant={isDark ? "glass" : "secondary"}
            icon={LuArrowLeft}
            onClick={onBack}
            disabled={busy}
          >
            Back to squads
          </Button>
          <Button
            size="lg"
            icon={LuPlay}
            busy={busy}
            disabled={!winner || !decision}
            onClick={() => onConfirm({ tossWinnerId: winner.id, tossDecision: decision })}
          >
            Start the match
          </Button>
        </div>
      </div>
    </div>
  );
}
