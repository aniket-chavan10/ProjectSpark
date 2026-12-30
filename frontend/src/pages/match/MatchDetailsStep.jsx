import { useEffect, useMemo, useState } from "react";
import {
  LuArrowRight,
  LuCalendarDays,
  LuCircleCheck,
  LuClock3,
  LuCrown,
  LuMapPin,
  LuShirt,
  LuSparkles,
  LuTimer,
  LuTriangleAlert,
} from "react-icons/lu";
import { fileUrl, publicApi } from "../../api/sparkApi";
import { Alert, Button, cx, TeamLogo } from "../../components/ui/kit";
import { dayLabel, clock } from "../../components/AdminDashboard/Schedule/timeUtils";
import MonthlyStarBadge, { TeamStarBadge } from "../../components/Public/MonthlyStarBadge";
import { BAT_STYLE_LABEL, formatBowlingStyle } from "../../utils/playerProfile";

const stageName = (m) =>
  ({ group: m.group_name ? `Group ${m.group_name}` : "Group stage", semi: "Semi-final", third_place: "Third place", final: "Final" })[
    m.stage
  ] || "Match";

const STAR_SHORT = {
  best_batsman: "Best Batsman",
  best_bowler: "Best Bowler",
  best_allrounder: "All-Rounder",
  best_fielder: "Best Fielder",
};

const ROLE_META = {
  batsman: {
    label: "Batter",
    light: "bg-orange-50 text-orange-700 ring-orange-200",
    dark: "bg-orange-500/15 text-orange-300 ring-orange-400/30",
  },
  bowler: {
    label: "Bowler",
    light: "bg-sky-50 text-sky-700 ring-sky-200",
    dark: "bg-sky-500/15 text-sky-300 ring-sky-400/30",
  },
  all_rounder: {
    label: "All-rounder",
    light: "bg-violet-50 text-violet-700 ring-violet-200",
    dark: "bg-violet-500/15 text-violet-300 ring-violet-400/30",
  },
  wicket_keeper: {
    label: "Keeper",
    light: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    dark: "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30",
  },
};

function initialsOf(name = "") {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function RosterAvatar({ name, photo, size = 38, special = false, isDark = false }) {
  const src = photo ? fileUrl(photo) : null;
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={cx(
          "shrink-0 rounded-full object-cover object-top",
          special ? "ring-2 ring-amber-400" : isDark ? "ring-1 ring-white/15" : "ring-1 ring-slate-200"
        )}
      />
    );
  }
  return (
    <span
      style={{ width: size, height: size }}
      className={cx(
        "inline-flex shrink-0 items-center justify-center rounded-full text-xs font-extrabold tracking-wide",
        special
          ? isDark
            ? "bg-amber-400/20 text-amber-200 ring-2 ring-amber-400/80"
            : "bg-amber-100 text-amber-900 ring-2 ring-amber-400"
          : isDark
            ? "bg-slate-800 text-slate-300 ring-1 ring-inset ring-white/10"
            : "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200"
      )}
      aria-hidden="true"
    >
      {initialsOf(name)}
    </span>
  );
}

