import React, { useId } from "react";

/**
 * Bespoke static sporty crest badges for Team & Player Achievements.
 * Clean geometric SVG emblems — metallic bevels, obsidian cores, no gimmicky animations.
 */

const LOCKED = {
  outerA: "#64748b",
  outerB: "#334155",
  innerA: "#1e293b",
  innerB: "#0f172a",
  accent: "#94a3b8",
  glow: "rgba(15, 23, 42, 0.12)",
  ink: "#cbd5e1",
};

const TITLE_TIERS = {
  1: { outerA: "#fde68a", outerB: "#b45309", innerA: "#3b2307", innerB: "#0f0a04", accent: "#fbbf24", glow: "rgba(245, 158, 11, 0.36)", ink: "#fef3c7", ring: "#f59e0b" },
  2: { outerA: "#f1f5f9", outerB: "#64748b", innerA: "#1e293b", innerB: "#090d16", accent: "#e2e8f0", glow: "rgba(148, 163, 184, 0.32)", ink: "#f8fafc", ring: "#cbd5e1" },
  3: { outerA: "#fed7aa", outerB: "#9a3412", innerA: "#3b1506", innerB: "#110703", accent: "#fb923c", glow: "rgba(234, 88, 12, 0.32)", ink: "#ffedd5", ring: "#ea580c" },
  4: { outerA: "#fcd34d", outerB: "#78350f", innerA: "#27170d", innerB: "#0c0805", accent: "#d97706", glow: "rgba(180, 83, 9, 0.28)", ink: "#fde68a", ring: "#b45309" },
};

const TEAM_PALETTES = {
  best_team_month: {
    outerA: "#fef08a",
    outerB: "#c2410c",
    innerA: "#2e1605",
    innerB: "#0b0704",
    accent: "#fbbf24",
    glow: "rgba(245, 158, 11, 0.38)",
    ink: "#fef3c7",
  },
  first_win: {
    outerA: "#fdba74",
    outerB: "#be123c",
    innerA: "#2f0b12",
    innerB: "#0b0508",
    accent: "#fb923c",
    glow: "rgba(249, 115, 22, 0.34)",
    ink: "#ffedd5",
  },
  top_four: {
    outerA: "#fde047",
    outerB: "#1d4ed8",
    innerA: "#0f1e3d",
    innerB: "#060b18",
    accent: "#60a5fa",
    glow: "rgba(59, 130, 246, 0.34)",
    ink: "#dbeafe",
  },
};

