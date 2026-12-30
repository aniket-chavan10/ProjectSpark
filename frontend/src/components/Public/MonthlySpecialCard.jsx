// Modern sporty game-style shield card for Monthly Stars (works cleanly with regular JPG/square photos):
// Best Batsman (Gold), Best Bowler (Electric Blue), Best All-Rounder (Amethyst/Gold), Best Fielder (Emerald).
// Distinct from season awards; earned cards remain displayed on the player's profile all season.
import { useState } from "react";
import { Link } from "react-router-dom";
import { LuCrown, LuFlame, LuShield, LuSparkles, LuTrophy, LuZap } from "react-icons/lu";
import { fileUrl } from "../../api/sparkApi";
import { shortTeamName, teamCode, teamColor } from "../Scoring/scoreUtils";
import { PlayerBadgesStrip } from "./AchievementBadges";

export const CARD_CATEGORIES = [
  { key: "best_batsman", label: "Best Batsman" },
  { key: "best_bowler", label: "Best Bowler" },
  { key: "best_allrounder", label: "Best All-Rounder" },
  { key: "best_fielder", label: "Best Fielder" },
  { key: "best_team", label: "Best Team" },
];

// Iconic gaming shield silhouette with notched shoulders & pointed base (vertical for players)
const SHIELD_CLIP =
  "polygon(50% 0%, 69% 3.5%, 90% 5%, 98% 10.5%, 98% 83%, 88% 91%, 66% 95.5%, 50% 100%, 34% 95.5%, 12% 91%, 2% 83%, 2% 10.5%, 10% 5%, 31% 3.5%)";

// Wide horizontal version of the same notched shield crest for Best Team of the Month
const WIDE_SHIELD_CLIP =
  "polygon(50% 0%, 73% 4%, 94% 6%, 99% 14%, 99% 80%, 91% 90%, 68% 95.5%, 50% 100%, 32% 95.5%, 9% 90%, 1% 80%, 1% 14%, 6% 6%, 27% 4%)";

// Unified metallic Gold / Ember theme matching the iconic Batsman card across all 4 categories
const GOLD_THEME = {
  rim: "linear-gradient(145deg, #fff6cc 0%, #f59e0b 28%, #92400e 52%, #fde68a 76%, #b45309 100%)",
  inlay: "#2b1603",
  face: "radial-gradient(ellipse at 50% 25%, #d97706 0%, #78350f 65%, #3d1803 100%)",
  rays: "rgba(255, 248, 210, 0.18)",
  dropShadow: "drop-shadow(0 18px 26px rgba(217, 119, 6, 0.42))",
  baseTop: "rgba(69, 26, 3, 0.88)",
  baseBottom: "#140903",
  divider: "linear-gradient(90deg, transparent 0%, #fde68a 25%, #fff8d6 50%, #fde68a 75%, transparent 100%)",
  ink: "text-[#fffbeb]",
  inkSub: "text-[#fde68a]",
  statLabel: "text-[#fcd34d]",
  chipBg: "bg-[#2a1303]/85 text-[#fef3c7] ring-[#fde68a]/50",
  ribbonBg: "bg-[#2a1303]/85 text-[#fde68a] ring-[#fde68a]/50",
  badge: "bg-gradient-to-r from-amber-500/25 to-orange-500/25 text-amber-200 ring-amber-400/50",
};

export const SPECIAL_THEMES = {
  best_batsman: { ...GOLD_THEME, label: "Best Batsman", short: "BAT", Icon: LuFlame },
  best_bowler: { ...GOLD_THEME, label: "Best Bowler", short: "BWL", Icon: LuZap },
  best_allrounder: { ...GOLD_THEME, label: "Best All-Rounder", short: "AR", Icon: LuCrown },
  best_fielder: { ...GOLD_THEME, label: "Best Fielder", short: "FLD", Icon: LuShield },
  best_team: { ...GOLD_THEME, label: "Best Team", short: "TEAM", Icon: LuTrophy },
};

const initialsOf = (name = "") =>
  String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

