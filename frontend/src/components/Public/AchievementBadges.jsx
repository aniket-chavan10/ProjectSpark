// Global cached unlocked-badge strips for players and teams.
// Loads GET /api/public/achievements/summary ONCE per session (60s TTL) and renders
// crisp miniature sporty SVG crests with hover (desktop) / tap (mobile) popovers.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LuAward } from "react-icons/lu";
import { publicApi } from "../../api/sparkApi";
import { PlayerAchievementCrest, TeamAchievementCrest } from "../AdminDashboard/AchievementBadge";

const CACHE_TTL = 60_000;
let cacheData = null;
let cacheAt = 0;
let inflight = null;
const listeners = new Set();

function loadSummary() {
  const now = Date.now();
  if (cacheData && now - cacheAt < CACHE_TTL) return Promise.resolve(cacheData);
  if (!inflight) {
    inflight = publicApi
      .achievementsSummary()
      .then((res) => {
        cacheData = {
          teams: (res && res.teams) || {},
          players: (res && res.players) || {},
        };
        cacheAt = Date.now();
        listeners.forEach((fn) => fn(cacheData));
        return cacheData;
      })
      .catch(() => {
        if (!cacheData) cacheData = { teams: {}, players: {} };
        return cacheData;
      })
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}

export function useAchievementsSummary() {
  const [data, setData] = useState(cacheData);
  useEffect(() => {
    const handler = (next) => setData(next);
    listeners.add(handler);
    loadSummary().then((next) => setData(next));
    return () => {
      listeners.delete(handler);
    };
  }, []);
  return data;
}

export function usePlayerBadges(playerId) {
  const data = useAchievementsSummary();
  return data && playerId ? data.players[Number(playerId)] || [] : [];
}

export function useTeamBadges(teamId) {
  const data = useAchievementsSummary();
  return data && teamId ? data.teams[Number(teamId)] || [] : [];
}

const SOURCE_TAG = {
  season_award: "Trophy",
  monthly_star: "Monthly",
  milestone: "Match",
};

const TIER_ROW_CLS = {
  1: "border-[#d4af57]/55 bg-gradient-to-r from-[#d4af57]/15 to-white/[0.06]",
  2: "border-amber-400/25 bg-white/[0.07]",
  3: "border-white/10 bg-white/[0.04]",
};

function BadgePopoverRow({ badges, kind, heading, size = 20, maxVisible = 3, compact = false, className = "" }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, placement: "top" });
  const wrapRef = useRef(null);
  const popRef = useRef(null);
  const closeTimer = useRef(null);

  const place = () => {
    if (!wrapRef.current) return;
    const r = wrapRef.current.getBoundingClientRect();
    const popWidth = 248;
    const vw = window.innerWidth;
    const left = Math.min(Math.max(12, r.left + r.width / 2 - popWidth / 2), vw - popWidth - 12);
    if (r.top > 150) {
      setPos({ top: r.top - 8, left, placement: "top" });
    } else {
      setPos({ top: r.bottom + 8, left, placement: "bottom" });
    }
  };

  useEffect(() => {
    if (!open) return undefined;
    place();
    const onOutside = (e) => {
      if (
        wrapRef.current &&
        !wrapRef.current.contains(e.target) &&
        popRef.current &&
        !popRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScroll = (e) => {
      // Allow scrolling inside the popover itself without closing it
      if (popRef.current && (e.target === popRef.current || popRef.current.contains(e.target))) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  if (!badges || badges.length === 0) return null;

  const visible = compact ? badges.slice(0, 1) : badges.slice(0, maxVisible);
  const overflow = compact ? 0 : badges.length - visible.length;
  const showCompactCount = compact && badges.length > 1;

  const showHover = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    place();
    setOpen(true);
  };
  const hideHover = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 140);
  };

  const onClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen((prev) => {
      if (!prev) place();
      return !prev;
    });
  };

  return (
    <>
      <button
        ref={wrapRef}
        type="button"
        onClick={onClick}
        onMouseEnter={showHover}
        onMouseLeave={hideHover}
        aria-label={`${heading}: ${badges.map((b) => b.label).join(", ")}`}
        aria-expanded={open}
        className={`inline-flex shrink-0 items-center gap-0.5 align-middle focus:outline-none ${compact ? "flex-nowrap" : "flex-wrap"} ${className}`}
      >
        {visible.map((b) => (
          <span key={b.key} className="relative inline-flex shrink-0 transition-transform hover:scale-110">
            {kind === "team" ? (
              <TeamAchievementCrest
                badgeKey={b.key}
                unlocked
                bestPosition={b.bestPosition || 1}
                size={size}
              />
            ) : (
              <PlayerAchievementCrest
                category={b.key}
                source={b.source}
                rank={b.rank}
                count={b.count || 1}
                size={size}
              />
            )}
            {showCompactCount ? (
              <span
                aria-hidden="true"
                className="absolute -right-1 -top-1 flex h-3.5 min-w-[0.875rem] items-center justify-center rounded-full bg-amber-400 px-0.5 text-[8px] font-black leading-none text-slate-950 ring-1 ring-white"
              >
                {badges.length}
              </span>
            ) : (
              b.count > 1 &&
              size >= 24 && (
                <span className="absolute -right-1 -top-1 flex h-3.5 min-w-[0.875rem] items-center justify-center rounded-full bg-slate-950 px-0.5 text-[7.5px] font-black leading-none text-amber-300 ring-1 ring-white">
                  {b.count}
                </span>
              )
            )}
          </span>
        ))}
        {overflow > 0 && (
          <span className="inline-flex h-[18px] items-center rounded-full bg-slate-900 px-1.5 text-[9.5px] font-extrabold leading-none text-amber-300 ring-1 ring-amber-400/30">
            +{overflow}
          </span>
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={popRef}
            role="tooltip"
            onMouseEnter={showHover}
            onMouseLeave={hideHover}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
            }}
            style={{
              position: "fixed",
              top: pos.top,
              left: pos.left,
              width: 248,
              transform: pos.placement === "top" ? "translateY(-100%)" : "none",
              zIndex: 9999,
            }}
            className="max-h-[60vh] overflow-y-auto overscroll-contain rounded-xl border border-amber-400/35 bg-[#0b1020] p-3 text-left text-white shadow-2xl ring-1 ring-white/10"
          >
            <p className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-amber-300">
              <LuAward className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              {heading} ({badges.length})
            </p>
            <ul className="space-y-1.5">
              {badges.map((b) => (
                <li
                  key={b.key}
                  className={`flex items-center gap-2.5 rounded-lg border px-2 py-1.5 ${
                    kind === "player" ? TIER_ROW_CLS[b.tier] || TIER_ROW_CLS[3] : "border-white/10 bg-white/[0.06]"
                  }`}
                >
                  {kind === "team" ? (
                    <TeamAchievementCrest
                      badgeKey={b.key}
                      unlocked
                      bestPosition={b.bestPosition || 1}
                      size={28}
                    />
                  ) : (
                    <PlayerAchievementCrest
                      category={b.key}
                      source={b.source}
                      rank={b.rank}
                      count={b.count || 1}
                      size={b.tier === 1 ? 32 : 26}
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold leading-tight text-white">
                      {b.label}
                      {b.count > 1 && <span className="ml-1 text-amber-300">×{b.count}</span>}
                    </p>
                    <p className="mt-0.5 truncate text-[10px] text-slate-300">
                      {kind === "player" && SOURCE_TAG[b.source]
                        ? `${SOURCE_TAG[b.source]}${b.detail ? ` · ${b.detail}` : ""}`
                        : b.detail || "Unlocked"}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>,
          document.body
        )}
    </>
  );
}

/** Unlocked badges strip for a player (Monthly Stars, Milestones & Season Awards). */
export function PlayerBadgesStrip({ playerId, size = 20, maxVisible = 3, compact = false, className = "" }) {
  const badges = usePlayerBadges(playerId);
  return (
    <BadgePopoverRow
      badges={badges}
      kind="player"
      heading="Player Badges"
      size={size}
      maxVisible={maxVisible}
      compact={compact}
      className={className}
    />
  );
}

/** Unlocked badges strip for a team (strictly the 4 team badges). */
export function TeamBadgesStrip({ teamId, size = 20, maxVisible = 4, compact = false, className = "" }) {
  const badges = useTeamBadges(teamId);
  return (
    <BadgePopoverRow
      badges={badges}
      kind="team"
      heading="Team Badges"
      size={size}
      maxVisible={maxVisible}
      compact={compact}
      className={className}
    />
  );
}