export function TeamAchievementCrest({ badgeKey, unlocked = false, bestPosition = 1, size = 112, svgRef }) {
  const uid = useId().replace(/:/g, "");
  const p = !unlocked
    ? LOCKED
    : badgeKey === "title_won"
      ? TITLE_TIERS[bestPosition] || TITLE_TIERS[1]
      : TEAM_PALETTES[badgeKey] || TEAM_PALETTES.best_team_month;

  const dropStyle = {
    filter: unlocked ? `drop-shadow(0 10px 18px ${p.glow})` : "drop-shadow(0 4px 10px rgba(15,23,42,0.12))",
  };

  // 1. Best Team of the Month — Regal hexagonal crown crest
  if (badgeKey === "best_team_month") {
    return (
      <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 120 120" fill="none" style={dropStyle} aria-hidden="true">
        <defs>
          <linearGradient id={`g-out-${uid}`} x1="12" y1="6" x2="108" y2="114" gradientUnits="userSpaceOnUse">
            <stop stopColor={p.outerA} />
            <stop offset="0.5" stopColor={p.accent} />
            <stop offset="1" stopColor={p.outerB} />
          </linearGradient>
          <radialGradient id={`g-in-${uid}`} cx="50%" cy="32%" r="72%">
            <stop stopColor={p.innerA} />
            <stop offset="1" stopColor={p.innerB} />
          </radialGradient>
        </defs>
        {/* Side wing accents */}
        <path d="M18 42L6 48L14 60L8 72L20 75Z" fill={`url(#g-out-${uid})`} opacity={unlocked ? 0.9 : 0.35} />
        <path d="M102 42L114 48L106 60L112 72L100 75Z" fill={`url(#g-out-${uid})`} opacity={unlocked ? 0.9 : 0.35} />
        {/* Outer faceted hex shield */}
        <path d="M60 6L104 28V66C104 89 83 105 60 114C37 105 16 89 16 66V28L60 6Z" fill={`url(#g-out-${uid})`} />
        <path d="M60 13L97 32V65C97 84 79 98 60 106C41 98 23 84 23 65V32L60 13Z" fill={`url(#g-in-${uid})`} />
        {/* Subtle sunburst rays */}
        {unlocked && (
          <g stroke={p.accent} strokeOpacity="0.18" strokeWidth="2.5" strokeLinecap="round">
            <line x1="60" y1="22" x2="60" y2="34" />
            <line x1="36" y1="34" x2="43" y2="42" />
            <line x1="84" y1="34" x2="77" y2="42" />
          </g>
        )}
        {/* Inner trim */}
        <path d="M60 19L91 35V64C91 79 75 91 60 99C45 91 29 79 29 64V35L60 19Z" stroke={p.outerA} strokeOpacity={unlocked ? 0.35 : 0.18} strokeWidth="1.2" />
        {/* Crown emblem */}
        <path
          d="M36 66L32 45L47 55L60 36L73 55L88 45L84 66H36Z"
          fill={`url(#g-out-${uid})`}
          stroke={p.innerB}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <rect x="37" y="69" width="46" height="7" rx="2.5" fill={`url(#g-out-${uid})`} />
        {/* Center jewel */}
        <circle cx="60" cy="54" r="3.5" fill={p.innerB} stroke={p.ink} strokeWidth="1.2" />
        {/* Bottom chevron ribbon */}
        <path d="M44 83L60 91L76 83L72 88L60 94L48 88L44 83Z" fill={p.accent} opacity={unlocked ? 0.9 : 0.35} />
        {!unlocked && <LockOverlay x={60} y={84} />}
      </svg>
    );
  }

  // 2. Title Won — Championship Trophy Shield with laurels
  if (badgeKey === "title_won") {
    return (
      <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 120 120" fill="none" style={dropStyle} aria-hidden="true">
        <defs>
          <linearGradient id={`t-out-${uid}`} x1="16" y1="8" x2="104" y2="112" gradientUnits="userSpaceOnUse">
            <stop stopColor={p.outerA} />
            <stop offset="0.52" stopColor={p.accent} />
            <stop offset="1" stopColor={p.outerB} />
          </linearGradient>
          <radialGradient id={`t-in-${uid}`} cx="50%" cy="28%" r="76%">
            <stop stopColor={p.innerA} />
            <stop offset="1" stopColor={p.innerB} />
          </radialGradient>
        </defs>
        {/* Top crest crown tip */}
        <path d="M48 12L60 4L72 12L66 18H54L48 12Z" fill={`url(#t-out-${uid})`} />
        {/* Classic sports championship shield */}
        <path d="M22 20H98L102 58C102 85 82 104 60 114C38 104 18 85 18 58L22 20Z" fill={`url(#t-out-${uid})`} />
        <path d="M27.5 26H92.5L96 57.5C96 81 79 97.5 60 106.5C41 97.5 24 81 24 57.5L27.5 26Z" fill={`url(#t-in-${uid})`} />
        {/* Laurel arcs */}
        <path d="M35 76C29 66 30 50 38 40" stroke={p.accent} strokeOpacity={unlocked ? 0.55 : 0.25} strokeWidth="2.4" strokeLinecap="round" strokeDasharray="4 4" />
        <path d="M85 76C91 66 90 50 82 40" stroke={p.accent} strokeOpacity={unlocked ? 0.55 : 0.25} strokeWidth="2.4" strokeLinecap="round" strokeDasharray="4 4" />
        {/* Trophy Cup */}
        <path d="M45 36H75V50C75 60 68.5 67 60 67C51.5 67 45 60 45 50V36Z" fill={`url(#t-out-${uid})`} stroke={p.innerB} strokeWidth="1.2" />
        <path d="M45 40H37C37 49 40.5 54 46.5 54" stroke={`url(#t-out-${uid})`} strokeWidth="3.5" strokeLinecap="round" />
        <path d="M75 40H83C83 49 79.5 54 73.5 54" stroke={`url(#t-out-${uid})`} strokeWidth="3.5" strokeLinecap="round" />
        <rect x="57" y="66" width="6" height="11" fill={`url(#t-out-${uid})`} />
        <path d="M47 77H73L76 84H44L47 77Z" fill={`url(#t-out-${uid})`} />
        {/* Rank number engraved inside cup */}
        <text
          x="60"
          y="55.5"
          textAnchor="middle"
          fontSize="16"
          fontWeight="900"
          fontFamily="system-ui, -apple-system, sans-serif"
          fill={p.innerB}
        >
          {unlocked ? bestPosition : "★"}
        </text>
        {/* Bottom banner line */}
        <path d="M42 91H78" stroke={p.accent} strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
        {!unlocked && <LockOverlay x={60} y={88} />}
      </svg>
    );
  }

  // 3. First Win — Sharp Ignition Victory Diamond Crest
  if (badgeKey === "first_win") {
    return (
      <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 120 120" fill="none" style={dropStyle} aria-hidden="true">
        <defs>
          <linearGradient id={`w-out-${uid}`} x1="10" y1="10" x2="110" y2="110" gradientUnits="userSpaceOnUse">
            <stop stopColor={p.outerA} />
            <stop offset="0.5" stopColor={p.accent} />
            <stop offset="1" stopColor={p.outerB} />
          </linearGradient>
          <radialGradient id={`w-in-${uid}`} cx="50%" cy="35%" r="70%">
            <stop stopColor={p.innerA} />
            <stop offset="1" stopColor={p.innerB} />
          </radialGradient>
        </defs>
        {/* Diagonal speed bars */}
        <path d="M12 52L26 38L22 52L12 52Z" fill={p.accent} opacity={unlocked ? 0.85 : 0.25} />
        <path d="M108 52L94 38L98 52L108 52Z" fill={p.accent} opacity={unlocked ? 0.85 : 0.25} />
        {/* Outer pointed diamond shield */}
        <path d="M60 6L108 54L60 114L12 54L60 6Z" fill={`url(#w-out-${uid})`} />
        <path d="M60 15L99 54L60 104L21 54L60 15Z" fill={`url(#w-in-${uid})`} />
        {/* Inner tactical frame */}
        <path d="M60 22L91 54L60 96L29 54L60 22Z" stroke={p.outerA} strokeOpacity={unlocked ? 0.35 : 0.16} strokeWidth="1.2" />
        {/* Victory Lightning Spark + Cricket Ball Seam */}
        <path
          d="M64 31L42 61H58L54 88L79 54H62L64 31Z"
          fill={`url(#w-out-${uid})`}
          stroke={p.innerB}
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        {/* Crisp "1" notch top-center */}
        <circle cx="60" cy="18" r="3" fill={p.ink} opacity={unlocked ? 0.8 : 0.3} />
        {!unlocked && <LockOverlay x={60} y={88} />}
      </svg>
    );
  }

  // 4. Top 4 Entry — Octagonal Prize Pool Gate Crest
  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 120 120" fill="none" style={dropStyle} aria-hidden="true">
      <defs>
        <linearGradient id={`f-out-${uid}`} x1="16" y1="8" x2="104" y2="112" gradientUnits="userSpaceOnUse">
          <stop stopColor={p.outerA} />
          <stop offset="0.5" stopColor={p.accent} />
          <stop offset="1" stopColor={p.outerB} />
        </linearGradient>
        <radialGradient id={`f-in-${uid}`} cx="50%" cy="30%" r="72%">
          <stop stopColor={p.innerA} />
          <stop offset="1" stopColor={p.innerB} />
        </radialGradient>
      </defs>
      {/* Octagonal crest */}
      <path d="M38 10H82L106 34V74L82 106L60 114L38 106L14 74V34L38 10Z" fill={`url(#f-out-${uid})`} />
      <path d="M41 16H79L99 36V72L79 100L60 107L41 100L21 72V36L41 16Z" fill={`url(#f-in-${uid})`} />
      {/* Inner stadium ring */}
      <path d="M43 22H77L93 38V70L77 94L60 100L43 94L27 70V38L43 22Z" stroke={p.outerA} strokeOpacity={unlocked ? 0.35 : 0.18} strokeWidth="1.2" />
      {/* Upward double chevron gate */}
      <path d="M41 56L60 39L79 56" stroke={`url(#f-out-${uid})`} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M44 69L60 54L76 69" stroke={p.outerA} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" opacity={unlocked ? 0.85 : 0.4} />
      {/* Four glowing diamond pips representing Top 4 */}
      {[42, 54, 66, 78].map((cx) => (
        <path
          key={cx}
          d={`M${cx} 77L${cx + 4} 82L${cx} 87L${cx - 4} 82L${cx} 77Z`}
          fill={unlocked ? p.outerA : p.accent}
          opacity={unlocked ? 1 : 0.4}
        />
      ))}
      <text
        x="60"
        y="34"
        textAnchor="middle"
        fontSize="10"
        fontWeight="900"
        letterSpacing="1.6"
        fontFamily="system-ui, -apple-system, sans-serif"
        fill={p.ink}
      >
        TOP 4
      </text>
      {!unlocked && <LockOverlay x={60} y={88} />}
    </svg>
  );
}

