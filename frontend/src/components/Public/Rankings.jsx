import { useState } from "react";
import { Link } from "react-router-dom";
import { LuArrowRight, LuChevronDown, LuCrown } from "react-icons/lu";
import { Empty, PlayerPhoto, TeamLogo, TeamName } from "./ui";
import MonthlyStarBadge, { TeamStarBadge } from "./MonthlyStarBadge";
import { shortTeamName } from "../Scoring/scoreUtils";

/** On narrow phones, drop middle name(s) ("Roshan Suresh Kadam" -> "Roshan Kadam") so names stay readable. */
function firstLastName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(" ");
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

export const CATEGORIES = [
  { id: "batting", name: "Batters" },
  { id: "bowling", name: "Bowlers" },
  { id: "allrounder", name: "All-rounders" },
  { id: "keeper", name: "Keepers" },
];

export const RATING_CATEGORIES = [
  { id: "overall", name: "Overall" },
  { id: "batting", name: "Batting" },
  { id: "bowling", name: "Bowling" },
  { id: "allrounder", name: "All-rounder" },
  { id: "fielding", name: "Fielding" },
];

const RANK_BADGE = {
  1: "bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-amber-950 shadow-sm",
  2: "bg-slate-200 text-slate-800",
  3: "bg-orange-200 text-orange-950",
};

const ROW_THEME = {
  1: {
    tr: "border-l-[6px] border-l-amber-400 bg-gradient-to-r from-[#241707] via-[#14131c] to-[#0b0e18] text-white hover:brightness-110",
    li: "border-l-4 border-l-amber-400 bg-gradient-to-r from-[#241707] via-[#14131c] to-[#0b0e18] text-white",
    avatarDesktop: 64,
    avatarMobile: 52,
    nameCls: "font-display text-lg sm:text-2xl font-extrabold uppercase tracking-wide text-white",
    mobileNameCls: "text-[15.5px] font-extrabold text-white",
    linkHover: "hover:text-amber-300",
    subCls: "text-amber-200/75",
    cellCls: "!text-slate-200",
    statCls: "font-display text-2xl sm:text-3xl font-black text-amber-300",
    mobileStatCls: "text-xl font-black text-amber-300",
    labelCls: "text-amber-200/65",
    dividerCls: "border-white/10",
    dtCls: "text-slate-400",
    ddCls: "text-white",
    ring: "ring-2 ring-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.35)]",
    py: "py-5",
    mobilePad: "py-4",
    badgeSize: "md",
    isDark: true,
  },
  2: {
    tr: "border-l-[5px] border-l-slate-400 bg-slate-50/90 hover:bg-slate-100/80",
    li: "border-l-4 border-l-slate-400 bg-slate-50/80",
    avatarDesktop: 48,
    avatarMobile: 42,
    nameCls: "font-display text-base sm:text-lg font-extrabold uppercase tracking-wide text-slate-900",
    mobileNameCls: "text-[14.5px] font-bold text-slate-900",
    linkHover: "hover:text-orange-600",
    subCls: "text-slate-500",
    cellCls: "text-slate-700",
    statCls: "font-display text-xl sm:text-2xl font-black text-slate-900",
    mobileStatCls: "text-lg font-extrabold text-slate-900",
    labelCls: "text-slate-400",
    dividerCls: "border-slate-200/80",
    dtCls: "text-slate-400",
    ddCls: "text-slate-800",
    ring: "ring-2 ring-slate-300",
    py: "py-4",
    mobilePad: "py-3.5",
    badgeSize: "sm",
    isDark: false,
  },
  3: {
    tr: "border-l-[5px] border-l-orange-400 bg-orange-50/55 hover:bg-orange-50",
    li: "border-l-4 border-l-orange-400 bg-orange-50/45",
    avatarDesktop: 44,
    avatarMobile: 40,
    nameCls: "font-display text-[15px] sm:text-[17px] font-extrabold uppercase tracking-wide text-orange-950",
    mobileNameCls: "text-[14.5px] font-bold text-slate-900",
    linkHover: "hover:text-orange-700",
    subCls: "text-slate-500",
    cellCls: "text-slate-700",
    statCls: "font-display text-lg sm:text-xl font-black text-orange-950",
    mobileStatCls: "text-lg font-extrabold text-orange-950",
    labelCls: "text-orange-700/60",
    dividerCls: "border-orange-200/60",
    dtCls: "text-orange-800/55",
    ddCls: "text-orange-950",
    ring: "ring-2 ring-orange-300",
    py: "py-3.5",
    mobilePad: "py-3.5",
    badgeSize: "sm",
    isDark: false,
  },
};