// Split "214 runs · SR 162.1 · 12x6" or "2 wins · 3 mat · 67% win" into game-card stat columns [{ val, label }]
export function parseMonthlyStats(statLine = "") {
  const parts = String(statLine || "")
    .split("·")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3);

  return parts.map((chunk) => {
    const labelFirst = /^([A-Za-z]+)\s+([\d.+%]+.*)$/.exec(chunk);
    if (labelFirst) return { label: labelFirst[1].toUpperCase(), val: labelFirst[2] };
    const valFirst = /^([\d.+%]+)\s+(.+)$/.exec(chunk);
    if (valFirst) return { val: valFirst[1], label: valFirst[2].toUpperCase() };
    const sixes = /^(\d+)[x×](\d+)$/i.exec(chunk);
    if (sixes) return { val: sixes[1], label: `${sixes[2]}S` };
    return { val: chunk, label: "" };
  });
}
const parseStats = parseMonthlyStats;

/** Compact season badge shown on PlayerPage hero banner (persists all season). */
export function MonthlyCardBadge({ card }) {
  const theme = SPECIAL_THEMES[card.category] || SPECIAL_THEMES.best_allrounder;
  const Icon = theme.Icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-wider ring-1 ring-inset ${theme.badge}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{card.categoryLabel || theme.label}</span>
      <span className="opacity-75">· {card.monthLabel}</span>
    </span>
  );
}