function LockOverlay({ x, y }) {
  return (
    <g transform={`translate(${x - 9}, ${y - 9})`}>
      <circle cx="9" cy="9" r="10.5" fill="#0f172a" stroke="#64748b" strokeWidth="1.4" />
      <path d="M6 8.5V6.7C6 5.1 7.3 3.8 9 3.8C10.7 3.8 12 5.1 12 6.7V8.5" stroke="#cbd5e1" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="4.8" y="8.4" width="8.4" height="6.2" rx="1.6" fill="#cbd5e1" />
    </g>
  );
}

const POTM_RANKS = {
  bronze: { a: "#fed7aa", b: "#c26d35", c: "#7c3410", bg1: "#2a170c", bg2: "#100805", accent: "#e6a979", stars: 0 },
  silver: { a: "#f8fafc", b: "#94a3b8", c: "#475569", bg1: "#1e293b", bg2: "#0b1120", accent: "#cbd5e1", stars: 0 },
  gold: { a: "#fef08a", b: "#d97706", c: "#92400e", bg1: "#2c1b06", bg2: "#0d0803", accent: "#fde047", stars: 1 },
  royal: { a: "#e0f2fe", b: "#38bdf8", c: "#1d4ed8", bg1: "#111c3d", bg2: "#060b18", accent: "#fde68a", stars: 2 },
};

