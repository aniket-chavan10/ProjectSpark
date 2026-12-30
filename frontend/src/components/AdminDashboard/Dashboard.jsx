import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  LuArrowRight,
  LuAward,
  LuBell,
  LuCalendarClock,
  LuCheck,
  LuChevronRight,
  LuExternalLink,
  LuFlame,
  LuImagePlus,
  LuMapPin,
  LuMegaphone,
  LuPin,
  LuRadio,
  LuRepeat,
  LuSettings2,
  LuShield,
  LuSparkles,
  LuTrendingUp,
  LuTrophy,
  LuUsers,
} from "react-icons/lu";
import { publicApi, shortDate, teamNewsApi } from "../../api/sparkApi";
import { Badge, Spinner, TeamLogo, cx } from "../ui/kit";
import { shortTeamName, teamCode } from "../Scoring/scoreUtils";
import { PlayerPhoto, TeamName, useLoad } from "../Public/ui";

const STATUS = {
  pending: ["Setup", "slate"],
  open: ["Open", "blue"],
  setup_done: ["Ready", "blue"],
  allocated: ["Scheduled", "blue"],
  live: ["Live", "red"],
  completed: ["Finished", "green"],
  cancelled: ["Cancelled", "slate"],
};

const TONE_ICON = {
  green: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70",
  amber: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70",
  red: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/70",
  slate: "bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200/70",
};

const FORM_TONE = {
  W: "bg-emerald-600 text-white",
  L: "bg-rose-600 text-white",
  T: "bg-slate-400 text-white",
};

const SQUAD_MIN = 11;