/** Horizontal wide shield-shaped Gold / Ember card for Best Team of the Month. */
export function BestTeamCard({ card, interactive = true, to, className = "" }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });
  const theme = SPECIAL_THEMES.best_team;
  const Icon = theme.Icon;
  const logoUrl = fileUrl(card.teamLogo || card.photo);
  const displayTitle = card.teamName || card.playerName || "Best Team";
  const linkTo = to === undefined ? (card.teamId ? `/teams/${card.teamId}` : null) : to;
  const statCells = parseStats(card.statLine);
  const shortYear = String(card.seasonYear || "").slice(-2);
  const monthCode = String(card.monthShort || card.monthLabel || "").slice(0, 3).toUpperCase();

  const handleMove = (e) => {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 6,
      ry: (px - 0.5) * 8,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };
  const resetTilt = () => interactive && setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false });

  const inner = (
    <div style={{ perspective: 1200 }} className={`mx-auto w-full max-w-[560px] ${className}`}>
      <div
        onMouseMove={handleMove}
        onMouseLeave={resetTilt}
        style={{
          filter: theme.dropShadow,
          transform: interactive ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)` : undefined,
          transition: tilt.active
            ? "transform 90ms linear"
            : "transform 380ms cubic-bezier(.22,1,.36,1)",
          transformStyle: "preserve-3d",
        }}
        className="group relative aspect-[16/9.6] w-full"
      >
        <div style={{ clipPath: WIDE_SHIELD_CLIP, background: theme.rim }} className="h-full w-full p-[4px]">
          <div style={{ clipPath: WIDE_SHIELD_CLIP, background: theme.inlay }} className="h-full w-full p-[2px]">
            <div
              style={{ clipPath: WIDE_SHIELD_CLIP, background: theme.face }}
              className="relative flex h-full w-full flex-col justify-between overflow-hidden px-6 pb-6 pt-5 text-white sm:px-9 sm:pb-7 sm:pt-6"
            >
              {/* Glossy foil sheen */}
              {interactive && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-30 transition-opacity duration-300"
                  style={{
                    opacity: tilt.active ? 0.36 : 0.12,
                    background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.1) 28%, transparent 56%)`,
                  }}
                />
              )}

              {/* Sunburst rays */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 left-1/2 h-[140%] w-[120%] -translate-x-1/2 opacity-75"
                style={{
                  background: `repeating-conic-gradient(from 0deg at 50% 44%, ${theme.rays} 0deg 8deg, transparent 8deg 20deg)`,
                  maskImage: "radial-gradient(ellipse at 50% 44%, black 15%, transparent 72%)",
                  WebkitMaskImage: "radial-gradient(ellipse at 50% 44%, black 15%, transparent 72%)",
                }}
              />

              {/* Top centered ribbon */}
              <div className="relative z-20 flex items-center justify-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-[2px] text-[9.5px] font-extrabold uppercase tracking-[0.18em] ring-1 ring-inset backdrop-blur-md ${theme.ribbonBg}`}
                >
                  <LuSparkles className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                  Best Team · {monthCode} &apos;{shortYear}
                </span>
              </div>

              {/* Middle horizontal row: Crest + Name + Village */}
              <div className="relative z-20 flex items-center justify-center gap-4 sm:gap-6">
                <div
                  className="shrink-0 rounded-full p-[3.5px] shadow-[0_10px_24px_rgba(0,0,0,0.48)]"
                  style={{ background: theme.rim }}
                >
                  <div className="rounded-full bg-[#1a0d04] p-[2px]">
                    {logoUrl ? (
                      <img
                        src={logoUrl}
                        alt={displayTitle}
                        className="h-16 w-16 rounded-full bg-white object-cover transition-transform duration-500 group-hover:scale-[1.05] sm:h-24 sm:w-24"
                      />
                    ) : (
                      <span
                        style={{ background: teamColor(card.teamId || 0) }}
                        className="inline-flex h-16 w-16 items-center justify-center rounded-full font-display text-2xl font-extrabold text-white sm:h-24 sm:w-24 sm:text-3xl"
                      >
                        {teamCode(displayTitle || "TM").slice(0, 3)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="min-w-0 text-left">
                  <p className={`text-[10px] font-bold uppercase tracking-[0.2em] ${theme.inkSub}`}>
                    Team of the Month
                  </p>
                  <h3
                    className={`mt-1 font-display text-2xl font-extrabold uppercase leading-[0.98] tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)] sm:text-4xl ${theme.ink}`}
                  >
                    {displayTitle}
                  </h3>
                  {card.city && (
                    <p className={`mt-1 text-[10.5px] font-bold uppercase tracking-[0.14em] opacity-85 ${theme.inkSub}`}>
                      {card.city}
                    </p>
                  )}
                </div>
              </div>

              {/* Bottom metallic stat bar */}
              <div className="relative z-20 mx-auto w-full max-w-md text-center">
                <div className="mb-2 h-[1.5px] w-full opacity-80" style={{ background: theme.divider }} aria-hidden="true" />
                {statCells.length > 0 ? (
                  <div
                    className="grid items-center divide-x divide-white/20"
                    style={{ gridTemplateColumns: `repeat(${statCells.length}, minmax(0, 1fr))` }}
                  >
                    {statCells.map((s, idx) => (
                      <div key={idx} className="px-2">
                        <p className={`font-display text-xl font-extrabold leading-none tabular-nums sm:text-2xl ${theme.ink}`}>
                          {s.val}
                        </p>
                        {s.label && (
                          <p className={`mt-1 text-[8.5px] font-extrabold uppercase tracking-[0.14em] sm:text-[9.5px] ${theme.statLabel}`}>
                            {s.label}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={`text-[10px] font-extrabold uppercase tracking-[0.2em] ${theme.inkSub}`}>
                    Season {card.seasonYear}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (linkTo) {
    return (
      <Link
        to={linkTo}
        aria-label={`${displayTitle} - Best Team (${card.monthLabel})`}
        className="block focus:outline-none focus-visible:scale-[1.01]"
      >
        {inner}
      </Link>
    );
  }
  return inner;
}

// Clean white rectangular card for regular players — intentionally slightly smaller than the Gold shield special card
const NORMAL_ROLE_META = {
  batsman: { short: "BAT", label: "Batter", cls: "bg-slate-100 text-slate-700" },
  bowler: { short: "BWL", label: "Bowler", cls: "bg-slate-100 text-slate-700" },
  all_rounder: { short: "AR", label: "All-rounder", cls: "bg-slate-100 text-slate-700" },
  wicket_keeper: { short: "WK", label: "Keeper", cls: "bg-slate-100 text-slate-700" },
};

/** Clean standard rectangular card for regular players; ultra-compact on phones so 4 fit cleanly per row. */
export function NormalPlayerShieldCard({ player, className = "" }) {
  const rKey =
    player.playingRole === "wicket_keeper" || player.isWicketKeeper
      ? "wicket_keeper"
      : player.playingRole && NORMAL_ROLE_META[player.playingRole]
        ? player.playingRole
        : null;
  const meta = rKey ? NORMAL_ROLE_META[rKey] : { short: "PRO", label: "Player", cls: "bg-slate-100 text-slate-600" };
  const photoUrl = fileUrl(player.photo);
  const teamLogoUrl = fileUrl(player.teamLogo);

  return (
    <Link
      to={`/players/${player.playerId}`}
      aria-label={`${player.name}${player.teamName ? ` - ${player.teamName}` : ""}`}
      className={`group mx-auto flex h-full w-full max-w-[282px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-center shadow-sm transition hover:border-orange-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 sm:rounded-2xl ${className}`}
    >
      {/* Portrait */}
      <div className="relative aspect-square w-full shrink-0 overflow-hidden bg-slate-100 sm:aspect-[4/3.35]">
        {photoUrl ? (
          <img
            src={photoUrl}
            alt={player.name}
            loading="lazy"
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-slate-100">
            <span className="font-display text-2xl font-extrabold tracking-wider text-slate-300 sm:text-4xl">
              {initialsOf(player.name) || "?"}
            </span>
          </div>
        )}

        {player.jerseyNumber != null && (
          <span className="absolute left-1 top-1 rounded bg-white/95 px-1 py-[1px] text-[8px] font-extrabold leading-tight tabular-nums text-slate-900 shadow-sm ring-1 ring-slate-200/80 sm:left-2.5 sm:top-2.5 sm:rounded-md sm:px-1.5 sm:py-0.5 sm:text-[10px]">
            #{player.jerseyNumber}
          </span>
        )}

        <div className="absolute bottom-2 right-2 hidden sm:block">
          {teamLogoUrl ? (
            <img
              src={teamLogoUrl}
              alt=""
              className="h-7 w-7 rounded-full bg-white object-cover shadow-sm ring-2 ring-white"
            />
          ) : (
            <span
              style={{ background: teamColor(player.teamId || 0) }}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-[8px] font-extrabold text-white shadow-sm ring-2 ring-white"
              aria-hidden="true"
            >
              {teamCode(player.teamName || "SP").slice(0, 2)}
            </span>
          )}
        </div>
      </div>

      {/* Card body (compact on phone, full on sm+) */}
      <div className="flex flex-1 flex-col justify-between p-1.5 sm:p-4">
        <div>
          <h3 className="line-clamp-2 text-[10px] font-bold leading-tight text-slate-900 group-hover:text-orange-600 sm:text-[15.5px] sm:leading-snug">
            {player.name}
          </h3>
          {player.teamName && (
            <p className="mt-0.5 truncate text-[8.5px] font-medium text-slate-500 sm:text-xs" title={player.teamName}>
              <span className="sm:hidden">{shortTeamName(player.teamName)}</span>
              <span className="hidden sm:inline">{player.teamName}</span>
            </p>
          )}
          <div className="mt-2 hidden items-center justify-center gap-1.5 sm:flex">
            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${meta.cls}`}>
              {meta.label}
            </span>
            {player.city && (
              <span className="text-[11px] text-slate-400">· {player.city}</span>
            )}
          </div>
          <div className="mt-1 flex justify-center sm:mt-2">
            <span className="sm:hidden">
              <PlayerBadgesStrip playerId={player.playerId} size={14} maxVisible={3} />
            </span>
            <span className="hidden sm:inline-flex">
              <PlayerBadgesStrip playerId={player.playerId} size={22} maxVisible={4} />
            </span>
          </div>
        </div>

        <div className="mt-3.5 hidden grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 pt-3 text-xs text-slate-500 sm:grid">
          <span>
            <strong className="block text-sm font-bold tabular-nums text-slate-900">{player.matches ?? 0}</strong>
            Mat
          </span>
          <span>
            <strong className="block text-sm font-bold tabular-nums text-slate-900">{player.runs ?? 0}</strong>
            Runs
          </span>
          <span>
            <strong className="block text-sm font-bold tabular-nums text-slate-900">{player.wickets ?? 0}</strong>
            Wkts
          </span>
        </div>
      </div>
    </Link>
  );
}

/** Sporty game-style card: horizontal banner for Best Team, shield card for player categories. */
export default function MonthlySpecialCard({ card, interactive = true, to, className = "", gridCompact = false }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 25, active: false });
  const isTeam = card.category === "best_team" || card.isTeam;
  if (isTeam) {
    return <BestTeamCard card={card} interactive={interactive} to={to} className={className} />;
  }
  const theme = SPECIAL_THEMES[card.category] || SPECIAL_THEMES.best_allrounder;
  const Icon = theme.Icon;
  const photoUrl = fileUrl(card.photo);
  const teamLogoUrl = fileUrl(card.teamLogo);
  const displayTitle = card.playerName;
  const linkTo = to === undefined ? (card.playerId ? `/players/${card.playerId}` : null) : to;
  const statCells = parseStats(card.statLine);
  const shortYear = String(card.seasonYear || "").slice(-2);
  const monthCode = String(card.monthShort || card.monthLabel || "").slice(0, 3).toUpperCase();

  const handleMove = (e) => {
    if (!interactive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 9,
      ry: (px - 0.5) * 12,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };
  const resetTilt = () => interactive && setTilt({ rx: 0, ry: 0, gx: 50, gy: 25, active: false });

  if (gridCompact) {
    const compactInner = (
      <div className={`mx-auto w-full max-w-[300px] ${className}`}>
        {/* Phone compact Gold shield (4-per-row safe) */}
        <div
          style={{ filter: "drop-shadow(0 6px 10px rgba(217, 119, 6, 0.35))" }}
          className="relative aspect-[3/4.35] w-full sm:hidden"
        >
          <div style={{ clipPath: SHIELD_CLIP, background: theme.rim }} className="h-full w-full p-[2px]">
            <div style={{ clipPath: SHIELD_CLIP, background: theme.inlay }} className="h-full w-full p-[1px]">
              <div
                style={{ clipPath: SHIELD_CLIP, background: theme.face }}
                className="relative flex h-full w-full flex-col overflow-hidden text-center text-white"
              >
                <div className="relative h-[58%] w-full shrink-0 overflow-hidden bg-slate-950/60">
                  {photoUrl ? (
                    <img src={photoUrl} alt={displayTitle} className="h-full w-full object-cover object-top" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <span className={`font-display text-2xl font-extrabold opacity-40 ${theme.ink}`}>
                        {initialsOf(displayTitle) || "?"}
                      </span>
                    </div>
                  )}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-5"
                    style={{ background: `linear-gradient(180deg, transparent 0%, ${theme.baseTop} 100%)` }}
                  />
                </div>
                <div
                  className="flex flex-1 flex-col items-center justify-center px-1 pb-2 pt-0.5"
                  style={{ background: `linear-gradient(180deg, ${theme.baseTop} 0%, ${theme.baseBottom} 100%)` }}
                >
                  <p className={`line-clamp-2 font-display text-[9.5px] font-extrabold uppercase leading-[1.02] ${theme.ink}`}>
                    {displayTitle}
                  </p>
                  <p className={`mt-0.5 truncate text-[7px] font-bold uppercase tracking-wider ${theme.inkSub}`}>
                    {monthCode} &apos;{shortYear}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full Gold shield card on sm+ */}
        <div className="hidden sm:block">
          <MonthlySpecialCard card={card} interactive={interactive} to={null} />
        </div>
      </div>
    );
    return linkTo ? (
      <Link to={linkTo} aria-label={`${displayTitle} - ${theme.label} (${card.monthLabel})`} className="block focus:outline-none">
        {compactInner}
      </Link>
    ) : (
      compactInner
    );
  }

  const inner = (
    <div style={{ perspective: 1000 }} className={`mx-auto w-full max-w-[300px] ${className}`}>
      <div
        onMouseMove={handleMove}
        onMouseLeave={resetTilt}
        style={{
          filter: theme.dropShadow,
          transform: interactive ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)` : undefined,
          transition: tilt.active
            ? "transform 80ms linear"
            : "transform 380ms cubic-bezier(.22,1,.36,1)",
          transformStyle: "preserve-3d",
        }}
        className="group relative aspect-[3/4.35] w-full"
      >
        {/* Outer metallic bevel rim */}
        <div
          style={{ clipPath: SHIELD_CLIP, background: theme.rim }}
          className="h-full w-full p-[4px]"
        >
          {/* Inner dark contrast inlay */}
          <div
            style={{ clipPath: SHIELD_CLIP, background: theme.inlay }}
            className="h-full w-full p-[2px]"
          >
            {/* Card face */}
            <div
              style={{ clipPath: SHIELD_CLIP, background: theme.face }}
              className="relative flex h-full w-full flex-col overflow-hidden"
            >
              {/* Glossy foil sheen */}
              {interactive && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-30 transition-opacity duration-300"
                  style={{
                    opacity: tilt.active ? 0.38 : 0.12,
                    background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.1) 28%, transparent 56%)`,
                  }}
                />
              )}

              {/* Subtle sunburst rays (visible around empty fallback / edges) */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 left-1/2 h-[70%] w-[140%] -translate-x-1/2 opacity-75"
                style={{
                  background: `repeating-conic-gradient(from 0deg at 50% 45%, ${theme.rays} 0deg 8deg, transparent 8deg 20deg)`,
                  maskImage: "radial-gradient(ellipse at 50% 45%, black 15%, transparent 72%)",
                  WebkitMaskImage: "radial-gradient(ellipse at 50% 45%, black 15%, transparent 72%)",
                }}
              />

              {/* Top Portrait / Team Crest Arena */}
              <div className="relative h-[56%] w-full shrink-0 overflow-hidden bg-slate-950/60">
                {isTeam ? (
                  <div className="flex h-full w-full items-center justify-center pt-5">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={displayTitle}
                        className="h-32 w-32 rounded-full bg-white object-cover shadow-[0_10px_28px_rgba(0,0,0,0.55)] ring-4 ring-[#fde68a]/70 transition-transform duration-500 group-hover:scale-[1.05]"
                      />
                    ) : (
                      <span
                        style={{ background: teamColor(card.teamId || 0) }}
                        className="inline-flex h-32 w-32 items-center justify-center rounded-full font-display text-4xl font-extrabold text-white shadow-[0_10px_28px_rgba(0,0,0,0.55)] ring-4 ring-[#fde68a]/70"
                      >
                        {teamCode(displayTitle || "TM").slice(0, 3)}
                      </span>
                    )}
                  </div>
                ) : photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={displayTitle}
                    className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <span className={`font-display text-6xl font-extrabold tracking-wider opacity-35 ${theme.ink}`}>
                      {initialsOf(displayTitle) || "?"}
                    </span>
                  </div>
                )}

                {/* Top vignette for badge legibility + smooth bottom blend into metallic deck */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/55 to-transparent"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-24"
                  style={{
                    background: `linear-gradient(180deg, transparent 0%, ${theme.baseTop} 92%)`,
                  }}
                />

                {/* Top-center category ribbon */}
                <div className="absolute inset-x-0 top-3 z-20 flex justify-center px-3">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-[2px] text-[9px] font-extrabold uppercase tracking-[0.18em] ring-1 ring-inset backdrop-blur-md ${theme.ribbonBg}`}
                  >
                    <LuSparkles className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    {theme.label}
                  </span>
                </div>

                {/* Left floating jersey/icon + role badge */}
                <div className="absolute bottom-3 left-3.5 z-20 flex flex-col items-center">
                  <div
                    className={`flex min-w-[44px] flex-col items-center rounded-xl px-2 py-1 ring-1 ring-inset backdrop-blur-md ${theme.chipBg}`}
                  >
                    <span className={`font-display text-xl font-extrabold leading-none ${theme.ink}`}>
                      {!isTeam && card.jerseyNumber != null ? card.jerseyNumber : <Icon className="h-5 w-5" />}
                    </span>
                    <span className={`mt-0.5 text-[8.5px] font-extrabold uppercase tracking-[0.16em] ${theme.inkSub}`}>
                      {theme.short}
                    </span>
                  </div>
                </div>

                {/* Right floating month stamp (+ team crest on player cards) */}
                <div className="absolute bottom-3 right-3.5 z-20 flex items-center gap-1.5">
                  <span
                    className={`rounded-lg px-2 py-1 text-center font-display text-[11px] font-extrabold uppercase leading-none tracking-wider ring-1 ring-inset backdrop-blur-md ${theme.chipBg}`}
                  >
                    {monthCode} &apos;{shortYear}
                  </span>
                  {!isTeam && (teamLogoUrl ? (
                    <img
                      src={teamLogoUrl}
                      alt=""
                      className="h-8 w-8 rounded-full bg-white object-cover shadow-md ring-2 ring-white/60"
                    />
                  ) : (
                    <span
                      style={{ background: teamColor(card.teamId || 0) }}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[9px] font-extrabold text-white shadow-md ring-2 ring-white/60"
                      aria-hidden="true"
                    >
                      {teamCode(card.teamName || "SP").slice(0, 2)}
                    </span>
                  ))}
                </div>
              </div>

              {/* Lower Metallic Game-Card Deck */}
              <div
                className="relative z-20 flex flex-1 flex-col justify-between px-4 pb-5 pt-1 text-center"
                style={{
                  background: `linear-gradient(180deg, ${theme.baseTop} 0%, ${theme.baseBottom} 100%)`,
                }}
              >
                {/* Nameplate & FULL Team Name (never truncated with ...) */}
                <div>
                  <div className="h-[1.5px] w-full opacity-90" style={{ background: theme.divider }} aria-hidden="true" />
                  <h3
                    className={`mt-2 font-display text-[21px] font-extrabold uppercase leading-[1.02] tracking-wide drop-shadow-[0_2px_8px_rgba(0,0,0,0.75)] ${theme.ink}`}
                  >
                    {displayTitle}
                  </h3>
                  {!isTeam && card.teamName && (
                    <p
                      className={`mt-1 text-[10px] font-bold uppercase leading-tight tracking-[0.14em] ${theme.inkSub}`}
                    >
                      {card.teamName}
                    </p>
                  )}
                  {isTeam && card.city && (
                    <p
                      className={`mt-1 text-[10px] font-bold uppercase leading-tight tracking-[0.14em] ${theme.inkSub}`}
                    >
                      {card.city}
                    </p>
                  )}
                </div>

                {/* Classic FUT Stat Columns */}
                <div className="mt-1.5">
                  <div className="mx-auto mb-2 h-[1px] w-4/5 opacity-45" style={{ background: theme.divider }} aria-hidden="true" />
                  {statCells.length > 0 ? (
                    <div
                      className="grid items-center divide-x divide-white/15"
                      style={{ gridTemplateColumns: `repeat(${statCells.length}, minmax(0, 1fr))` }}
                    >
                      {statCells.map((s, idx) => (
                        <div key={idx} className="px-1">
                          <p className={`font-display text-[19px] font-extrabold leading-none tabular-nums ${theme.ink}`}>
                            {s.val}
                          </p>
                          {s.label && (
                            <p className={`mt-0.5 text-[8.5px] font-extrabold uppercase tracking-[0.12em] ${theme.statLabel}`}>
                              {s.label}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className={`text-[10px] font-extrabold uppercase tracking-[0.2em] ${theme.inkSub}`}>
                      Player of the Month
                    </p>
                  )}
                </div>

                {/* Bottom Crest Stamp */}
                <div className="flex flex-col items-center justify-center pt-1.5">
                  <Icon className={`h-3.5 w-3.5 opacity-90 ${theme.statLabel}`} aria-hidden="true" />
                  <span className="mt-0.5 text-[8px] font-extrabold uppercase tracking-[0.28em] text-white/60">
                    Spark · {card.seasonYear}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  if (linkTo) {
    return (
      <Link
        to={linkTo}
        aria-label={`${displayTitle} - ${theme.label} (${card.monthLabel})`}
        className="block focus:outline-none focus-visible:scale-[1.02]"
      >
        {inner}
      </Link>
    );
  }
  return inner;
}