const PLAYER_PALETTES = {
  // Tier 2: Monthly Stars (shield crest — warm, elevated)
  best_batsman: { a: "#fef08a", b: "#d97706", c: "#9a3412", bg1: "#331a04", bg2: "#0d0804", accent: "#fbbf24" },
  best_bowler: { a: "#fde68a", b: "#ea580c", c: "#9f1239", bg1: "#320b12", bg2: "#0b0508", accent: "#fb923c" },
  best_allrounder: { a: "#fef08a", b: "#f59e0b", c: "#78350f", bg1: "#291806", bg2: "#0a0704", accent: "#fcd34d" },
  best_fielder: { a: "#fed7aa", b: "#f59e0b", c: "#b45309", bg1: "#261608", bg2: "#0b0805", accent: "#fbbf24" },
  // Tier 1: Tournament & Season Trophies (top-notch gold & royal obsidian)
  season_award: { a: "#fff7cc", b: "#eab308", c: "#92400e", bg1: "#1b2845", bg2: "#070c18", accent: "#fde047" },
  player_of_tournament: { a: "#fff9db", b: "#f59e0b", c: "#78350f", bg1: "#1d2647", bg2: "#050914", accent: "#fef08a" },
  player_of_season: { a: "#fff9db", b: "#f59e0b", c: "#78350f", bg1: "#1d2647", bg2: "#050914", accent: "#fef08a" },
  // Tier 3: Simple match milestones (clean circular medallions)
  three_sixes_row: { a: "#fed7aa", b: "#ea580c", c: "#9a3412", bg1: "#2c120a", bg2: "#100604", accent: "#fb923c" },
  hat_trick: { a: "#fecaca", b: "#dc2626", c: "#881337", bg1: "#2c0d16", bg2: "#100408", accent: "#fca5a5" },
  maiden_over: { a: "#a7f3d0", b: "#10b981", c: "#065f46", bg1: "#07261d", bg2: "#030f0c", accent: "#34d399" },
  fifty_runs: { a: "#fde68a", b: "#d97706", c: "#92400e", bg1: "#261907", bg2: "#0d0803", accent: "#fcd34d" },
  century_runs: { a: "#fef08a", b: "#eab308", c: "#a16207", bg1: "#2d2107", bg2: "#0e0a03", accent: "#fde047" },
  three_catches: { a: "#bae6fd", b: "#3b82f6", c: "#1e40af", bg1: "#0d2042", bg2: "#050b18", accent: "#60a5fa" },
  three_wickets: { a: "#fed7aa", b: "#ea580c", c: "#9a3412", bg1: "#29140a", bg2: "#0e0704", accent: "#fb923c" },
  five_wickets: { a: "#fecdd3", b: "#e11d48", c: "#881337", bg1: "#2d0b18", bg2: "#0c0408", accent: "#fb7185" },
  player_of_match: POTM_RANKS.bronze,
};

