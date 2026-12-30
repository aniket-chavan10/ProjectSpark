import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  LuActivity,
  LuArrowRight,
  LuAward,
  LuBan,
  LuCalendarClock,
  LuCalendarDays,
  LuCheck,
  LuChevronRight,
  LuCircleAlert,
  LuExternalLink,
  LuInbox,
  LuMapPin,
  LuRadio,
  LuRepeat,
  LuTrophy,
  LuUserPlus,
  LuUsers,
  LuUsersRound,
} from "react-icons/lu";
import { associationApi, publicApi, shortDate } from "../../api/sparkApi";
import { Alert, Badge, Spinner, TeamLogo, cx } from "../ui/kit";
import { shortTeamName } from "../Scoring/scoreUtils";
import { PlayerPhoto, TeamName, useLoad } from "../Public/ui";

const STAGE_META = {
  live: { label: "Live", color: "#dc2626", dot: "bg-red-600" },
  in_progress: { label: "In progress", color: "#dc2626", dot: "bg-red-600" },
  allocated: { label: "Scheduled", color: "#0b1f3a", dot: "bg-[#0b1f3a]" },
  setup_done: { label: "Ready", color: "#0284c7", dot: "bg-sky-600" },
  open: { label: "Taking entries", color: "#d4af57", dot: "bg-[#d4af57]" },
  pending: { label: "Being set up", color: "#94a3b8", dot: "bg-slate-400" },
  completed: { label: "Finished", color: "#059669", dot: "bg-emerald-600" },
  cancelled: { label: "Cancelled", color: "#cbd5e1", dot: "bg-slate-300" },
  rejected: { label: "Rejected", color: "#f43f5e", dot: "bg-rose-500" },
};

const ALERT_STYLE = {
  red: { row: "border-rose-200 bg-rose-50/70 text-rose-900 hover:bg-rose-50", icon: "bg-rose-100 text-rose-700" },
  amber: { row: "border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-50", icon: "bg-amber-100 text-amber-700" },
  green: { row: "border-emerald-200 bg-emerald-50/70 text-emerald-900 hover:bg-emerald-50", icon: "bg-emerald-100 text-emerald-700" },
  slate: { row: "border-slate-200 bg-slate-50/70 text-slate-800 hover:bg-slate-100/80", icon: "bg-slate-200/80 text-slate-600" },
};