/** One horizontal roster row inside the official Playing XI team sheet. */
function RosterRow({ p, order, specialCard, isDark }) {
  const isSpecial = Boolean(specialCard);
  const starLabel = specialCard ? STAR_SHORT[specialCard.category] || specialCard.categoryLabel : null;
  const roleMeta = ROLE_META[p.playing_role] || null;
  const batText = BAT_STYLE_LABEL[p.batting_style] || null;
  const bowlText = formatBowlingStyle(p.bowling_arm, p.bowling_style) || null;
  const styleLine = [batText, bowlText].filter(Boolean).join(" · ");
  const jersey = p.jersey_number != null ? `#${p.jersey_number}` : null;

  return (
    <li
      className={cx(
        "flex items-center gap-3 px-4 py-3 transition-colors sm:px-5",
        isSpecial
          ? isDark
            ? "border-l-[3px] border-l-amber-400 bg-gradient-to-r from-amber-500/[0.14] via-amber-500/[0.04] to-transparent"
            : "border-l-[3px] border-l-amber-400 bg-gradient-to-r from-amber-50 via-amber-50/40 to-white"
          : isDark
            ? "border-l-[3px] border-l-transparent hover:bg-white/[0.03]"
            : "border-l-[3px] border-l-transparent hover:bg-slate-50/80"
      )}
    >
      {/* Batting order */}
      <span
        className={cx(
          "w-5 shrink-0 text-center text-xs font-bold tabular-nums",
          isSpecial ? (isDark ? "text-amber-300" : "text-amber-700") : isDark ? "text-slate-500" : "text-slate-400"
        )}
      >
        {String(order).padStart(2, "0")}
      </span>

      {/* Avatar */}
      <div className="relative shrink-0">
        <RosterAvatar name={p.players_name} photo={p.profile_picture} size={40} special={isSpecial} isDark={isDark} />
        {isSpecial && (
          <span
            className={cx(
              "absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-amber-950 ring-2",
              isDark ? "ring-[#101520]" : "ring-white"
            )}
            title={`${starLabel} · ${specialCard.monthLabel}`}
          >
            <LuCrown className="h-2.5 w-2.5" aria-hidden="true" />
          </span>
        )}
      </div>

      {/* Name, tags & role */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={cx(
              "truncate text-sm font-bold",
              isSpecial ? (isDark ? "text-amber-50" : "text-slate-950") : isDark ? "text-white" : "text-slate-900"
            )}
          >
            {p.players_name}
          </span>
          {jersey && (
            <span className={cx("text-[11px] font-semibold tabular-nums", isDark ? "text-slate-500" : "text-slate-400")}>
              {jersey}
            </span>
          )}
          {p.is_captain && (
            <span className="rounded bg-amber-400 px-1.5 py-[1px] text-[9.5px] font-black leading-none text-amber-950" title="Captain">
              C
            </span>
          )}
          {p.is_vice_captain && !p.is_captain && (
            <span className={cx("rounded px-1.5 py-[1px] text-[9.5px] font-black leading-none", isDark ? "bg-slate-300 text-slate-900" : "bg-slate-200 text-slate-800")} title="Vice-captain">
              VC
            </span>
          )}
          {p.is_keeper && (
            <span
              className={cx(
                "rounded px-1.5 py-[1px] text-[9.5px] font-bold leading-none ring-1 ring-inset",
                isDark ? "bg-emerald-500/20 text-emerald-300 ring-emerald-400/35" : "bg-emerald-50 text-emerald-700 ring-emerald-200"
              )}
              title="Wicket-keeper"
            >
              WK
            </span>
          )}
        </div>

        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
          {roleMeta && (
            <span
              className={cx(
                "inline-flex rounded-full px-2 py-[1px] text-[10px] font-bold ring-1 ring-inset",
                isDark ? roleMeta.dark : roleMeta.light
              )}
            >
              {roleMeta.label}
            </span>
          )}
          {isSpecial && (
            <span
              className={cx(
                "inline-flex items-center gap-1 rounded-full px-2 py-[1px] text-[10px] font-bold ring-1 ring-inset",
                isDark ? "bg-amber-400/15 text-amber-300 ring-amber-400/35" : "bg-amber-100 text-amber-900 ring-amber-300"
              )}
            >
              <LuSparkles className="h-2.5 w-2.5" aria-hidden="true" />
              {starLabel}
            </span>
          )}
          {styleLine && (
            <span className={cx("truncate text-[11px]", isDark ? "text-slate-400" : "text-slate-500")}>
              {styleLine}
            </span>
          )}
        </div>
      </div>

      {/* Earned badges */}
      <div className="flex shrink-0 items-center">
        <MonthlyStarBadge playerId={p.player_id} size="sm" compact />
      </div>
    </li>
  );
}

/** One side of the official Match Centre Playing XI sheet. */
function TeamSheet({ team, specialByPlayer, teamSpecialCard, isDark }) {
  const ready = team.squad.length >= 2;
  const full = team.squad.length >= 11;
  const isBestTeam = Boolean(teamSpecialCard);
  const captain = team.squad.find((p) => p.is_captain);
  const keeper = team.squad.find((p) => p.is_keeper);

  return (
    <section
      aria-label={`${team.team_name} playing XI`}
      className={cx(
        "flex flex-col overflow-hidden rounded-2xl border shadow-sm",
        isDark
          ? isBestTeam
            ? "border-amber-400/45 bg-[#101520]"
            : "border-white/10 bg-[#101520]"
          : isBestTeam
            ? "border-amber-300 bg-white"
            : "border-slate-200 bg-white"
      )}
    >
      {/* Team Header */}
      <header
        className={cx(
          "flex items-center gap-3.5 border-b px-4 py-4 sm:px-5",
          isDark
            ? isBestTeam
              ? "border-amber-400/20 bg-gradient-to-r from-amber-500/[0.12] via-[#131823] to-[#131823]"
              : "border-white/10 bg-[#141a27]"
            : isBestTeam
              ? "border-amber-200 bg-gradient-to-r from-amber-50 via-white to-white"
              : "border-slate-200 bg-slate-50/70"
        )}
      >
        <div
          className={cx(
            "shrink-0 rounded-full p-[1px]",
            isBestTeam ? "ring-2 ring-amber-400" : isDark ? "ring-1 ring-white/15" : "ring-1 ring-slate-200"
          )}
        >
          <TeamLogo team={team} size={46} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              className={cx(
                "truncate font-display text-xl font-extrabold uppercase tracking-wide sm:text-2xl",
                isDark ? "text-white" : "text-slate-950"
              )}
            >
              {team.team_name}
            </h2>
            <TeamStarBadge teamId={team.id} size="sm" maxVisible={4} />
          </div>
          <div
            className={cx(
              "mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs",
              isDark ? "text-slate-400" : "text-slate-500"
            )}
          >
            {captain && <span>C: {captain.players_name}</span>}
            {keeper && <span>WK: {keeper.players_name}</span>}
            {!captain && !keeper && <span>Playing XI</span>}
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <span
            className={cx(
              "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10.5px] font-bold tabular-nums ring-1 ring-inset",
              full
                ? isDark
                  ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/30"
                  : "bg-emerald-50 text-emerald-700 ring-emerald-200"
                : ready
                  ? isDark
                    ? "bg-amber-500/15 text-amber-300 ring-amber-400/30"
                    : "bg-amber-50 text-amber-700 ring-amber-200"
                  : isDark
                    ? "bg-red-500/15 text-red-300 ring-red-400/30"
                    : "bg-red-50 text-red-700 ring-red-200"
            )}
          >
            {full && <LuCircleCheck className="h-3 w-3" aria-hidden="true" />}
            {team.squad.length} XI
          </span>
          {isBestTeam && (
            <span
              className={cx(
                "inline-flex items-center gap-1 text-[9.5px] font-extrabold uppercase tracking-wider",
                isDark ? "text-amber-300" : "text-amber-700"
              )}
            >
              <LuCrown className="h-2.5 w-2.5" aria-hidden="true" />
              Best Team
            </span>
          )}
        </div>
      </header>

      {/* Column legend */}
      {ready && (
        <div
          className={cx(
            "flex items-center justify-between border-b px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] sm:px-5",
            isDark
              ? "border-white/[0.06] bg-black/20 text-slate-500"
              : "border-slate-100 bg-slate-50/50 text-slate-400"
          )}
        >
          <span>Order · Player &amp; Role</span>
          <span>Badges</span>
        </div>
      )}

      {/* Playing XI List */}
      {!ready ? (
        <div className="p-5">
          <Alert tone="warn" title="The playing XI is not set">
            The team admin must choose it (Squad) before the toss, or the toss will not start.
          </Alert>
        </div>
      ) : (
        <ol className={cx("divide-y", isDark ? "divide-white/[0.06]" : "divide-slate-100")}>
          {team.squad.map((p, i) => (
            <RosterRow
              key={p.player_id}
              p={p}
              order={p.batting_order || i + 1}
              specialCard={specialByPlayer[Number(p.player_id)] || null}
              isDark={isDark}
            />
          ))}
        </ol>
      )}

      {/* Reserves */}
      {team.reserves && team.reserves.length > 0 && (
        <div
          className={cx(
            "mt-auto border-t px-4 py-3 sm:px-5",
            isDark ? "border-white/10 bg-black/20" : "border-slate-100 bg-slate-50/70"
          )}
        >
          <p className={cx("mb-2 text-[10px] font-bold uppercase tracking-[0.18em]", isDark ? "text-slate-500" : "text-slate-400")}>
            Bench / Reserves ({team.reserves.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {team.reserves.map((p) => {
              const sp = specialByPlayer[Number(p.player_id)];
              return (
                <span
                  key={p.player_id}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-full border py-0.5 pl-1 pr-2.5 text-xs font-medium",
                    sp
                      ? isDark
                        ? "border-amber-400/40 bg-amber-500/10 text-amber-100"
                        : "border-amber-300 bg-amber-50 text-amber-900"
                      : isDark
                        ? "border-white/10 bg-white/[0.03] text-slate-300"
                        : "border-slate-200 bg-white text-slate-700"
                  )}
                >
                  <RosterAvatar name={p.players_name} photo={p.profile_picture} size={20} special={Boolean(sp)} isDark={isDark} />
                  <span>{p.players_name}</span>
                  <MonthlyStarBadge playerId={p.player_id} size="sm" compact />
                </span>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

/** Step 1: Official Match Centre layout with clean Light mode (default) and optional Dark mode. */
export default function MatchDetailsStep({ details, onNext, theme = "light" }) {
  const isDark = theme === "dark";
  const { match, team1, team2 } = details;
  const ready = team1 && team2;
  const blocked = ready && (team1.squad.length < 2 || team2.squad.length < 2);
  const [monthlyCards, setMonthlyCards] = useState([]);

  useEffect(() => {
    let alive = true;
    publicApi
      .monthlyCards()
      .then((res) => {
        if (alive) setMonthlyCards((res && res.cards) || []);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const { specialByPlayer, teamSpecialById } = useMemo(() => {
    const pMap = {};
    const tMap = {};
    for (const c of monthlyCards) {
      if (c.category === "best_team" || c.isTeam) {
        const tid = Number(c.teamId);
        if (tid && !tMap[tid]) tMap[tid] = c;
      } else {
        const pid = Number(c.playerId);
        if (pid && !pMap[pid]) pMap[pid] = c;
      }
    }
    return { specialByPlayer: pMap, teamSpecialById: tMap };
  }, [monthlyCards]);

  const whenText = match.match_date_str
    ? `${dayLabel(match.match_date_str)}${match.start_time_str ? ` · ${clock(match.start_time_str)}` : ""}`
    : "Not scheduled";

  const renderTeamTitle = (team, align) => {
    const special = teamSpecialById[Number(team.id)];
    const isRight = align === "right";
    return (
      <div
        className={cx(
          "flex min-w-0 items-center gap-3 sm:gap-4",
          isRight ? "flex-row-reverse text-right sm:flex-row sm:text-left" : "text-left sm:flex-row-reverse sm:text-right"
        )}
      >
        <div
          className={cx(
            "shrink-0 rounded-full p-[1px]",
            special ? "ring-2 ring-amber-400" : isDark ? "ring-1 ring-white/20" : "ring-1 ring-slate-200"
          )}
        >
          <TeamLogo team={team} size={58} />
        </div>
        <div className="min-w-0">
          <h1
            className={cx(
              "truncate font-display text-2xl font-extrabold uppercase leading-tight tracking-wide sm:text-3xl",
              isDark ? "text-white" : "text-slate-950"
            )}
          >
            {team.team_name}
          </h1>
          <div className={cx("mt-1 flex flex-wrap items-center gap-2", isRight ? "justify-end sm:justify-start" : "justify-start sm:justify-end")}>
            <TeamStarBadge teamId={team.id} size="sm" maxVisible={4} />
            {special && (
              <span
                className={cx(
                  "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider ring-1 ring-inset",
                  isDark
                    ? "bg-amber-400/15 text-amber-300 ring-amber-400/35"
                    : "bg-amber-100 text-amber-900 ring-amber-300"
                )}
              >
                <LuCrown className="h-2.5 w-2.5" aria-hidden="true" />
                Best Team · {special.monthLabel}
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-24">
      {/* Compact Scoreboard-Style Match Header */}
      <section
        className={cx(
          "overflow-hidden rounded-2xl border shadow-sm",
          isDark ? "border-white/10 bg-[#101520] shadow-xl" : "border-slate-200 bg-white"
        )}
      >
        <div
          className={cx(
            "flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2.5 text-[11px] font-bold uppercase tracking-[0.18em]",
            isDark
              ? "border-white/[0.08] bg-[#141a27]"
              : "border-slate-100 bg-slate-50"
          )}
        >
          <span className={isDark ? "text-amber-300" : "text-orange-600"}>
            {match.tournament_name || "Tournament"}
          </span>
          <span className={isDark ? "text-slate-400" : "text-slate-500"}>
            {stageName(match)} · Match {match.match_no}
          </span>
        </div>

        {ready ? (
          <div className="grid grid-cols-1 items-center gap-4 px-5 py-6 sm:grid-cols-[1fr_auto_1fr] sm:gap-6 sm:px-8 sm:py-7">
            {renderTeamTitle(team1, "left")}
            <div
              className={cx(
                "mx-auto flex h-10 w-10 items-center justify-center rounded-full border font-display text-sm font-extrabold tracking-widest sm:h-12 sm:w-12 sm:text-base",
                isDark
                  ? "border-white/15 bg-black/40 text-slate-300"
                  : "border-slate-200 bg-slate-100 text-slate-500"
              )}
            >
              VS
            </div>
            {renderTeamTitle(team2, "right")}
          </div>
        ) : (
          <p className={cx("py-12 text-center text-sm", isDark ? "text-slate-300" : "text-slate-500")}>
            The teams of this match are not decided yet.
          </p>
        )}

        <div
          className={cx(
            "flex flex-wrap items-center gap-x-6 gap-y-2 border-t px-5 py-3 text-xs font-semibold sm:px-8",
            isDark
              ? "border-white/[0.08] bg-black/25 text-slate-300"
              : "border-slate-100 bg-slate-50/70 text-slate-600"
          )}
        >
          <span className="inline-flex items-center gap-2">
            <LuCalendarDays className={cx("h-3.5 w-3.5", isDark ? "text-amber-400" : "text-orange-500")} aria-hidden="true" />
            {whenText}
          </span>
          {match.venue && (
            <span className="inline-flex items-center gap-2">
              <LuMapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {match.venue}
            </span>
          )}
          <span className="inline-flex items-center gap-2">
            <LuShirt className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {match.overs || 5} overs a side
          </span>
          {match.duration_minutes && (
            <span className="inline-flex items-center gap-2">
              <LuTimer className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              {match.duration_minutes} min slot
            </span>
          )}
        </div>
      </section>

      {/* Side-by-Side Playing XI Team Sheets */}
      {ready && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <TeamSheet
            team={team1}
            specialByPlayer={specialByPlayer}
            teamSpecialCard={teamSpecialById[Number(team1.id)] || null}
            isDark={isDark}
          />
          <TeamSheet
            team={team2}
            specialByPlayer={specialByPlayer}
            teamSpecialCard={teamSpecialById[Number(team2.id)] || null}
            isDark={isDark}
          />
        </div>
      )}

      {/* Sticky Bottom Action Bar */}
      <div
        className={cx(
          "fixed inset-x-0 bottom-0 z-20 border-t backdrop-blur-xl",
          isDark
            ? "border-white/10 bg-[#0b0f18]/95"
            : "border-slate-200 bg-white/95"
        )}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <p
            className={cx(
              "flex items-center gap-2 text-xs font-semibold sm:text-sm",
              blocked
                ? isDark
                  ? "text-amber-300"
                  : "text-amber-700"
                : isDark
                  ? "text-slate-300"
                  : "text-slate-600"
            )}
          >
            {blocked ? (
              <>
                <LuTriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
                One team has no playing XI yet.
              </>
            ) : (
              <>
                <LuClock3 className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                Squads lock at the toss.
              </>
            )}
          </p>
          <Button size="lg" iconRight={LuArrowRight} disabled={!ready} onClick={onNext}>
            Continue to the toss
          </Button>
        </div>
      </div>
    </div>
  );
}