export function potmRankOf(count = 1) {
  if (count >= 10) return "royal";
  if (count >= 6) return "gold";
  if (count >= 3) return "silver";
  return "bronze";
}

/**
 * 3-Tier Player Achievement Crest:
 * - Tier 1 (season_award / tournament trophy): Top-notch royal laurel-wreath crown crest + sculpted cup.
 * - Tier 2 (monthly_star): Elevated faceted shield crest with metallic bevel rim.
 * - Tier 3 (milestone): Clean, understated circular medallion (evolves Bronze -> Silver -> Gold -> Royal for POTM).
 */
export function PlayerAchievementCrest({ category, source, rank, count = 1, size = 48, svgRef }) {
  const uid = useId().replace(/:/g, "");
  const isTrophy = source === "season_award";
  const isMonthly = source === "monthly_star";
  const isApexTrophy = isTrophy && (category === "player_of_tournament" || category === "player_of_season");
  const resolvedRank = category === "player_of_match" ? rank || potmRankOf(count) : null;

  const pal = isTrophy
    ? PLAYER_PALETTES[category] || PLAYER_PALETTES.season_award
    : category === "player_of_match"
      ? POTM_RANKS[resolvedRank] || POTM_RANKS.bronze
      : PLAYER_PALETTES[category] || PLAYER_PALETTES.best_batsman;

  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true" className="shrink-0">
      <defs>
        <linearGradient id={`p-out-${uid}`} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
          <stop stopColor={pal.a} />
          <stop offset="0.45" stopColor={pal.b} />
          <stop offset="1" stopColor={pal.c} />
        </linearGradient>
        <radialGradient id={`p-in-${uid}`} cx="50%" cy="28%" r="74%">
          <stop stopColor={pal.bg1} />
          <stop offset="1" stopColor={pal.bg2} />
        </radialGradient>
        <linearGradient id={`p-shine-${uid}`} x1="12" y1="8" x2="48" y2="44" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.24" />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>

      {isTrophy ? (
        /* ---------- TIER 1: TOP-NOTCH ROYAL LAUREL-WREATH TROPHY CREST ---------- */
        <>
          {/* Outer faceted royal frame */}
          <path
            d="M32 2L56 12L60 33C60 47.5 46.5 57.5 32 62C17.5 57.5 4 47.5 4 33L8 12L32 2Z"
            fill={`url(#p-out-${uid})`}
          />
          <path
            d="M32 6.2L52.2 14.8L55.6 32.8C55.6 45 44.2 53.6 32 57.6C19.8 53.6 8.4 45 8.4 32.8L11.8 14.8L32 6.2Z"
            fill={`url(#p-in-${uid})`}
          />
          {/* Subtle inner gold filigree border */}
          <path
            d="M32 9.2L49.4 16.6L52.4 32.5C52.4 43 42.4 50.6 32 54.1C21.6 50.6 11.6 43 11.6 32.5L14.6 16.6L32 9.2Z"
            stroke={pal.a}
            strokeOpacity="0.32"
            strokeWidth="1"
          />
          {/* Specular top-left sheen */}
          <path
            d="M32 6.2L52.2 14.8L44 36L11.8 14.8L32 6.2Z"
            fill={`url(#p-shine-${uid})`}
          />
          {/* Crown peak above cup */}
          <path
            d={isApexTrophy ? "M22 18L26.5 11.5L32 15.5L37.5 11.5L42 18H22Z" : "M25 18L28.5 13L32 16L35.5 13L39 18H25Z"}
            fill={`url(#p-out-${uid})`}
          />
          {isApexTrophy && <circle cx="32" cy="11.5" r="2.2" fill="#fffdf0" />}
          {/* Twin golden laurel branches */}
          <path
            d="M17.5 42C14.8 36 15.2 28.5 18.8 23.5M18 39L14.5 37.5M16.8 33.5L13.5 31.8M17.6 28L14.8 26.2"
            stroke={pal.a}
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.9"
          />
          <path
            d="M46.5 42C49.2 36 48.8 28.5 45.2 23.5M46 39L49.5 37.5M47.2 33.5L50.5 31.8M46.4 28L49.2 26.2"
            stroke={pal.a}
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.9"
          />
          {/* Sculpted Championship Cup */}
          <path
            d="M23.5 21H40.5V29C40.5 34.4 36.7 38.6 32 38.6C27.3 38.6 23.5 34.4 23.5 29V21Z"
            fill={`url(#p-out-${uid})`}
          />
          {/* Cup handles */}
          <path d="M23.5 23.5H20.5C20.5 28 21.8 30.8 24.4 31.8" stroke={pal.a} strokeWidth="1.8" strokeLinecap="round" />
          <path d="M40.5 23.5H43.5C43.5 28 42.2 30.8 39.6 31.8" stroke={pal.a} strokeWidth="1.8" strokeLinecap="round" />
          <rect x="30" y="38.2" width="4" height="5.5" fill={`url(#p-out-${uid})`} />
          <rect x="24.5" y="43.5" width="15" height="3.8" rx="1.6" fill={`url(#p-out-${uid})`} />
          {/* Star jewel inside cup */}
          <path d="M32 24.6L33.4 27.6L36.7 28L34.3 30.2L34.9 33.4L32 31.8L29.1 33.4L29.7 30.2L27.3 28L30.6 27.6L32 24.6Z" fill={pal.bg2} />
          {/* Three prestige stars along bottom curve */}
          <circle cx="26.5" cy="50.5" r="1.4" fill={pal.accent} />
          <circle cx="32" cy="52" r="1.8" fill="#fffdf0" />
          <circle cx="37.5" cy="50.5" r="1.4" fill={pal.accent} />
        </>
      ) : isMonthly ? (
        /* ---------- TIER 2: ELEVATED POINTED SHIELD (MONTHLY STARS) ---------- */
        <>
          <path d="M32 3L55 14V34C55 47 44 56 32 61C20 56 9 47 9 34V14L32 3Z" fill={`url(#p-out-${uid})`} />
          <path d="M32 7.5L50.5 16.5V33.5C50.5 44.2 41.5 51.8 32 56.2C22.5 51.8 13.5 44.2 13.5 33.5V16.5L32 7.5Z" fill={`url(#p-in-${uid})`} />
          <path d="M32 10.2L48 18V33C48 42.3 40.3 49 32 53C23.7 49 16 42.3 16 33V18L32 10.2Z" stroke={pal.a} strokeOpacity="0.28" strokeWidth="1" />
          <path d="M32 7.5L50.5 16.5L34 32L13.5 16.5L32 7.5Z" fill={`url(#p-shine-${uid})`} />
        </>
      ) : (
        /* ---------- TIER 3: SIMPLE CLEAN CIRCULAR MEDALLION (MATCH BADGES) ---------- */
        <>
          <circle cx="32" cy="32" r="26" fill={`url(#p-out-${uid})`} />
          <circle cx="32" cy="32" r="22.2" fill={`url(#p-in-${uid})`} />
          <circle cx="32" cy="32" r="20" stroke={pal.a} strokeOpacity={resolvedRank === "royal" ? 0.55 : 0.22} strokeWidth="1" />
        </>
      )}

      {isTrophy ? null : category === "three_sixes_row" ? (
        <>
          <text x="32" y="34" textAnchor="middle" fontSize="13.5" fontWeight="900" fontFamily="system-ui, sans-serif" fill={pal.a}>6·6·6</text>
          <text x="32" y="45.5" textAnchor="middle" fontSize="6.5" fontWeight="800" letterSpacing="1" fontFamily="system-ui, sans-serif" fill={pal.accent}>ROW</text>
        </>
      ) : category === "hat_trick" ? (
        <>
          <rect x="24" y="21" width="3" height="19" rx="1" fill={`url(#p-out-${uid})`} />
          <rect x="30.5" y="18.5" width="3" height="21.5" rx="1" fill={`url(#p-out-${uid})`} />
          <rect x="37" y="21" width="3" height="19" rx="1" fill={`url(#p-out-${uid})`} />
          <path d="M22 18L30 15.5M34 15.5L42 18" stroke={pal.a} strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="25.5" cy="44.5" r="2" fill={pal.accent} />
          <circle cx="32" cy="44.5" r="2" fill={pal.a} />
          <circle cx="38.5" cy="44.5" r="2" fill={pal.accent} />
        </>
      ) : category === "maiden_over" ? (
        <>
          <circle cx="32" cy="30" r="10.5" stroke={`url(#p-out-${uid})`} strokeWidth="3.4" />
          <text x="32" y="35.2" textAnchor="middle" fontSize="14.5" fontWeight="900" fontFamily="system-ui, sans-serif" fill={pal.a}>0</text>
          <text x="32" y="47.5" textAnchor="middle" fontSize="6.2" fontWeight="800" letterSpacing="0.9" fontFamily="system-ui, sans-serif" fill={pal.accent}>MDN</text>
        </>
      ) : category === "fifty_runs" ? (
        <>
          <text x="32" y="35.5" textAnchor="middle" fontSize="20.5" fontWeight="900" fontFamily="system-ui, sans-serif" fill={`url(#p-out-${uid})`}>50</text>
          <text x="32" y="46.5" textAnchor="middle" fontSize="6.2" fontWeight="800" letterSpacing="1" fontFamily="system-ui, sans-serif" fill={pal.accent}>RUNS</text>
        </>
      ) : category === "century_runs" ? (
        <>
          <text x="32" y="35.5" textAnchor="middle" fontSize="17" fontWeight="900" fontFamily="system-ui, sans-serif" fill={`url(#p-out-${uid})`}>100</text>
          <text x="32" y="46.5" textAnchor="middle" fontSize="6.2" fontWeight="800" letterSpacing="1" fontFamily="system-ui, sans-serif" fill={pal.accent}>TON</text>
        </>
      ) : category === "three_catches" ? (
        <>
          <circle cx="32" cy="24" r="4.5" fill={`url(#p-out-${uid})`} />
          <path d="M22.5 32.5C25.5 37 38.5 37 41.5 32.5" stroke={pal.a} strokeWidth="2.8" strokeLinecap="round" />
          <text x="32" y="46.5" textAnchor="middle" fontSize="8" fontWeight="900" letterSpacing="0.5" fontFamily="system-ui, sans-serif" fill={pal.a}>3+ C</text>
        </>
      ) : category === "five_wickets" ? (
        <>
          <text x="32" y="36" textAnchor="middle" fontSize="19.5" fontWeight="900" fontFamily="system-ui, sans-serif" fill={`url(#p-out-${uid})`}>5W</text>
          <text x="32" y="46.8" textAnchor="middle" fontSize="6.2" fontWeight="800" letterSpacing="0.9" fontFamily="system-ui, sans-serif" fill={pal.accent}>HAUL</text>
        </>
      ) : category === "three_wickets" ? (
        <>
          <text x="32" y="36" textAnchor="middle" fontSize="19.5" fontWeight="900" fontFamily="system-ui, sans-serif" fill={`url(#p-out-${uid})`}>3W</text>
          <text x="32" y="46.8" textAnchor="middle" fontSize="6.2" fontWeight="800" letterSpacing="0.9" fontFamily="system-ui, sans-serif" fill={pal.accent}>HAUL</text>
        </>
      ) : category === "player_of_match" ? (
        <>
          {pal.stars === 1 && <circle cx="32" cy="14.5" r="2" fill={pal.accent} />}
          {pal.stars === 2 && (
            <>
              <circle cx="26.5" cy="15.5" r="1.8" fill={pal.accent} />
              <circle cx="37.5" cy="15.5" r="1.8" fill={pal.accent} />
            </>
          )}
          <path d="M32 18L36 26.8L45.5 28L38.4 34.4L40.3 43.8L32 39.1L23.7 43.8L25.6 34.4L18.5 28L28 26.8L32 18Z" fill={`url(#p-out-${uid})`} />
          <text x="32" y="34.5" textAnchor="middle" fontSize="6.8" fontWeight="900" fontFamily="system-ui, sans-serif" fill={pal.bg2}>MVP</text>
        </>
      ) : category === "best_batsman" ? (
        <>
          <path d="M39 17L45 23L29 41L23 35L39 17Z" fill={`url(#p-out-${uid})`} />
          <rect x="19" y="38.5" width="4.5" height="9" rx="1.8" transform="rotate(-42 19 38.5)" fill={pal.a} />
          <circle cx="43" cy="39" r="3.5" fill={pal.accent} />
        </>
      ) : category === "best_bowler" ? (
        <>
          <rect x="24" y="21" width="3" height="23" rx="1" fill={`url(#p-out-${uid})`} />
          <rect x="30.5" y="19" width="3" height="25" rx="1" fill={`url(#p-out-${uid})`} />
          <rect x="37" y="21" width="3" height="23" rx="1" fill={`url(#p-out-${uid})`} />
          <rect x="23" y="18.5" width="18" height="2.4" rx="1" fill={pal.a} />
          <circle cx="41" cy="36" r="4.2" fill={pal.accent} stroke={pal.bg2} strokeWidth="1.2" />
        </>
      ) : category === "best_fielder" ? (
        <>
          <path d="M32 16L36 26L46 28L38 35L40 45L32 40L24 45L26 35L18 28L28 26L32 16Z" fill={`url(#p-out-${uid})`} />
          <circle cx="32" cy="31" r="4" fill={pal.bg2} stroke={pal.a} strokeWidth="1.5" />
        </>
      ) : (
        <>
          <path d="M32 15L36.5 27L48 31.5L36.5 36L32 48L27.5 36L16 31.5L27.5 27L32 15Z" fill={`url(#p-out-${uid})`} />
          <circle cx="32" cy="31.5" r="3.5" fill={pal.bg2} />
        </>
      )}
    </svg>
  );
}