const DEFAULT_ROW = {
  tr: "border-l-[6px] border-l-transparent hover:bg-slate-50",
  li: "border-l-4 border-l-transparent",
  avatarDesktop: 32,
  avatarMobile: 36,
  nameCls: "text-sm font-bold text-slate-900",
  mobileNameCls: "text-sm font-semibold text-slate-900",
  linkHover: "hover:text-orange-600",
  subCls: "text-slate-500",
  cellCls: "text-slate-600",
  statCls: "text-base font-extrabold text-slate-950",
  mobileStatCls: "text-base font-bold text-slate-950",
  labelCls: "text-slate-400",
  dividerCls: "border-slate-100",
  dtCls: "text-slate-400",
  ddCls: "text-slate-700",
  ring: "",
  py: "py-2.5",
  mobilePad: "py-3",
  badgeSize: "sm",
  isDark: false,
};

export function rowThemeOf(rank, compact = false) {
  if (compact) return DEFAULT_ROW;
  return ROW_THEME[rank] || DEFAULT_ROW;
}

function RankPill({ rank, compact = false, mobile = false }) {
  const medal = RANK_BADGE[rank];
  if (medal) {
    if (rank === 1 && !compact) {
      return (
        <span
          className={`inline-flex shrink-0 items-center justify-center rounded-full ${medal} ${
            mobile ? "h-7 w-7" : "h-9 w-9 flex-col rounded-xl leading-none"
          }`}
          title="Rank #1"
        >
          <LuCrown className={mobile ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden="true" />
          {!mobile && <span className="mt-0.5 text-[9.5px] font-black">#1</span>}
        </span>
      );
    }
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full font-extrabold tabular-nums ${medal} ${
          mobile ? "h-6 w-6 text-[11px]" : rank === 2 ? "h-8 w-8 text-sm" : "h-7 w-7 text-xs"
        }`}
        title={`Rank #${rank}`}
      >
        {rank}
      </span>
    );
  }
  return (
    <span className={`inline-flex shrink-0 items-center justify-center text-xs font-semibold tabular-nums text-slate-400 ${mobile ? "w-6" : "h-6 w-6"}`}>
      {rank}
    </span>
  );
}

const Th = ({ children, right }) => (
  <th className={`whitespace-nowrap px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 ${right ? "text-right" : "text-left"}`}>
    {children}
  </th>
);

const Td = ({ children, right, bold, py = "py-2.5", className = "" }) => {
  const hasColor = /\btext-(slate|amber|white|black|emerald|red|orange|blue|violet|zinc|gray|neutral|ink|spark|volt|rose|sky|indigo|yellow)-|\btext-(white|black|\[)/.test(className);
  return (
    <td className={`whitespace-nowrap px-3.5 ${py} text-sm ${right ? "text-right tabular-nums" : ""} ${bold ? `font-bold${hasColor ? "" : " text-slate-900"}` : hasColor ? "" : "text-slate-600"} ${className}`}>
      {children}
    </td>
  );
};

/** ICC-style rating table: airy minimal rows on phone, stepped Top-3 styling inline. */
export function RatingTable({ items, compact }) {
  if (!items || !items.length) return <Empty>No ratings yet. A player is rated after a couple of finished matches.</Empty>;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Mobile: clean breathable rows */}
      <ul className="divide-y divide-slate-100 sm:hidden">
        {items.map((p) => {
          const rt = rowThemeOf(p.rank, compact);
          return (
            <li key={p.playerId} className={rt.li}>
              <Link to={`/players/${p.playerId}`} className={`flex items-center gap-3 px-4 ${rt.mobilePad}`}>
                <RankPill rank={p.rank} compact={compact} mobile />
                <span className={`shrink-0 rounded-full ${rt.ring}`}>
                  <PlayerPhoto player={{ name: p.name, photo: p.photo }} size={rt.avatarMobile} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate ${rt.mobileNameCls}`} title={p.name || ""}>{firstLastName(p.name)}</p>
                  <p className={`truncate text-xs ${rt.subCls}`} title={p.teamName || ""}>
                    {[p.teamName ? shortTeamName(p.teamName) : "", !compact && `${p.matches}M`].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <span className={`shrink-0 tabular-nums ${rt.mobileStatCls}`}>
                  {p.rating}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <Th>#</Th>
              <Th>Player</Th>
              {!compact && <Th right>Matches</Th>}
              {!compact && <Th right>Form (5)</Th>}
              <Th right>Rating</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((p) => {
              const rt = rowThemeOf(p.rank, compact);
              return (
                <tr key={p.playerId} className={`transition-colors ${rt.tr}`}>
                  <Td py={rt.py}><RankPill rank={p.rank} compact={compact} /></Td>
                  <Td py={rt.py} bold>
                    <Link to={`/players/${p.playerId}`} className={`flex items-center gap-3.5 ${rt.linkHover}`}>
                      <span className={`shrink-0 rounded-full p-[1px] ${rt.ring}`}>
                        <PlayerPhoto player={{ name: p.name, photo: p.photo }} size={rt.avatarDesktop} />
                      </span>
                      <span className="min-w-0">
                        <span className={`flex items-center gap-2 ${rt.nameCls}`}>
                          <span className="truncate">{p.name}</span>
                          <MonthlyStarBadge playerId={p.playerId} size={rt.badgeSize} />
                        </span>
                        <span className={`block truncate text-xs font-medium ${rt.subCls}`}>{p.teamName || ""}</span>
                      </span>
                    </Link>
                  </Td>
                  {!compact && <Td py={rt.py} right className={`font-semibold ${rt.cellCls}`}>{p.matches}</Td>}
                  {!compact && <Td py={rt.py} right className={`font-semibold ${rt.cellCls}`}>{p.form}</Td>}
                  <Td py={rt.py} right bold>
                    <span className={`rounded-xl px-3 py-1.5 ring-1 ring-inset ${
                      rt.isDark
                        ? "bg-amber-400/20 font-display text-2xl font-black text-amber-300 ring-amber-400/45"
                        : p.rank === 2 && !compact
                          ? "bg-white text-lg font-extrabold text-slate-900 ring-slate-300"
                          : p.rank === 3 && !compact
                            ? "bg-white text-base font-extrabold text-orange-950 ring-orange-300"
                            : "bg-emerald-50 text-sm text-emerald-800 ring-emerald-200/80"
                    }`}>
                      {p.rating}
                    </span>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Team points table: airy minimal rows on phone, stepped Top-3 styling inline. */
export function TeamRankingTable({ items, compact }) {
  if (!items || !items.length) return <Empty>No ranking yet. Points are given as tournament matches finish.</Empty>;

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Mobile: clean breathable rows */}
      <ul className="divide-y divide-slate-100 sm:hidden">
        {items.map((r) => {
          const rt = rowThemeOf(r.rank, compact);
          return (
            <li key={r.teamId} className={rt.li}>
              <Link to={`/teams/${r.teamId}`} className={`flex items-center gap-3 px-4 ${rt.mobilePad}`}>
                <RankPill rank={r.rank} compact={compact} mobile />
                <span className={`shrink-0 rounded-full ${rt.ring}`}>
                  <TeamLogo team={{ id: r.teamId, name: r.name, logo: r.logo }} size={rt.avatarMobile} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`truncate ${rt.mobileNameCls}`}>
                    <TeamName name={r.name} compact />
                  </p>
                  {!compact && (
                    <p className={`truncate text-xs tabular-nums ${rt.subCls}`}>
                      {r.won}/{r.played} won{r.titles > 0 ? ` · ${r.titles} ${r.titles === 1 ? "title" : "titles"}` : ""}
                    </p>
                  )}
                </div>
                <div className="shrink-0 text-right">
                  <span className={`block leading-none tabular-nums ${rt.mobileStatCls}`}>{r.points}</span>
                  <span className={`mt-0.5 block text-[9.5px] font-semibold uppercase tracking-wider ${rt.labelCls}`}>pts</span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <Th>#</Th>
              <Th>Team</Th>
              {!compact && <Th right>Played</Th>}
              {!compact && <Th right>Won</Th>}
              {!compact && <Th right>Titles</Th>}
              <Th right>Points</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((r) => {
              const rt = rowThemeOf(r.rank, compact);
              return (
                <tr key={r.teamId} className={`transition-colors ${rt.tr}`}>
                  <Td py={rt.py}><RankPill rank={r.rank} compact={compact} /></Td>
                  <Td py={rt.py} bold>
                    <Link to={`/teams/${r.teamId}`} className={`flex items-center gap-3.5 ${rt.linkHover}`}>
                      <span className={`shrink-0 rounded-full p-[1px] ${rt.ring}`}>
                        <TeamLogo team={{ id: r.teamId, name: r.name, logo: r.logo }} size={rt.avatarDesktop} />
                      </span>
                      <span className={`flex min-w-0 items-center gap-2 ${rt.nameCls}`}>
                        <TeamName name={r.name} compact={!!compact} className="truncate" />
                        <TeamStarBadge teamId={r.teamId} size={rt.badgeSize} />
                      </span>
                    </Link>
                  </Td>
                  {!compact && <Td py={rt.py} right className={`font-semibold ${rt.cellCls}`}>{r.played}</Td>}
                  {!compact && <Td py={rt.py} right className={`font-semibold ${rt.cellCls}`}>{r.won}</Td>}
                  {!compact && <Td py={rt.py} right className={`font-semibold ${rt.cellCls}`}>{r.titles}</Td>}
                  <Td py={rt.py} right bold className={rt.statCls}>{r.points}</Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Columns per category, like a cricket ranking table. */
const COLUMNS = {
  batting: [
    ["Mat", (p) => p.matches],
    ["Runs", (p) => p.runs, true],
    ["Avg", (p) => p.average ?? "—"],
    ["SR", (p) => p.strikeRate ?? "—"],
    ["HS", (p) => p.highest],
    ["50/100", (p) => `${p.fifties}/${p.hundreds}`],
  ],
  bowling: [
    ["Mat", (p) => p.matches],
    ["Wkts", (p) => p.wickets, true],
    ["Overs", (p) => p.overs],
    ["Econ", (p) => p.economy ?? "—"],
    ["Best", (p) => p.bestWickets],
    ["Mdns", (p) => p.maidens],
  ],
  allrounder: [
    ["Mat", (p) => p.matches],
    ["Runs", (p) => p.runs],
    ["Wkts", (p) => p.wickets],
    ["Rating", (p) => p.rating, true],
  ],
  keeper: [
    ["Mat", (p) => p.keeperMatches],
    ["Dism", (p) => p.keeperDismissals, true],
    ["Ct", (p) => p.catches],
    ["St", (p) => p.stumpings],
    ["Runs", (p) => p.runs],
  ],
};

export function PlayerRankingTable({ category, items, compact }) {
  const [expandedId, setExpandedId] = useState(null);
  if (!items || !items.length) return <Empty>Nobody here yet. Figures appear after the first finished match.</Empty>;
  const allCols = COLUMNS[category] || COLUMNS.batting;
  const cols = compact ? allCols.filter((c) => c[2]) : allCols;
  const mainCol = allCols.find((c) => c[2]) || allCols[0];
  const secondaryCols = allCols.filter((c) => !c[2]);
  const mobileTopCols = secondaryCols.slice(0, 3);

  const toggleRow = (id) => setExpandedId((cur) => (cur === id ? null : id));

  return (
    <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Mobile: minimal, spacious rows — Top 3 show top 3 stats calmly; #4+ expand on tap */}
      <ul className="divide-y divide-slate-100 sm:hidden">
        {items.map((p) => {
          const rt = rowThemeOf(p.rank, compact);
          const isTop3 = p.rank >= 1 && p.rank <= 3;
          const isOpen = !isTop3 && expandedId === p.playerId;

          const rowContent = (showChevron) => (
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <RankPill rank={p.rank} compact={compact} mobile />
              <span className={`shrink-0 rounded-full ${rt.ring}`}>
                <PlayerPhoto player={{ name: p.name, photo: p.photo }} size={rt.avatarMobile} />
              </span>
              <div className="min-w-0 flex-1">
                <p className={`truncate ${rt.mobileNameCls}`} title={p.name || ""}>{firstLastName(p.name)}</p>
                {p.teamName ? (
                  <TeamName name={p.teamName} className={`block truncate text-xs ${rt.subCls}`} compact />
                ) : null}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <div className="text-right">
                  <span className={`block leading-none tabular-nums ${rt.mobileStatCls}`}>{mainCol[1](p)}</span>
                  <span className={`mt-0.5 block text-[9.5px] font-semibold uppercase tracking-wider ${rt.labelCls}`}>{mainCol[0]}</span>
                </div>
                {showChevron && (
                  <LuChevronDown
                    className={`h-4 w-4 text-slate-300 transition-transform duration-150 ${isOpen ? "rotate-180 text-orange-500" : ""}`}
                    aria-hidden="true"
                  />
                )}
              </div>
            </div>
          );

          // Top 3: clean, breathable with 3 key stats inline (no dividers, no crowding)
          if (isTop3 || compact) {
            return (
              <li key={p.playerId} className={rt.li}>
                <Link to={`/players/${p.playerId}`} className={`block px-3 sm:px-4 ${rt.mobilePad}`}>
                  {rowContent(false)}
                  {!compact && (
                    <div className={`mt-3 flex items-center justify-between border-t pt-2.5 text-xs tabular-nums ${rt.dividerCls}`}>
                      <div className="flex items-center gap-4">
                        {mobileTopCols.map(([label, getter]) => (
                          <span key={label} className="inline-flex items-baseline gap-1">
                            <span className={`text-[10px] font-semibold uppercase ${rt.dtCls}`}>{label}</span>
                            <span className={`font-bold ${rt.ddCls}`}>{getter(p)}</span>
                          </span>
                        ))}
                      </div>
                      <MonthlyStarBadge playerId={p.playerId} size="sm" maxVisible={2} />
                    </div>
                  )}
                </Link>
              </li>
            );
          }

          // Rank #4+: ultra-clean minimal row; tap to reveal full stats + badges
          return (
            <li key={p.playerId} className={`${rt.li} ${isOpen ? "bg-slate-50/70" : ""}`}>
              <button
                type="button"
                onClick={() => toggleRow(p.playerId)}
                aria-expanded={isOpen}
                className={`block w-full px-3 text-left sm:px-4 ${rt.mobilePad} active:bg-slate-50`}
              >
                {rowContent(true)}
              </button>
              {isOpen && (
                <div className="border-t border-slate-100 px-4 pb-3.5 pt-2.5">
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs tabular-nums">
                    {secondaryCols.map(([label, getter]) => (
                      <div key={label} className="inline-flex items-baseline gap-1">
                        <span className="text-[10px] font-semibold uppercase text-slate-400">{label}</span>
                        <span className="font-bold text-slate-800">{getter(p)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <MonthlyStarBadge playerId={p.playerId} size="sm" maxVisible={3} />
                    <Link
                      to={`/players/${p.playerId}`}
                      className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-orange-600 hover:text-orange-700"
                    >
                      View profile
                      <LuArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Desktop table */}
      <div className="hidden overflow-x-auto sm:block">
        <table className="min-w-full divide-y divide-slate-100">
          <thead className="bg-slate-50">
            <tr>
              <Th>#</Th>
              <Th>Player</Th>
              {cols.map(([name]) => (
                <Th key={name} right>
                  {name}
                </Th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((p) => {
              const rt = rowThemeOf(p.rank, compact);
              return (
                <tr key={p.playerId} className={`transition-colors ${rt.tr}`}>
                  <Td py={rt.py}><RankPill rank={p.rank} compact={compact} /></Td>
                  <Td py={rt.py} bold>
                    <Link to={`/players/${p.playerId}`} className={`flex items-center gap-3.5 ${rt.linkHover}`}>
                      <span className={`shrink-0 rounded-full p-[1px] ${rt.ring}`}>
                        <PlayerPhoto player={{ name: p.name, photo: p.photo }} size={rt.avatarDesktop} />
                      </span>
                      <span className="min-w-0">
                        <span className={`flex items-center gap-2 ${rt.nameCls}`}>
                          <span className="truncate">{p.name}</span>
                          <MonthlyStarBadge playerId={p.playerId} size={rt.badgeSize} />
                        </span>
                        <span className={`block truncate text-xs font-medium ${rt.subCls}`}>{p.teamName || ""}</span>
                      </span>
                    </Link>
                  </Td>
                  {cols.map(([name, get, main]) => (
                    <Td key={name} py={rt.py} right bold={!!main} className={main ? rt.statCls : `font-semibold ${rt.cellCls}`}>
                      {get(p)}
                    </Td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