const clock12 = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
  if (!m) return t || "";
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "am" : "pm"}`;
};

const oversToDecimal = (overs) => {
  const s = String(overs ?? "").trim();
  if (!s) return 0;
  const [whole, balls] = s.split(".");
  return (Number(whole) || 0) + (Number(balls) || 0) / 6;
};

const niceMax = (v, min = 4) => {
  if (v <= min) return min;
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 1.5, 2, 2.5, 4, 5, 10].find((k) => k * p >= v) || 10) * p;
};

// What the team representative should look at first, most urgent first.
const attention = (o, unread) => {
  const list = [];
  const live = (o.hosted || []).find((t) => t.live > 0);
  if (live) {
    list.push({
      tone: "green",
      icon: LuRadio,
      text: `${live.name || "Your tournament"} has a live match`,
      hint: "Open live scoring console",
      go: { to: "organize", tournamentId: live.id, step: 5 },
    });
  }
  (o.hosting || [])
    .filter((h) => !h.tournamentId)
    .forEach((h) =>
      list.push({
        tone: "amber",
        icon: LuCalendarClock,
        text: `Set up tournament (${shortDate(h.startDate)} – ${shortDate(h.endDate)})`,
        hint: "Reserved hosting dates",
        go: { to: "organize" },
      })
    );
  if (o.players.length < SQUAD_MIN) {
    list.push({
      tone: "amber",
      icon: LuUsers,
      text: `Add ${SQUAD_MIN - o.players.length} more player${SQUAD_MIN - o.players.length === 1 ? "" : "s"}`,
      hint: `${o.players.length}/${SQUAD_MIN} needed for a full XI`,
      go: { to: "players" },
    });
  }
  if (!o.logo) {
    list.push({
      tone: "slate",
      icon: LuImagePlus,
      text: "Upload your team logo",
      hint: "Shown on scorecards & overlays",
      go: { to: "profile" },
    });
  }
  if (unread > 0) {
    list.push({
      tone: "slate",
      icon: LuBell,
      text: `${unread} unread notification${unread === 1 ? "" : "s"}`,
      hint: "View updates & results",
      go: { to: "alerts" },
    });
  }
  return list;
};

// Enrich a completed match from this team's perspective (runs, overs, run rate, opponent comparison).
const analyzeMatch = (teamId, m) => {
  const mine = (m.innings || []).find((i) => Number(i.teamId) === Number(teamId)) || null;
  const oppInn = (m.innings || []).find((i) => Number(i.teamId) !== Number(teamId)) || null;
  const other = (m.teams || []).find((t) => Number(t.id) !== Number(teamId)) || null;
  const res = m.winnerTeamId == null ? "T" : Number(m.winnerTeamId) === Number(teamId) ? "W" : "L";
  const myRuns = mine ? Number(mine.runs) || 0 : 0;
  const oppRuns = oppInn ? Number(oppInn.runs) || 0 : 0;
  const myOversDec = mine ? oversToDecimal(mine.overs) : 0;
  const oppOversDec = oppInn ? oversToDecimal(oppInn.overs) : 0;
  const myRR = myOversDec > 0 ? Number((myRuns / myOversDec).toFixed(2)) : 0;
  const oppRR = oppOversDec > 0 ? Number((oppRuns / oppOversDec).toFixed(2)) : 0;
  const oppName = other ? other.name : "Opponent";

  return {
    matchId: m.matchId,
    res,
    date: m.date,
    tournament: m.tournament || "Match",
    stageLabel: m.stageLabel || "",
    resultText: m.result || (res === "W" ? "Won" : res === "L" ? "Lost" : "Tied"),
    oppName,
    oppShort: shortTeamName(oppName) || oppName,
    oppCode: teamCode(oppName) || "OPP",
    oppLogo: other?.logo || null,
    myRuns,
    myWkts: mine ? Number(mine.wickets) || 0 : 0,
    myOvers: mine ? mine.overs : "0.0",
    myOversDec,
    myRR,
    oppRuns,
    oppWkts: oppInn ? Number(oppInn.wickets) || 0 : 0,
    oppOvers: oppInn ? oppInn.overs : "0.0",
    oppOversDec,
    oppRR,
    hasMyInn: Boolean(mine),
    hasOppInn: Boolean(oppInn),
  };
};

// Categorize squad composition from player role flags.
const squadMix = (players = []) => {
  let batters = 0;
  let bowlers = 0;
  let allRounders = 0;
  let keepers = 0;
  let unset = 0;
  players.forEach((p) => {
    const r = String(p.playingRole || p.stats?.derivedRole || "").toLowerCase();
    if (p.isWicketKeeper || r.includes("keeper")) keepers += 1;
    else if (r.includes("all")) allRounders += 1;
    else if (r.includes("bowl")) bowlers += 1;
    else if (r.includes("bat")) batters += 1;
    else unset += 1;
  });
  return [
    { key: "bat", label: "Batters", count: batters, color: "bg-[#0b1f3a]" },
    { key: "all", label: "All-rounders", count: allRounders, color: "bg-[#d4af57]" },
    { key: "bowl", label: "Bowlers", count: bowlers, color: "bg-emerald-600" },
    { key: "wk", label: "Keepers", count: keepers, color: "bg-sky-600" },
    ...(unset > 0 ? [{ key: "unset", label: "Unset", count: unset, color: "bg-slate-300" }] : []),
  ];
};

function StatCell({ label, value, sub, accent, onClick }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={cx(
        "flex min-w-0 flex-col items-center justify-center px-2 py-3 text-center sm:py-3.5",
        onClick && "transition-colors hover:bg-white/[0.06] active:bg-white/[0.1]"
      )}
    >
      <span
        className={cx(
          "font-display text-2xl font-extrabold leading-none tracking-wide tabular-nums sm:text-[28px]",
          accent ? "text-[#f0d17a]" : "text-white"
        )}
      >
        {value}
      </span>
      <span className="mt-1 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-300/80 sm:text-[10.5px]">
        {label}
      </span>
      {sub && <span className="mt-0.5 text-[10px] font-medium text-slate-400">{sub}</span>}
    </Tag>
  );
}

/* --------------------- Interactive Paired Match Chart --------------------- */

function MatchComparisonChart({ matches, mode, selectedIdx, onSelect, onOpenMatch }) {
  const boxRef = useRef(null);
  const [W, setW] = useState(560);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const measure = () => el.clientWidth && setW(Math.max(280, Math.round(el.clientWidth)));
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (!matches.length) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-12 text-center">
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm ring-1 ring-slate-200/70">
          <LuTrendingUp className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="mt-3 text-sm font-semibold text-slate-800">No match data yet</p>
        <p className="mt-1 max-w-xs text-xs text-slate-500">
          After your first completed match, your score vs opponent and run rate comparisons appear here.
        </p>
      </div>
    );
  }

  const H = 200;
  const PAD = { l: 34, r: 10, t: 18, b: 40 };
  const plotW = W - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;

  const myVal = (m) => (mode === "rr" ? m.myRR : m.myRuns);
  const oppVal = (m) => (mode === "rr" ? m.oppRR : m.oppRuns);

  const rawMax = Math.max(0, ...matches.map((m) => Math.max(myVal(m), oppVal(m))));
  const max = mode === "rr" ? niceMax(rawMax, 6) : niceMax(rawMax, 20);
  const ticks = [0, max / 2, max];

  const count = matches.length;
  const band = plotW / count;
  const innerGap = count > 6 ? 2 : 4;
  const barW = Math.min(24, Math.max(8, (band - innerGap - (count > 6 ? 8 : 16)) / 2));
  const groupW = barW * 2 + innerGap;
  const yOf = (v) => PAD.t + plotH - (v / max) * plotH;

  const active = matches[selectedIdx] || matches[matches.length - 1];

  return (
    <div className="space-y-3">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-slate-500">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" aria-hidden="true" />
            You (Win)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" aria-hidden="true" />
            You (Loss)
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-slate-300" aria-hidden="true" />
            Opponent
          </span>
        </div>
        <span className="text-[10.5px] font-medium text-slate-400">
          {mode === "rr" ? "Runs per over" : "Total runs"} · Tap bar for details
        </span>
      </div>

      {/* Responsive paired-bar SVG chart */}
      <div ref={boxRef} className="w-full min-w-0">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full select-none" role="img" aria-label="Match performance vs opponent">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={yOf(t)} y2={yOf(t)} className="stroke-slate-100" strokeWidth="1" />
              <text x={PAD.l - 7} y={yOf(t)} textAnchor="end" dominantBaseline="middle" className="fill-slate-400 font-medium" style={{ fontSize: 10.5 }}>
                {mode === "rr" ? Number(t).toFixed(t % 1 ? 1 : 0) : Math.round(t)}
              </text>
            </g>
          ))}

          {matches.map((m, i) => {
            const cxPos = PAD.l + band * i + band / 2;
            const gx = cxPos - groupW / 2;
            const isActive = active && active.matchId === m.matchId;

            const v1 = myVal(m);
            const v2 = oppVal(m);
            const h1 = v1 > 0 ? Math.max(4, (v1 / max) * plotH) : 0;
            const h2 = v2 > 0 ? Math.max(4, (v2 / max) * plotH) : 0;
            const r1 = Math.min(4, h1);
            const r2 = Math.min(4, h2);

            const myFill = m.res === "W" ? "#059669" : m.res === "L" ? "#e11d48" : "#64748b";
            const badgeBg = m.res === "W" ? "#ecfdf5" : m.res === "L" ? "#fff1f2" : "#f1f5f9";
            const badgeFg = m.res === "W" ? "#047857" : m.res === "L" ? "#be123c" : "#475569";

            return (
              <g
                key={m.matchId}
                onMouseEnter={() => onSelect(i)}
                onClick={() => onSelect(i)}
                onFocus={() => onSelect(i)}
                tabIndex={0}
                role="button"
                aria-label={`${m.oppShort}: ${v1} vs ${v2}`}
                className="cursor-pointer outline-none"
              >
                {/* Soft highlight column */}
                <rect
                  x={PAD.l + band * i + 2}
                  y={PAD.t - 4}
                  width={Math.max(0, band - 4)}
                  height={plotH + 4}
                  rx="8"
                  fill={isActive ? "#f1f5f9" : "transparent"}
                />

                {/* Your team bar */}
                {h1 > 0 && (
                  <path
                    d={`M${gx},${PAD.t + plotH} V${PAD.t + plotH - h1 + r1} Q${gx},${PAD.t + plotH - h1} ${gx + r1},${PAD.t + plotH - h1} H${gx + barW - r1} Q${gx + barW},${PAD.t + plotH - h1} ${gx + barW},${PAD.t + plotH - h1 + r1} V${PAD.t + plotH} Z`}
                    fill={myFill}
                    opacity={isActive ? 1 : 0.85}
                  />
                )}

                {/* Opponent bar */}
                {h2 > 0 && (
                  <path
                    d={`M${gx + barW + innerGap},${PAD.t + plotH} V${PAD.t + plotH - h2 + r2} Q${gx + barW + innerGap},${PAD.t + plotH - h2} ${gx + barW + innerGap + r2},${PAD.t + plotH - h2} H${gx + groupW - r2} Q${gx + groupW},${PAD.t + plotH - h2} ${gx + groupW},${PAD.t + plotH - h2 + r2} V${PAD.t + plotH} Z`}
                    fill={isActive ? "#94a3b8" : "#cbd5e1"}
                  />
                )}

                {/* Value label above active bar pair */}
                {isActive && (
                  <>
                    <text x={gx + barW / 2} y={PAD.t + plotH - h1 - 5} textAnchor="middle" style={{ fontSize: 9.5, fontWeight: 800 }} fill={myFill}>
                      {mode === "rr" ? v1.toFixed(1) : v1}
                    </text>
                    <text x={gx + barW + innerGap + barW / 2} y={PAD.t + plotH - h2 - 5} textAnchor="middle" style={{ fontSize: 9.5, fontWeight: 700 }} fill="#64748b">
                      {mode === "rr" ? v2.toFixed(1) : v2}
                    </text>
                  </>
                )}

                {/* Opponent code */}
                <text
                  x={cxPos}
                  y={H - 22}
                  textAnchor="middle"
                  style={{ fontSize: 10, fontWeight: isActive ? 800 : 600 }}
                  fill={isActive ? "#0b1f3a" : "#64748b"}
                >
                  {m.oppCode}
                </text>

                {/* W / L / T micro pill */}
                <rect x={cxPos - 9} y={H - 15} width={18} height={12} rx="4" fill={badgeBg} />
                <text x={cxPos} y={H - 9} textAnchor="middle" dominantBaseline="central" style={{ fontSize: 8.5, fontWeight: 800 }} fill={badgeFg}>
                  {m.res}
                </text>
              </g>
            );
          })}

          <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + plotH} y2={PAD.t + plotH} className="stroke-slate-200" strokeWidth="1" />
        </svg>
      </div>

      {/* Selected match compact scorecard bar (works seamlessly on mobile tap & desktop hover) */}
      {active && (
        <button
          type="button"
          onClick={() => onOpenMatch(active.matchId)}
          className="group flex w-full flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-left transition hover:border-[#0b1f3a]/30 hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <span className={cx("flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[11px] font-extrabold", FORM_TONE[active.res])}>
              {active.res}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-[#0b1f3a]">
                vs {active.oppShort}
                <span className="ml-1.5 font-medium text-slate-400">· {shortDate(active.date)}</span>
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11.5px] text-slate-600 tabular-nums">
                <span className="font-bold text-slate-900">
                  {active.myRuns}/{active.myWkts} <span className="font-normal text-slate-500">({active.myOvers})</span>
                </span>
                <span className="text-slate-300">vs</span>
                <span>
                  {active.oppRuns}/{active.oppWkts} <span className="text-slate-400">({active.oppOvers})</span>
                </span>
                <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#0b1f3a] ring-1 ring-inset ring-slate-200">
                  RR {active.myRR.toFixed(2)} vs {active.oppRR.toFixed(2)}
                </span>
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-bold text-[#0f3460] group-hover:text-[#0b1f3a]">
            Scorecard
            <LuChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </button>
      )}
    </div>
  );
}

/* -------------------------- Win Rate Donut Gauge -------------------------- */

function WinRateRing({ wins, losses, ties, pct }) {
  const size = 96;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const total = Math.max(wins + losses + ties, 1);

  const winLen = (wins / total) * circ;
  const lossLen = (losses / total) * circ;
  const tieLen = (ties / total) * circ;

  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eef2f6" strokeWidth={stroke} />
        {wins + losses + ties > 0 && (
          <>
            {winLen > 0 && (
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="#059669"
                strokeWidth={stroke}
                strokeDasharray={`${winLen} ${circ - winLen}`}
                strokeDashoffset={0}
              />
            )}
            {lossLen > 0 && (
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="#e11d48"
                strokeWidth={stroke}
                strokeDasharray={`${lossLen} ${circ - lossLen}`}
                strokeDashoffset={-winLen}
              />
            )}
            {tieLen > 0 && (
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="#94a3b8"
                strokeWidth={stroke}
                strokeDasharray={`${tieLen} ${circ - tieLen}`}
                strokeDashoffset={-(winLen + lossLen)}
              />
            )}
          </>
        )}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-2xl font-extrabold leading-none text-[#0b1f3a] tabular-nums">
          {wins + losses + ties > 0 ? `${pct}%` : "—"}
        </span>
        <span className="mt-0.5 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Win rate</span>
      </div>
    </div>
  );
}

/* ----------------------------- Shared Small UI ---------------------------- */

function ProgressBar({ label, value, max, note }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="truncate font-medium text-slate-600">{label}</span>
        <span className="shrink-0 font-bold text-[#0b1f3a] tabular-nums">{note}</span>
      </div>
      <div
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label}
      >
        <div className="h-full rounded-full bg-gradient-to-r from-[#0b1f3a] to-[#d4af57] transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function SectionHeading({ title, subtitle, actionLabel, onAction }) {
  return (
    <div className="flex items-end justify-between gap-3 px-0.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="h-4 w-[3px] shrink-0 rounded-full bg-[#d4af57]" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="font-display text-lg font-extrabold uppercase leading-none tracking-[0.04em] text-[#0b1f3a] sm:text-xl">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
        </div>
      </div>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-[#0f3460] transition-colors hover:text-[#0b1f3a]"
        >
          {actionLabel}
          <LuArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function MatchFixtureCard({ f }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-[#0b1f3a]/[0.03] px-3.5 py-2 text-[11px]">
        <span className="truncate font-bold text-[#0b1f3a]">
          {f.tournament}
          {f.stageLabel ? ` · ${f.stageLabel}` : ""}
        </span>
        <span className="shrink-0 font-bold text-[#a88128]">
          {shortDate(f.date)}
          {f.time ? ` · ${clock12(f.time)}` : ""}
        </span>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 px-3.5 py-4">
        {f.teams.map((t, i) => [
          i === 1 && (
            <span key="vs" className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              vs
            </span>
          ),
          <div key={t.id} className="flex min-w-0 flex-col items-center gap-1.5 text-center">
            <TeamLogo team={t} size={38} />
            <TeamName name={t.name} compact className="w-full truncate text-[12.5px] font-bold text-slate-900" />
          </div>,
        ])}
      </div>
      {f.venue && (
        <p className="flex items-center gap-1.5 border-t border-slate-100 px-3.5 py-2 text-xs text-slate-500">
          <LuMapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="truncate">{f.venue}</span>
        </p>
      )}
    </div>
  );
}

function MatchResultCard({ m, teamId, onOpen }) {
  const scoreOf = (id) => m.innings.find((i) => Number(i.teamId) === Number(id));
  const outcome = m.winnerTeamId == null ? "T" : Number(m.winnerTeamId) === Number(teamId) ? "W" : "L";

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group block w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white text-left shadow-sm transition hover:border-[#0b1f3a]/30 hover:shadow-md active:bg-slate-50/60"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3.5 py-2 text-[11px]">
        <span className="truncate font-semibold text-slate-600">
          {m.tournament || "Match"}
          {m.stageLabel ? ` · ${m.stageLabel}` : ""}
        </span>
        <span
          className={cx(
            "shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider",
            outcome === "W"
              ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/80"
              : outcome === "L"
                ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/80"
                : "bg-slate-100 text-slate-600"
          )}
        >
          {outcome === "W" ? "Won" : outcome === "L" ? "Lost" : "Tie"}
        </span>
      </div>
      <div className="space-y-2 px-3.5 py-3">
        {m.teams.map((t) => {
          const s = scoreOf(t.id);
          const won = Number(m.winnerTeamId) === Number(t.id);
          return (
            <div key={t.id} className="flex items-center justify-between gap-2.5">
              <span className="flex min-w-0 items-center gap-2">
                <TeamLogo team={t} size={26} />
                <TeamName name={t.name} compact className={cx("truncate text-[13px]", won ? "font-bold text-slate-900" : "font-medium text-slate-500")} />
              </span>
              <span className={cx("shrink-0 text-[13px] tabular-nums", won ? "font-extrabold text-[#0b1f3a]" : "font-semibold text-slate-400")}>
                {s ? `${s.runs}/${s.wickets}` : "—"}
                {s && <span className="ml-1 text-[10.5px] font-normal text-slate-400">({s.overs})</span>}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/40 px-3.5 py-2">
        <p className="truncate text-[11px] font-medium text-slate-500">{shortDate(m.date)}</p>
        <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-bold text-[#0f3460]">
          Card
          <LuChevronRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </button>
  );
}

function QuietEmpty({ icon: Icon, title, body }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-5 py-8 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <p className="mt-3 text-sm font-semibold text-slate-900">{title}</p>
      {body && <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">{body}</p>}
    </div>
  );
}

function TopPerformersList({ title, subtitle, icon: Icon, players, mode, onViewAll }) {
  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0b1f3a] text-[#f0d17a]">
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-[#0b1f3a]">{title}</h3>
            {subtitle && <p className="truncate text-[11px] text-slate-400">{subtitle}</p>}
          </div>
        </div>
        <button
          type="button"
          onClick={onViewAll}
          className="shrink-0 text-[11px] font-bold text-[#0f3460] hover:underline"
        >
          Squad
        </button>
      </div>

      {players.length > 0 ? (
        <ul className="divide-y divide-slate-100">
          {players.slice(0, 3).map((p, idx) => (
            <li key={p.playerId}>
              <Link
                to={`/players/${p.playerId}`}
                className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-slate-50"
              >
                <span
                  className={cx(
                    "flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold tabular-nums",
                    idx === 0 ? "bg-[#d4af57] text-[#071529]" : "bg-slate-100 text-slate-500"
                  )}
                >
                  {idx + 1}
                </span>
                <PlayerPhoto player={{ name: p.name, photo: p.photo }} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-slate-900">{p.name}</p>
                  <p className="truncate text-[11px] text-slate-500 tabular-nums">
                    {mode === "bat"
                      ? `${p.matches} mat${p.strikeRate != null ? ` · SR ${p.strikeRate}` : ""}${p.average != null ? ` · Avg ${p.average}` : ""}`
                      : `${p.overs} ov${p.economy != null ? ` · Econ ${p.economy}` : ""}`}
                  </p>
                </div>
                <div className="shrink-0 text-right tabular-nums">
                  <span className="block text-base font-extrabold leading-none text-[#0b1f3a]">
                    {mode === "bat" ? p.runs : p.wickets}
                  </span>
                  <span className="mt-0.5 block text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                    {mode === "bat" ? "Runs" : "Wkts"}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 text-center">
          <p className="text-xs font-semibold text-slate-600">No figures yet</p>
          <p className="mt-0.5 text-[11px] text-slate-400">Leaders appear after your first match.</p>
        </div>
      )}
    </section>
  );
}

/* -------------------------------- Dashboard ------------------------------- */

const Dashboard = ({ overview, unread = 0, onOpenMatch, goTo, onManage }) => {
  const [chartMode, setChartMode] = useState("score"); // "score" | "rr"
  const [selectedIdx, setSelectedIdx] = useState(null);

  const news = useLoad(() => teamNewsApi.announcements(), []);
  const o = overview;
  const results = useLoad(
    () => (o ? publicApi.matches({ teamId: o.id, pageSize: 10 }) : Promise.resolve(null)),
    [o && o.id]
  );

  const played = useMemo(() => (results.data ? results.data.items : []), [results.data]);
  const analyzed = useMemo(
    () => (o ? played.map((m) => analyzeMatch(o.id, m)).reverse() : []),
    [o, played]
  );

  // Aggregate real team averages & streak from completed matches
  const metrics = useMemo(() => {
    const myPlayed = analyzed.filter((m) => m.hasMyInn);
    const oppPlayed = analyzed.filter((m) => m.hasOppInn);
    const totalMyRuns = myPlayed.reduce((s, m) => s + m.myRuns, 0);
    const totalMyOvers = myPlayed.reduce((s, m) => s + m.myOversDec, 0);
    const totalOppRuns = oppPlayed.reduce((s, m) => s + m.oppRuns, 0);
    const totalOppOvers = oppPlayed.reduce((s, m) => s + m.oppOversDec, 0);

    const wins = o ? o.won : analyzed.filter((m) => m.res === "W").length;
    const totalMatches = o ? o.played : analyzed.length;
    const ties = analyzed.filter((m) => m.res === "T").length;
    const losses = Math.max(0, totalMatches - wins - ties);
    const winPct = totalMatches > 0 ? Math.round((wins / totalMatches) * 100) : 0;

    // Current streak (from latest match backwards)
    let streakType = null;
    let streakLen = 0;
    for (let i = analyzed.length - 1; i >= 0; i -= 1) {
      const r = analyzed[i].res;
      if (streakType == null) {
        streakType = r;
        streakLen = 1;
      } else if (r === streakType) {
        streakLen += 1;
      } else {
        break;
      }
    }

    return {
      wins,
      losses,
      ties,
      totalMatches,
      winPct,
      avgScore: myPlayed.length ? Math.round(totalMyRuns / myPlayed.length) : 0,
      avgConceded: oppPlayed.length ? Math.round(totalOppRuns / oppPlayed.length) : 0,
      batRR: totalMyOvers > 0 ? (totalMyRuns / totalMyOvers).toFixed(2) : "—",
      bowlRR: totalOppOvers > 0 ? (totalOppRuns / totalOppOvers).toFixed(2) : "—",
      streakType,
      streakLen,
      hasMatches: analyzed.length > 0,
    };
  }, [analyzed, o]);

  if (!o) return <Spinner />;

  const todo = attention(o, unread);
  const go = (g) => (g.tournamentId ? onManage(g.tournamentId, g.step) : goTo(g.to));
  const hosted = o.hosted || [];
  const liveNow = o.live || [];
  const mix = squadMix(o.players);
  const activeBarIdx = selectedIdx != null && selectedIdx < analyzed.length ? selectedIdx : Math.max(0, analyzed.length - 1);

  return (
    <div className="space-y-5">
      {/* Royal Navy & Gold Command Header */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d2546] via-[#091b33] to-[#050f1e] text-white shadow-md">
        <div className="relative p-4 sm:p-6">
          <div
            className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-[#d4af57]/10 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
              <div className="shrink-0 rounded-full ring-2 ring-[#d4af57]/55 ring-offset-2 ring-offset-[#091b33]">
                <TeamLogo team={o} size={56} />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[10.5px] font-extrabold uppercase tracking-[0.18em] text-[#d4af57]">
                    Team hub
                  </span>
                  {liveNow.length > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-600/90 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden="true" />
                      Live
                    </span>
                  )}
                </div>
                <h2 className="mt-0.5 truncate font-display text-2xl font-extrabold uppercase leading-tight tracking-wide text-white sm:text-3xl">
                  <TeamName name={o.name} />
                </h2>
                <p className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-300">
                  <span>
                    {o.players.length} player{o.players.length === 1 ? "" : "s"} registered
                  </span>
                  {(o.homeGround || o.village) && (
                    <span className="inline-flex items-center gap-1 truncate text-slate-400">
                      <LuMapPin className="h-3 w-3 shrink-0 text-[#d4af57]/80" aria-hidden="true" />
                      {o.homeGround || o.village}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
              <button
                type="button"
                onClick={() => goTo("apply")}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#d4af57] px-4 text-[13px] font-extrabold text-[#071529] shadow-sm transition hover:bg-[#e1bf6c] active:brightness-95 sm:flex-initial"
              >
                <span className="sm:hidden">Apply</span>
                <span className="hidden sm:inline">Apply to tournament</span>
                <LuArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => goTo("squad")}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-4 text-[13px] font-bold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/15 sm:flex-initial"
              >
                Squad
              </button>
              <Link
                to={`/teams/${o.id}`}
                title="View public team page"
                aria-label="View public team page"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-200 ring-1 ring-inset ring-white/15 transition hover:bg-white/15 hover:text-white"
              >
                <LuExternalLink className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom KPI strip */}
        <div className="grid grid-cols-4 divide-x divide-white/10 border-t border-white/10 bg-black/20 sm:grid-cols-5">
          <StatCell label="Rank" value={o.rank ? `#${o.rank}` : "—"} accent={o.rank === 1} onClick={() => goTo("rankings")} />
          <StatCell label="Points" value={o.points} onClick={() => goTo("rankings")} />
          <StatCell label="Win rate" value={metrics.totalMatches ? `${metrics.winPct}%` : "—"} sub={metrics.totalMatches ? `${metrics.wins}W / ${metrics.totalMatches}P` : null} onClick={() => goTo("results")} />
          <StatCell label="Titles" value={o.titles} accent={o.titles > 0} onClick={() => goTo("achievements")} />
          <div className="hidden sm:block">
            <StatCell
              label="Squad"
              value={o.players.length}
              sub={o.players.length < SQUAD_MIN ? `Need ${SQUAD_MIN - o.players.length}` : "Ready"}
              onClick={() => goTo("players")}
            />
          </div>
        </div>
        <div className="h-[2px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/50 to-transparent" aria-hidden="true" />
      </section>

      {/* Active ban alert */}
      {o.ban && (
        <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <p className="font-bold">Your team is banned</p>
          <p className="mt-0.5 text-xs text-rose-800">
            {o.ban.endsOn ? `Until ${shortDate(o.ban.endsOn)}.` : "Until the association lifts it."} You cannot register for tournaments or play matches. Reason: {o.ban.reason}
          </p>
        </div>
      )}

      {/* Live match banner when your team is playing right now */}
      {liveNow.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-gradient-to-r from-red-50 via-white to-red-50/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
              <LuRadio className="h-4 w-4 animate-pulse" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-red-700">Live match in progress</p>
              <p className="truncate text-sm font-bold text-slate-900">
                {liveNow[0].tournament || "Match"} · {liveNow[0].teams?.map((t) => shortTeamName(t.name)).join(" vs ")}
              </p>
            </div>
          </div>
          <Link
            to={`/matches/${liveNow[0].matchId}`}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-bold text-white transition hover:bg-red-700"
          >
            Watch scorecard
            <LuExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* Row 1: Meaningful Performance Charts (Match vs Opponent + Season Pulse) */}
      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-12">
        <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-7">
          <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h2 className="font-display text-lg font-extrabold uppercase leading-none tracking-[0.04em] text-[#0b1f3a]">
                Match performance
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                {chartMode === "rr" ? "Your run rate vs opponent per match" : "Your score vs opponent score in recent matches"}
              </p>
            </div>

            <div className="inline-flex shrink-0 self-start rounded-xl bg-slate-100 p-1 sm:self-auto" role="tablist" aria-label="Chart metric">
              {[
                { id: "score", label: "Score vs Opp" },
                { id: "rr", label: "Run rate" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={chartMode === tab.id}
                  onClick={() => setChartMode(tab.id)}
                  className={cx(
                    "rounded-lg px-2.5 py-1 text-[11px] font-bold transition",
                    chartMode === tab.id ? "bg-[#0b1f3a] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <MatchComparisonChart
            matches={analyzed}
            mode={chartMode}
            selectedIdx={activeBarIdx}
            onSelect={setSelectedIdx}
            onOpenMatch={onOpenMatch}
          />
        </section>

        {/* Season Pulse: Win-rate donut + batting/bowling averages + form streak */}
        <section className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-5">
          <div>
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-extrabold uppercase leading-none tracking-[0.04em] text-[#0b1f3a]">
                  Season pulse
                </h2>
                <p className="mt-1 text-xs text-slate-500">Key averages from played matches</p>
              </div>
              {metrics.streakLen >= 2 && (
                <span
                  className={cx(
                    "inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-extrabold uppercase tracking-wider",
                    metrics.streakType === "W"
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                      : metrics.streakType === "L"
                        ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200"
                        : "bg-slate-100 text-slate-600"
                  )}
                >
                  <LuFlame className="h-3 w-3" aria-hidden="true" />
                  {metrics.streakType}
                  {metrics.streakLen} streak
                </span>
              )}
            </div>

            <div className="mt-4 flex items-center gap-4 sm:gap-5">
              <WinRateRing wins={metrics.wins} losses={metrics.losses} ties={metrics.ties} pct={metrics.winPct} />
              <div className="grid min-w-0 flex-1 grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-emerald-50/80 px-2 py-2.5 ring-1 ring-inset ring-emerald-100">
                  <span className="block font-display text-xl font-extrabold leading-none text-emerald-700 tabular-nums">
                    {metrics.wins}
                  </span>
                  <span className="mt-1 block text-[10px] font-bold uppercase tracking-wider text-emerald-700/75">Won</span>
                </div>
                <div className="rounded-xl bg-rose-50/80 px-2 py-2.5 ring-1 ring-inset ring-rose-100">
                  <span className="block font-display text-xl font-extrabold leading-none text-rose-700 tabular-nums">
                    {metrics.losses}
                  </span>
                  <span className="mt-1 block text-[10px] font-bold uppercase tracking-wider text-rose-700/75">Lost</span>
                </div>
                <div className="rounded-xl bg-slate-100/80 px-2 py-2.5 ring-1 ring-inset ring-slate-200/70">
                  <span className="block font-display text-xl font-extrabold leading-none text-slate-700 tabular-nums">
                    {metrics.ties}
                  </span>
                  <span className="mt-1 block text-[10px] font-bold uppercase tracking-wider text-slate-500">Tied</span>
                </div>
              </div>
            </div>

            {/* 4 actionable team averages */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Avg score</p>
                <p className="mt-0.5 font-display text-xl font-extrabold leading-none text-[#0b1f3a] tabular-nums">
                  {metrics.hasMatches ? metrics.avgScore : "—"}
                  <span className="ml-1 font-sans text-[11px] font-medium text-slate-400">runs</span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Avg conceded</p>
                <p className="mt-0.5 font-display text-xl font-extrabold leading-none text-slate-700 tabular-nums">
                  {metrics.hasMatches ? metrics.avgConceded : "—"}
                  <span className="ml-1 font-sans text-[11px] font-medium text-slate-400">runs</span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Batting RR</p>
                <p className="mt-0.5 font-display text-xl font-extrabold leading-none text-emerald-700 tabular-nums">
                  {metrics.batRR}
                  <span className="ml-1 font-sans text-[11px] font-medium text-slate-400">rpo</span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Economy vs</p>
                <p className="mt-0.5 font-display text-xl font-extrabold leading-none text-[#0b1f3a] tabular-nums">
                  {metrics.bowlRR}
                  <span className="ml-1 font-sans text-[11px] font-medium text-slate-400">rpo</span>
                </p>
              </div>
            </div>
          </div>

          {/* Clickable recent form pills */}
          {analyzed.length > 0 && (
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Last {analyzed.length}</span>
              <div className="flex flex-wrap justify-end gap-1.5" aria-label="Recent results, oldest first">
                {analyzed.map((m, idx) => (
                  <button
                    key={m.matchId}
                    type="button"
                    onClick={() => setSelectedIdx(idx)}
                    title={`${m.res === "W" ? "Won" : m.res === "L" ? "Lost" : "Tied"} vs ${m.oppName} (${m.myRuns}/${m.myWkts})`}
                    className={cx(
                      "flex h-6 w-6 items-center justify-center rounded-md text-[10.5px] font-extrabold transition",
                      FORM_TONE[m.res],
                      activeBarIdx === idx ? "ring-2 ring-[#0b1f3a] ring-offset-1" : "opacity-80 hover:opacity-100"
                    )}
                  >
                    {m.res}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Row 2: Top Batters + Top Bowlers + Needs Attention / Squad Balance */}
      <div className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        <TopPerformersList
          title="Top batters"
          subtitle="Leading run scorers in your team"
          icon={LuTrophy}
          players={o.topBatters || []}
          mode="bat"
          onViewAll={() => goTo("players")}
        />

        <TopPerformersList
          title="Top bowlers"
          subtitle="Leading wicket takers in your team"
          icon={LuAward}
          players={o.topBowlers || []}
          mode="bowl"
          onViewAll={() => goTo("players")}
        />

        {/* Action checklist + Squad Mix */}
        <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70">
                <LuSparkles className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-[#0b1f3a]">Needs attention</h3>
                <p className="truncate text-[11px] text-slate-400">Tasks & squad readiness</p>
              </div>
            </div>
            {todo.length > 0 && (
              <span className="rounded-full bg-[#0b1f3a] px-2 py-0.5 text-[10.5px] font-bold text-[#f0d17a] tabular-nums">
                {todo.length}
              </span>
            )}
          </div>

          {todo.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {todo.slice(0, 4).map((a) => {
                const Icon = a.icon;
                return (
                  <li key={a.text}>
                    <button
                      type="button"
                      onClick={() => go(a.go)}
                      className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-slate-50"
                    >
                      <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", TONE_ICON[a.tone])}>
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-slate-900">{a.text}</p>
                        {a.hint && <p className="truncate text-[11px] text-slate-400">{a.hint}</p>}
                      </div>
                      <LuChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="flex items-center gap-3 px-4 py-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <LuCheck className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] font-bold text-slate-900">All clear</p>
                <p className="text-[11px] text-slate-500">Your team is ready for match day.</p>
              </div>
            </div>
          )}

          {/* Squad composition mini-bar */}
          {o.players.length > 0 && (
            <div className="mt-auto border-t border-slate-100 bg-slate-50/50 px-4 py-3">
              <div className="mb-1.5 flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-slate-500">
                  <LuShield className="h-3 w-3 text-[#d4af57]" aria-hidden="true" />
                  Squad balance
                </span>
                <span className="font-bold text-[#0b1f3a] tabular-nums">{o.players.length} total</span>
              </div>
              <div className="flex h-2 w-full overflow-hidden rounded-full bg-slate-200">
                {mix.map((m) =>
                  m.count > 0 ? (
                    <span
                      key={m.key}
                      className={cx("h-full transition-all", m.color)}
                      style={{ width: `${(m.count / o.players.length) * 100}%` }}
                      title={`${m.label}: ${m.count}`}
                    />
                  ) : null
                )}
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] font-semibold text-slate-600">
                {mix.map((m) => (
                  <span key={m.key} className="inline-flex items-center gap-1">
                    <span className={cx("h-2 w-2 rounded-full", m.color)} aria-hidden="true" />
                    {m.label} <span className="text-slate-900 tabular-nums">{m.count}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Tournaments you host */}
      {hosted.length > 0 && (
        <section aria-label="Tournaments you host" className="space-y-3">
          <SectionHeading title="Tournaments you host" actionLabel="Open Organize" onAction={() => goTo("organize")} />
          <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
            {hosted.slice(0, 4).map((t) => {
              const [label, tone] = STATUS[t.status] || [t.status, "slate"];
              const over = t.status === "completed" || t.status === "cancelled";
              return (
                <div
                  key={t.id}
                  className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-extrabold text-[#0b1f3a]">{t.name || "Tournament"}</p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
                        <span>
                          {shortDate(t.startDate)} – {shortDate(t.endDate)}
                        </span>
                        {t.venue && (
                          <span className="inline-flex items-center gap-1">
                            <LuMapPin className="h-3 w-3 text-slate-400" aria-hidden="true" /> {t.venue}
                          </span>
                        )}
                      </p>
                    </div>
                    <Badge tone={t.live > 0 ? "red" : tone} className="shrink-0">
                      {t.live > 0 ? "Live" : label}
                    </Badge>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3.5">
                    <ProgressBar label="Teams" value={t.teams} max={t.slots || t.teams || 1} note={t.slots ? `${t.teams}/${t.slots}` : `${t.teams}`} />
                    <ProgressBar
                      label="Matches"
                      value={t.matchesPlayed}
                      max={t.matches}
                      note={t.matches ? `${t.matchesPlayed}/${t.matches}` : "TBD"}
                    />
                  </div>
                  {!over && (
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onManage(t.id)}
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0b1f3a] px-4 text-xs font-bold text-white transition hover:bg-[#13325b] sm:flex-initial"
                      >
                        <LuSettings2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Manage
                      </button>
                      <button
                        type="button"
                        onClick={() => onManage(t.id, 2)}
                        title="A team pulled out? Put another team in its place"
                        className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50 sm:flex-initial"
                      >
                        <LuRepeat className="h-3.5 w-3.5" aria-hidden="true" />
                        Replace team
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Upcoming matches & Announcements */}
      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-12">
        <section aria-label="Upcoming matches" className="min-w-0 space-y-3 lg:col-span-7">
          <SectionHeading title="Your next matches" actionLabel="Season schedule" onAction={() => goTo("schedule")} />
          {o.upcoming.length ? (
            <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2">
              {o.upcoming.map((f) => (
                <MatchFixtureCard key={f.fixtureId} f={f} />
              ))}
            </div>
          ) : (
            <QuietEmpty
              icon={LuCalendarClock}
              title="No matches scheduled"
              body="When a host schedules a match for your team, it will appear here."
            />
          )}
        </section>

        <section aria-label="Announcements" className="min-w-0 space-y-3 lg:col-span-5">
          <SectionHeading title="From the association" />
          {news.data && news.data.length > 0 ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <ul className="divide-y divide-slate-100">
                {news.data.map((a) => (
                  <li key={a.id} className="flex items-start gap-3 p-4">
                    <span
                      className={cx(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        a.pinned ? "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70" : "bg-slate-100 text-slate-500"
                      )}
                    >
                      {a.pinned ? <LuPin className="h-4 w-4" aria-hidden="true" /> : <LuMegaphone className="h-4 w-4" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#0b1f3a]">{a.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{shortDate(a.createdAt)}</p>
                      <p className="mt-1.5 whitespace-pre-line text-[12.5px] leading-relaxed text-slate-600">{a.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <QuietEmpty icon={LuMegaphone} title="Nothing new" body="Announcements from the association show up here." />
          )}
        </section>
      </div>

      {/* Latest results */}
      {played.length > 0 && (
        <section aria-label="Latest results" className="min-w-0 space-y-3">
          <SectionHeading title="Your latest results" actionLabel="All results" onAction={() => goTo("results")} />
          <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {played.slice(0, 4).map((m) => (
              <MatchResultCard key={m.matchId} m={m} teamId={o.id} onOpen={() => onOpenMatch(m.matchId)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

export default Dashboard;