const KIND = {
  request: { icon: LuInbox, tone: "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70" },
  tournament: { icon: LuCalendarDays, tone: "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200/70" },
  ban: { icon: LuBan, tone: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200/70" },
  result: { icon: LuTrophy, tone: "bg-[#0b1f3a]/10 text-[#0b1f3a] ring-1 ring-inset ring-[#0b1f3a]/15" },
  replacement: { icon: LuRepeat, tone: "bg-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200/70" },
};

const clock12 = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
  if (!m) return t || "";
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "am" : "pm"}`;
};

const ago = (iso) => {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${Math.max(mins, 1)}m ago`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h ago`;
  if (mins < 60 * 24 * 7) return `${Math.round(mins / (60 * 24))}d ago`;
  return shortDate(iso);
};

const niceMax = (v, min = 4) => {
  if (v <= min) return min;
  const p = 10 ** Math.floor(Math.log10(v));
  return ([1, 2, 4, 5, 10].find((k) => k * p >= v) || 10) * p;
};

/* ----------------------------- Small Helpers ------------------------------ */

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
      {sub && <span className="mt-0.5 truncate text-[10px] font-medium text-slate-400">{sub}</span>}
    </Tag>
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

function ProgressBar({ label, value, max, note }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="truncate font-semibold text-[#0b1f3a]">{label}</span>
        <span className="shrink-0 font-bold text-slate-500 tabular-nums">{note}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}>
        <div className="h-full rounded-full bg-gradient-to-r from-[#0b1f3a] to-[#d4af57] transition-all" style={{ width: `${pct}%` }} />
      </div>
    </div>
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

/* ----------------------- Interactive Growth Trend Chart ------------------- */

function TrendChart({ data = [], unit, accentColor = "#0b1f3a" }) {
  const boxRef = useRef(null);
  const [W, setW] = useState(560);
  const [activeIdx, setActiveIdx] = useState(null);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return undefined;
    const measure = () => el.clientWidth && setW(Math.max(260, Math.round(el.clientWidth)));
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const total = data.reduce((s, d) => s + (Number(d.value) || 0), 0);
  const peak = data.reduce((best, d) => (Number(d.value) > Number(best.value) ? d : best), data[0] || { label: "—", value: 0 });
  const lastIdx = Math.max(0, data.length - 1);
  const curIdx = activeIdx != null && activeIdx < data.length ? activeIdx : lastIdx;
  const current = data[curIdx] || { label: "—", value: 0 };
  const prev = data.length >= 2 ? data[data.length - 2].value : 0;
  const latest = data.length >= 1 ? data[data.length - 1].value : 0;
  const delta = latest - prev;

  const H = 190;
  const PAD = { l: 32, r: 10, t: 22, b: 28 };
  const plotW = W - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const max = niceMax(Math.max(0, ...data.map((d) => Number(d.value) || 0)), 4);
  const ticks = [0, max / 2, max];
  const band = plotW / Math.max(data.length, 1);
  const barW = Math.min(34, Math.max(14, band * 0.52));
  const yOf = (v) => PAD.t + plotH - (v / max) * plotH;

  return (
    <div className="space-y-3">
      {/* Quick summary pills */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">6-mo total</p>
          <p className="mt-0.5 font-display text-xl font-extrabold leading-none text-[#0b1f3a] tabular-nums">{total}</p>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Peak month</p>
          <p className="mt-0.5 truncate text-xs font-extrabold leading-snug text-[#0b1f3a]">
            {peak.value > 0 ? (
              <>
                <span className="font-display text-xl leading-none tabular-nums">{peak.value}</span>
                <span className="ml-1 font-sans text-[10.5px] font-medium text-slate-500">{peak.label}</span>
              </>
            ) : (
              <span className="font-display text-xl text-slate-400">—</span>
            )}
          </p>
        </div>
        <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">vs prev mo</p>
          <p
            className={cx(
              "mt-0.5 font-display text-xl font-extrabold leading-none tabular-nums",
              delta > 0 ? "text-emerald-700" : delta < 0 ? "text-rose-600" : "text-slate-600"
            )}
          >
            {delta > 0 ? `+${delta}` : delta === 0 ? "0" : delta}
          </p>
        </div>
      </div>

      {/* SVG bars */}
      <div ref={boxRef} className="relative w-full min-w-0">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full select-none" role="img" aria-label={`${unit} over last 6 months`}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.l} x2={W - PAD.r} y1={yOf(t)} y2={yOf(t)} className="stroke-slate-100" strokeWidth="1" />
              <text x={PAD.l - 7} y={yOf(t)} textAnchor="end" dominantBaseline="middle" className="fill-slate-400 font-medium" style={{ fontSize: 10.5 }}>
                {Math.round(t)}
              </text>
            </g>
          ))}

          {data.map((d, i) => {
            const val = Number(d.value) || 0;
            const x = PAD.l + band * i + (band - barW) / 2;
            const h = val > 0 ? Math.max(4, (val / max) * plotH) : 0;
            const r = Math.min(5, h);
            const isActive = i === curIdx;
            const fill = isActive ? "#d4af57" : accentColor;

            return (
              <g
                key={`${d.label}-${i}`}
                onMouseEnter={() => setActiveIdx(i)}
                onClick={() => setActiveIdx(i)}
                onFocus={() => setActiveIdx(i)}
                tabIndex={0}
                role="button"
                aria-label={`${d.label}: ${val} ${unit}`}
                className="cursor-pointer outline-none"
              >
                <rect x={PAD.l + band * i} y={PAD.t - 6} width={band} height={plotH + PAD.b + 6} fill="transparent" />
                {val > 0 && (
                  <path
                    d={`M${x},${PAD.t + plotH} V${PAD.t + plotH - h + r} Q${x},${PAD.t + plotH - h} ${x + r},${PAD.t + plotH - h} H${x + barW - r} Q${x + barW},${PAD.t + plotH - h} ${x + barW},${PAD.t + plotH - h + r} V${PAD.t + plotH} Z`}
                    fill={fill}
                    opacity={isActive ? 1 : 0.85}
                  />
                )}
                {(val > 0 || isActive) && (
                  <text
                    x={x + barW / 2}
                    y={PAD.t + plotH - h - 6}
                    textAnchor="middle"
                    fill={isActive ? "#0b1f3a" : "#64748b"}
                    style={{ fontSize: 10.5, fontWeight: isActive ? 800 : 600 }}
                  >
                    {val}
                  </text>
                )}
                <text
                  x={x + barW / 2}
                  y={H - 9}
                  textAnchor="middle"
                  fill={isActive ? "#0b1f3a" : "#64748b"}
                  style={{ fontSize: 10.5, fontWeight: isActive ? 800 : 500 }}
                >
                  {d.label}
                </text>
              </g>
            );
          })}

          <line x1={PAD.l} x2={W - PAD.r} y1={PAD.t + plotH} y2={PAD.t + plotH} className="stroke-slate-200" strokeWidth="1" />
        </svg>

        {total === 0 && (
          <p className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 px-4 text-center text-xs font-medium text-slate-400">
            No {unit} recorded in the last 6 months yet
          </p>
        )}
      </div>

      {/* Tap/hover readout */}
      <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2 text-xs">
        <span className="font-semibold text-slate-500">
          Selected month: <strong className="text-[#0b1f3a]">{current.label}</strong>
        </span>
        <span className="font-extrabold text-[#0b1f3a] tabular-nums">
          {current.value} {unit}
        </span>
      </div>
    </div>
  );
}

/* -------------------------- Tournament Stages Donut ----------------------- */

function StageDonut({ items = [], total = 0 }) {
  const size = 128;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const denom = Math.max(total, 1);

  const segments = useMemo(() => {
    let offset = 0;
    return items
      .filter((s) => s.count > 0)
      .sort((a, b) => b.count - a.count)
      .map((s) => {
        const meta = STAGE_META[s.status] || { label: s.status, color: "#94a3b8", dot: "bg-slate-400" };
        const len = (s.count / denom) * circ;
        const seg = { ...s, ...meta, len, offset };
        offset += len;
        return seg;
      });
  }, [items, denom, circ]);

  if (!segments.length) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center py-8 text-center">
        <p className="text-sm font-semibold text-slate-700">No tournaments yet</p>
        <p className="mt-1 text-xs text-slate-400">Plan your first event from the scheduler.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center">
      <div className="relative h-32 w-32 shrink-0">
        <svg viewBox={`0 0 ${size} ${size}`} className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eef2f6" strokeWidth={stroke} />
          {segments.map((seg) => (
            <circle
              key={seg.status}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={stroke}
              strokeDasharray={`${seg.len} ${circ - seg.len}`}
              strokeDashoffset={-seg.offset}
            />
          ))}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-3xl font-extrabold leading-none text-[#0b1f3a] tabular-nums">{total}</span>
          <span className="mt-0.5 text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Total</span>
        </div>
      </div>

      <ul className="w-full min-w-0 flex-1 space-y-2">
        {segments.map((seg) => (
          <li key={seg.status} className="flex items-center justify-between gap-2 text-xs">
            <span className="flex min-w-0 items-center gap-2">
              <span className={cx("h-2.5 w-2.5 shrink-0 rounded-full", seg.dot)} aria-hidden="true" />
              <span className="truncate font-semibold text-slate-700">{seg.label}</span>
            </span>
            <span className="flex shrink-0 items-baseline gap-1.5 tabular-nums">
              <strong className="font-extrabold text-[#0b1f3a]">{seg.count}</strong>
              <span className="text-[10.5px] font-medium text-slate-400">{Math.round((seg.count / denom) * 100)}%</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* -------------------------- Association Leader Card ----------------------- */

function LeaderCard({ title, icon: Icon, players = [], mode, onViewAll }) {
  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0b1f3a] text-[#f0d17a]">
            <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h3 className="truncate text-sm font-bold text-[#0b1f3a]">{title}</h3>
        </div>
        <button type="button" onClick={onViewAll} className="shrink-0 text-[11px] font-bold text-[#0f3460] hover:underline">
          All players
        </button>
      </div>

      {players.length > 0 ? (
        <ul className="divide-y divide-slate-100">
          {players.slice(0, 5).map((p, idx) => (
            <li key={p.playerId}>
              <Link to={`/players/${p.playerId}`} className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-slate-50">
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
                  <p className="truncate text-[11px] text-slate-500">
                    {p.teamName ? shortTeamName(p.teamName) : "—"}
                    {mode === "bat" && p.strikeRate != null ? ` · SR ${p.strikeRate}` : ""}
                    {mode === "bowl" && p.economy != null ? ` · Econ ${p.economy}` : ""}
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
          <p className="mt-0.5 text-[11px] text-slate-400">Leaders appear after the first match.</p>
        </div>
      )}
    </section>
  );
}

/* ----------------------------- Compact Match Cards ------------------------ */

function CompactFixture({ f }) {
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
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2.5 px-3.5 py-3.5">
        {f.teams.map((t, i) => [
          i === 1 && (
            <span key="vs" className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              vs
            </span>
          ),
          <div key={t.id} className="flex min-w-0 flex-col items-center gap-1 text-center">
            <TeamLogo team={t} size={34} />
            <TeamName name={t.name} compact className="w-full truncate text-[12px] font-bold text-slate-900" />
          </div>,
        ])}
      </div>
      {f.venue && (
        <p className="flex items-center gap-1.5 border-t border-slate-100 px-3.5 py-1.5 text-[11px] text-slate-500">
          <LuMapPin className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
          <span className="truncate">{f.venue}</span>
        </p>
      )}
    </div>
  );
}

function CompactResult({ m }) {
  const scoreOf = (id) => (m.innings || []).find((i) => Number(i.teamId) === Number(id));
  return (
    <Link
      to={`/matches/${m.matchId}`}
      className="group block min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-[#0b1f3a]/30 hover:shadow-md"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/80 px-3.5 py-2 text-[11px]">
        <span className="truncate font-semibold text-slate-600">
          {m.tournament || "Match"}
          {m.stageLabel ? ` · ${m.stageLabel}` : ""}
        </span>
        <span className="shrink-0 font-medium text-slate-400">{shortDate(m.date)}</span>
      </div>
      <div className="space-y-1.5 px-3.5 py-3">
        {(m.teams || []).map((t) => {
          const s = scoreOf(t.id);
          const won = Number(m.winnerTeamId) === Number(t.id);
          return (
            <div key={t.id} className="flex items-center justify-between gap-2.5">
              <span className="flex min-w-0 items-center gap-2">
                <TeamLogo team={t} size={24} />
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
      <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-slate-50/40 px-3.5 py-1.5">
        <p className="truncate text-[11px] font-medium text-slate-600">{m.result || "Completed"}</p>
        <LuChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-[#0b1f3a]" aria-hidden="true" />
      </div>
    </Link>
  );
}

/* -------------------------------- Overview -------------------------------- */

export default function Overview({ goTo }) {
  const [trendTab, setTrendTab] = useState("matches"); // "matches" | "teams" | "tournaments"
  const { data, error, loading } = useLoad(() => publicApi.overview(), []);
  const { data: dash, error: dashError } = useLoad(() => associationApi.dashboard(), []);

  if (loading) return <Spinner />;
  if (error) return <Alert tone="error">{error}</Alert>;

  const c = dash ? dash.counts : null;
  const counts = data.counts;
  const liveMatches = data.live || [];
  const totalBanned = c ? c.bannedPlayers + c.bannedTeams : 0;

  const trendConfig = {
    matches: { label: "Matches", unit: "matches", data: dash?.trends?.matches || [], color: "#0b1f3a" },
    teams: { label: "New teams", unit: "teams", data: dash?.trends?.teams || [], color: "#0f766e" },
    tournaments: { label: "Tournaments", unit: "tournaments", data: dash?.trends?.tournaments || [], color: "#334155" },
  };
  const activeTrend = trendConfig[trendTab] || trendConfig.matches;

  return (
    <div className="space-y-5">
      {/* Royal Navy & Gold Association Command Header */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d2546] via-[#091b33] to-[#050f1e] text-white shadow-md">
        <div className="relative p-4 sm:p-6">
          <div
            className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full bg-[#d4af57]/10 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#d4af57]">
                  Association Control Room
                </span>
                {liveMatches.length > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-600/90 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white" aria-hidden="true" />
                    {liveMatches.length} live
                  </span>
                )}
              </div>
              <h2 className="mt-1 font-display text-2xl font-extrabold uppercase leading-tight tracking-wide text-white sm:text-3xl">
                Spark Cricket Association
              </h2>
              <p className="mt-1 max-w-xl text-xs text-slate-300 sm:text-[13px]">
                Monitor registrations, live tournaments, rankings, and recent activity across every club.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
              <button
                type="button"
                onClick={() => goTo("tournamentManager")}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#d4af57] px-4 text-[13px] font-extrabold text-[#071529] shadow-sm transition hover:bg-[#e1bf6c] sm:flex-initial"
              >
                <LuCalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />
                Plan tournament
              </button>
              <button
                type="button"
                onClick={() => goTo("bulkEntry")}
                className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-4 text-[13px] font-bold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/15 sm:flex-initial"
              >
                <LuUserPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
                Bulk entry
              </button>
              <button
                type="button"
                onClick={() => goTo("schedules")}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3.5 text-[13px] font-bold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
              >
                Schedule
              </button>
              <Link
                to="/"
                title="View public site"
                aria-label="View public site"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-slate-200 ring-1 ring-inset ring-white/15 transition hover:bg-white/15 hover:text-white"
              >
                <LuExternalLink className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {/* Unified KPI strip */}
        <div className="grid grid-cols-3 divide-x divide-white/10 border-t border-white/10 bg-black/20 sm:grid-cols-5">
          <StatCell label="Teams" value={counts.teams} onClick={() => goTo("all-teams")} />
          <StatCell label="Players" value={counts.players} onClick={() => goTo("managePlayers")} />
          <StatCell
            label="Tournaments"
            value={c ? c.tournaments : counts.tournaments}
            sub={c ? `${c.tournamentsDone} done` : null}
            onClick={() => goTo("hosts")}
          />
          <div className="hidden sm:block">
            <StatCell label="Matches" value={counts.matches} sub={c && c.hosts ? `${c.hosts} hosts` : null} onClick={() => goTo("results")} />
          </div>
          <div className="hidden sm:block">
            <StatCell
              label="Requests"
              value={c ? c.requests : "—"}
              accent={Boolean(c && c.requests > 0)}
              sub={totalBanned > 0 ? `${totalBanned} banned` : "Clear"}
              onClick={() => goTo(c && c.requests > 0 ? "teamRequests" : "bans")}
            />
          </div>
        </div>
        <div className="h-[2px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/50 to-transparent" aria-hidden="true" />
      </section>

      {dashError && <Alert tone="warn">Dashboard analytics could not be loaded ({dashError}). Showing public overview data.</Alert>}

      {/* Live match alert bar */}
      {liveMatches.length > 0 && (
        <div className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-gradient-to-r from-red-50 via-white to-red-50/40 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
              <LuRadio className="h-4 w-4 animate-pulse" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-red-700">
                {liveMatches.length} live match{liveMatches.length === 1 ? "" : "es"} right now
              </p>
              <p className="truncate text-sm font-bold text-slate-900">
                {liveMatches[0].tournament || "Match"} · {(liveMatches[0].teams || []).map((t) => shortTeamName(t.name)).join(" vs ")}
              </p>
            </div>
          </div>
          <Link
            to={`/matches/${liveMatches[0].matchId}`}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-red-600 px-3.5 text-xs font-bold text-white transition hover:bg-red-700"
          >
            Watch live
            <LuExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* Row 1: Unified Growth Trend Chart + Tournament Stages Donut */}
      {dash && (
        <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-12">
          <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-7">
            <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="font-display text-lg font-extrabold uppercase leading-none tracking-[0.04em] text-[#0b1f3a]">
                  Association growth
                </h2>
                <p className="mt-1 text-xs text-slate-500">Last 6 months across all clubs</p>
              </div>
              <div className="inline-flex shrink-0 self-start rounded-xl bg-slate-100 p-1 sm:self-auto" role="tablist" aria-label="Trend metric">
                {Object.entries(trendConfig).map(([key, cfg]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={trendTab === key}
                    onClick={() => setTrendTab(key)}
                    className={cx(
                      "rounded-lg px-2.5 py-1 text-[11px] font-bold transition",
                      trendTab === key ? "bg-[#0b1f3a] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    {cfg.label}
                  </button>
                ))}
              </div>
            </div>

            <TrendChart data={activeTrend.data} unit={activeTrend.unit} accentColor={activeTrend.color} />
          </section>

          <section className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5 lg:col-span-5">
            <div>
              <div className="mb-4 flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-extrabold uppercase leading-none tracking-[0.04em] text-[#0b1f3a]">
                    Tournament stages
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">Current status of every event</p>
                </div>
                <button type="button" onClick={() => goTo("hosts")} className="shrink-0 text-[11px] font-bold text-[#0f3460] hover:underline">
                  All hosts
                </button>
              </div>
              <StageDonut items={dash.tournamentsByStatus} total={c.tournaments} />
            </div>

            {/* Compact discipline & requests footer */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => goTo("teamRequests")}
                className="flex items-center justify-between rounded-xl bg-amber-50/70 px-3 py-2 text-left ring-1 ring-inset ring-amber-200/70 transition hover:bg-amber-50"
              >
                <span className="text-[11px] font-bold text-amber-800">Pending</span>
                <span className="font-display text-lg font-extrabold leading-none text-amber-900 tabular-nums">{c.requests}</span>
              </button>
              <button
                type="button"
                onClick={() => goTo("bans")}
                className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-left ring-1 ring-inset ring-slate-200/80 transition hover:bg-slate-100"
              >
                <span className="text-[11px] font-bold text-slate-600">Active bans</span>
                <span className={cx("font-display text-lg font-extrabold leading-none tabular-nums", totalBanned > 0 ? "text-rose-600" : "text-slate-700")}>
                  {totalBanned}
                </span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Row 2: Needs Attention + Running Tournaments (30 days) + Latest Activity */}
      {dash && (
        <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            {/* Needs attention */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200/70">
                    <LuCircleAlert className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-bold text-[#0b1f3a]">Needs attention</h3>
                </div>
                {dash.alerts.length > 0 && (
                  <span className="rounded-full bg-[#0b1f3a] px-2 py-0.5 text-[10.5px] font-bold text-[#f0d17a] tabular-nums">
                    {dash.alerts.length}
                  </span>
                )}
              </div>
              {dash.alerts.length ? (
                <ul className="space-y-2 p-4">
                  {dash.alerts.map((a) => {
                    const st = ALERT_STYLE[a.tone] || ALERT_STYLE.slate;
                    return (
                      <li key={a.text}>
                        <button
                          type="button"
                          onClick={() => goTo(a.goTo)}
                          className={cx("flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold transition", st.row)}
                        >
                          <span>{a.text}</span>
                          <LuChevronRight className="h-4 w-4 shrink-0 opacity-60" aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="flex items-center gap-3 px-4 py-5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                    <LuCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-bold text-slate-900">All clear</p>
                    <p className="text-xs text-slate-500">Nothing needs a decision right now.</p>
                  </div>
                </div>
              )}
            </section>

            {/* Next 30 days */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0b1f3a] text-[#f0d17a]">
                    <LuCalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <h3 className="text-sm font-bold text-[#0b1f3a]">Next 30 days</h3>
                </div>
                <button type="button" onClick={() => goTo("schedules")} className="text-[11px] font-bold text-[#0f3460] hover:underline">
                  Schedule
                </button>
              </div>
              {dash.running.length ? (
                <ul className="space-y-4">
                  {dash.running.map((t) => (
                    <li key={t.id}>
                      <ProgressBar
                        label={t.name || "Tournament"}
                        value={t.matchesPlayed}
                        max={t.matches}
                        note={t.matches ? `${t.matchesPlayed}/${t.matches} matches` : "No schedule"}
                      />
                      <p className="mt-1 truncate text-[11px] text-slate-500">
                        {t.host ? `${t.host} · ` : ""}
                        {shortDate(t.startDate)} – {shortDate(t.endDate)}
                        {t.venue ? ` · ${t.venue}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-500">
                  No active or upcoming tournaments in the next 30 days.
                </p>
              )}
            </section>
          </div>

          {/* Latest activity feed */}
          <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#0b1f3a]/10 text-[#0b1f3a]">
                  <LuActivity className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-[#0b1f3a]">Latest activity</h3>
                  <p className="text-[11px] text-slate-400">Requests, tournaments, results & bans</p>
                </div>
              </div>
            </div>
            {dash.activity.length ? (
              <ol className="divide-y divide-slate-100 px-2 sm:px-3">
                {dash.activity.slice(0, 9).map((a, i) => {
                  const K = KIND[a.kind] || KIND.tournament;
                  return (
                    <li key={i}>
                      <button
                        type="button"
                        onClick={() => goTo(a.goTo)}
                        className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-slate-50"
                      >
                        <span className={cx("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg", K.tone)}>
                          <K.icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-slate-800">{a.text}</span>
                        {a.note && <Badge tone="slate" className="hidden sm:inline-flex">{a.note}</Badge>}
                        <span className="shrink-0 text-[11px] font-semibold text-slate-400 tabular-nums">{ago(a.at)}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center py-12 text-center">
                <p className="text-sm font-semibold text-slate-700">No activity yet</p>
                <p className="mt-1 text-xs text-slate-400">Events appear here as teams join and matches finish.</p>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Row 3: Top Teams + Top Batters + Top Bowlers */}
      <div className="grid min-w-0 grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        <section className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:col-span-2 xl:col-span-1">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#d4af57] text-[#071529]">
                <LuTrophy className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <h3 className="text-sm font-bold text-[#0b1f3a]">Top teams</h3>
            </div>
            <button type="button" onClick={() => goTo("rankings")} className="shrink-0 text-[11px] font-bold text-[#0f3460] hover:underline">
              Points rules
            </button>
          </div>
          {data.topTeams.length ? (
            <ol className="divide-y divide-slate-100">
              {data.topTeams.slice(0, 5).map((t, i) => {
                const isFirst = i === 0;
                return (
                  <li key={t.teamId}>
                    <button
                      type="button"
                      onClick={() => goTo("all-teams", t.teamId)}
                      className={cx(
                        "flex w-full items-center gap-3 px-4 py-3 text-left transition",
                        isFirst
                          ? "bg-gradient-to-r from-[#241707] via-[#14131c] to-[#0b0e18] text-white hover:brightness-110"
                          : "hover:bg-slate-50"
                      )}
                    >
                      <span
                        className={cx(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold tabular-nums",
                          isFirst
                            ? "bg-gradient-to-br from-amber-300 to-orange-500 text-amber-950"
                            : i === 1
                              ? "bg-slate-200 text-slate-800"
                              : i === 2
                                ? "bg-orange-200 text-orange-950"
                                : "text-slate-400"
                        )}
                      >
                        {i + 1}
                      </span>
                      <TeamLogo team={{ id: t.teamId, name: t.name, logo: t.logo }} size={isFirst ? 38 : 32} />
                      <div className="min-w-0 flex-1">
                        <p className={cx("truncate text-[13px] font-bold", isFirst ? "text-white" : "text-slate-900")}>
                          {shortTeamName(t.name)}
                        </p>
                        <p className={cx("text-[11px]", isFirst ? "text-amber-200/75" : "text-slate-500")}>
                          {t.won}/{t.played} won{t.titles > 0 ? ` · ${t.titles} title${t.titles === 1 ? "" : "s"}` : ""}
                        </p>
                      </div>
                      <span className="shrink-0 text-right tabular-nums">
                        <strong className={cx("block text-base font-extrabold leading-none", isFirst ? "text-amber-300" : "text-[#0b1f3a]")}>
                          {t.points}
                        </strong>
                        <span className={cx("mt-0.5 block text-[9.5px] font-bold uppercase tracking-wider", isFirst ? "text-amber-200/65" : "text-slate-400")}>
                          pts
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 text-center">
              <p className="text-xs font-semibold text-slate-600">No ranking yet</p>
              <p className="mt-0.5 text-[11px] text-slate-400">Points appear once matches finish.</p>
            </div>
          )}
        </section>

        <LeaderCard
          title="Top batters"
          icon={LuUsersRound}
          players={data.topBatters || []}
          mode="bat"
          onViewAll={() => goTo("managePlayers")}
        />

        <LeaderCard
          title="Top bowlers"
          icon={LuAward}
          players={data.topBowlers || []}
          mode="bowl"
          onViewAll={() => goTo("managePlayers")}
        />
      </div>

      {/* Row 4: Coming Up & Latest Results */}
      <div className="grid min-w-0 grid-cols-1 gap-5 lg:grid-cols-2">
        <section aria-label="Coming up" className="min-w-0 space-y-3">
          <SectionHeading title="Coming up" actionLabel="Full schedule" onAction={() => goTo("schedules")} />
          {data.upcoming.length ? (
            <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2">
              {data.upcoming.slice(0, 4).map((f) => (
                <CompactFixture key={f.fixtureId} f={f} />
              ))}
            </div>
          ) : (
            <QuietEmpty icon={LuCalendarClock} title="Nothing scheduled" body="Upcoming fixtures across the association show up here." />
          )}
        </section>

        <section aria-label="Latest results" className="min-w-0 space-y-3">
          <SectionHeading title="Latest results" actionLabel="All results" onAction={() => goTo("results")} />
          {data.recentResults.length ? (
            <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2">
              {data.recentResults.slice(0, 4).map((m) => (
                <CompactResult key={m.matchId} m={m} />
              ))}
            </div>
          ) : (
            <QuietEmpty icon={LuTrophy} title="No results yet" body="Completed matches appear here automatically." />
          )}
        </section>
      </div>
    </div>
  );
}
