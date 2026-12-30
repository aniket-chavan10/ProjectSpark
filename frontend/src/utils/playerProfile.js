// Shared labels and formatting helpers for public cricket player profiles.

export const ROLE_LABEL = {
  batsman: "Batsman",
  bowler: "Bowler",
  all_rounder: "All-rounder",
  wicket_keeper: "Wicket-keeper",
};

export const ROLE_BADGE = {
  batsman: "bg-orange-50 text-orange-700 ring-orange-200/80",
  bowler: "bg-sky-50 text-sky-700 ring-sky-200/80",
  all_rounder: "bg-violet-50 text-violet-700 ring-violet-200/80",
  wicket_keeper: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
};

export const ROLE_BADGE_DARK = {
  batsman: "bg-orange-500/20 text-orange-200 ring-orange-400/40",
  bowler: "bg-sky-500/20 text-sky-200 ring-sky-400/40",
  all_rounder: "bg-violet-500/20 text-violet-200 ring-violet-400/40",
  wicket_keeper: "bg-emerald-500/20 text-emerald-200 ring-emerald-400/40",
};

export const ROLE_ACCENT_BAR = {
  batsman: "from-orange-500 to-spark-500",
  bowler: "from-sky-500 to-indigo-500",
  all_rounder: "from-violet-500 to-fuchsia-500",
  wicket_keeper: "from-emerald-500 to-teal-500",
};

export const ROLE_FILTERS = [
  { id: "all", label: "All players" },
  { id: "batsman", label: "Batsmen" },
  { id: "bowler", label: "Bowlers" },
  { id: "all_rounder", label: "All-rounders" },
  { id: "wicket_keeper", label: "Keepers" },
];

export const BAT_STYLE_LABEL = {
  right_hand: "Right-handed",
  left_hand: "Left-handed",
};

export const BAT_STYLE_SHORT = {
  right_hand: "RHB",
  left_hand: "LHB",
};

export const BOWL_ARM_LABEL = {
  right_arm: "Right-arm",
  left_arm: "Left-arm",
};

export const BOWL_STYLE_LABEL = {
  fast: "fast",
  medium_fast: "medium-fast",
  medium: "medium",
  off_spin: "off spin",
  leg_spin: "leg spin",
  slow_orthodox: "orthodox spin",
  chinaman: "wrist spin",
};

export const BOWL_STYLE_TITLE = {
  fast: "Fast",
  medium_fast: "Medium-fast",
  medium: "Medium",
  off_spin: "Off spin",
  leg_spin: "Leg spin",
  slow_orthodox: "Orthodox spin",
  chinaman: "Wrist spin",
};

export const BAT_POS_LABEL = {
  opener: "Opener",
  top_order: "Top order",
  middle_order: "Middle order",
  finisher: "Finisher",
  lower_order: "Lower order",
};

/** "right_arm" + "off_spin" -> "Right-arm off spin" */
export function formatBowlingStyle(arm, style) {
  const armText = BOWL_ARM_LABEL[arm] || "";
  const styleText = BOWL_STYLE_LABEL[style] || "";
  if (armText && styleText) return `${armText} ${styleText}`;
  if (armText) return armText;
  if (styleText) return BOWL_STYLE_TITLE[style] || styleText;
  return null;
}

/** Normalized role key for filtering (falls back to stats-derived role when not set on form). */
export function roleKeyOf(p) {
  if (p.playingRole && ROLE_LABEL[p.playingRole]) return p.playingRole;
  const fallback = String(p.stats?.derivedRole || p.role || "").toLowerCase();
  if (fallback.includes("keeper")) return "wicket_keeper";
  if (fallback.includes("all-rounder") || fallback.includes("allrounder")) return "all_rounder";
  if (fallback.includes("bowl")) return "bowler";
  if (fallback.includes("bat")) return "batsman";
  return null;
}

export function formatRole(playingRole, fallback) {
  if (playingRole && ROLE_LABEL[playingRole]) return ROLE_LABEL[playingRole];
  if (fallback && fallback !== "Player") return fallback;
  return null;
}
