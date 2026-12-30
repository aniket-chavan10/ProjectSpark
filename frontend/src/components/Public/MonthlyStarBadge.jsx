// Uniform, bespoke Spark Crest emblem shown wherever a Monthly Star winner's name appears.
// Same iconic dark-core / gold-bevel mini shield for all 4 categories (Best Batsman, Bowler, All-Rounder, Fielder).
// Hovering (desktop) or clicking/tapping (mobile) opens a popover showing which award(s) the player holds.
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LuSparkles } from "react-icons/lu";
import { publicApi } from "../../api/sparkApi";

// Module-level cache: loads once per session regardless of how many rows render badges.
let cacheData = null;
let inflight = null;
const listeners = new Set();

function loadStarData() {
  if (cacheData) return Promise.resolve(cacheData);
  if (!inflight) {
    inflight = publicApi
      .monthlyCards()
      .then((res) => {
        const players = {};
        const teams = {};
        ((res && res.cards) || []).forEach((c) => {
          const entry = {
            id: c.id,
            category: c.category,
            categoryLabel: c.categoryLabel,
            monthLabel: c.monthLabel,
            statLine: c.statLine,
          };
          if (c.category === "best_team" || c.isTeam) {
            const tid = Number(c.teamId);
            if (tid) (teams[tid] ||= []).push(entry);
          } else {
            const pid = Number(c.playerId);
            if (pid) (players[pid] ||= []).push(entry);
          }
        });
        cacheData = { players, teams };
        listeners.forEach((fn) => fn(cacheData));
        return cacheData;
      })
      .catch(() => {
        cacheData = { players: {}, teams: {} };
        return cacheData;
      });
  }
  return inflight;
}

function useStarData() {
  const [data, setData] = useState(cacheData);
  useEffect(() => {
    if (cacheData) {
      setData(cacheData);
      return undefined;
    }
    const handler = (next) => setData(next);
    listeners.add(handler);
    loadStarData();
    return () => {
      listeners.delete(handler);
    };
  }, []);
  return data;
}

export function useMonthlyStarMap() {
  const data = useStarData();
  return data ? data.players : null;
}

export function useMonthlyTeamStarMap() {
  const data = useStarData();
  return data ? data.teams : null;
}

/** Custom Spark Crest SVG — notched metallic gold shield with obsidian jewel core & 4-point spark star. */
function SparkCrestIcon({ className = "" }) {
  const uid = useId().replace(/:/g, "");
  const rimId = `sc-rim-${uid}`;
  const coreId = `sc-core-${uid}`;
  const sparkId = `sc-spark-${uid}`;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={rimId} x1="2" y1="1" x2="22" y2="23" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fff7c2" />
          <stop offset="32%" stopColor="#fbbf24" />
          <stop offset="65%" stopColor="#b45309" />
          <stop offset="100%" stopColor="#fde68a" />
        </linearGradient>
        <linearGradient id={coreId} x1="12" y1="3" x2="12" y2="21" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e1b3a" />
          <stop offset="55%" stopColor="#0b1020" />
          <stop offset="100%" stopColor="#1c1208" />
        </linearGradient>
        <linearGradient id={sparkId} x1="12" y1="5" x2="12" y2="18" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="40%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
      </defs>

      {/* Outer beveled crest shield */}
      <path
        d="M12 1L16.2 2.8L20.5 3.4L21.8 6.4L21.4 14.4C21.2 17.5 18.8 20.1 15.3 21.8L12 23.3L8.7 21.8C5.2 20.1 2.8 17.5 2.6 14.4L2.2 6.4L3.5 3.4L7.8 2.8L12 1Z"
        fill={`url(#${rimId})`}
      />

      {/* High-contrast obsidian inner jewel shield */}
      <path
        d="M12 3.1L15.4 4.6L18.8 5.1L19.7 7.1L19.4 13.8C19.2 16.2 17.4 18.3 14.6 19.7L12 20.9L9.4 19.7C6.6 18.3 4.8 16.2 4.6 13.8L4.3 7.1L5.2 5.1L8.6 4.6L12 3.1Z"
        fill={`url(#${coreId})`}
      />

      {/* Subtle gold inner top chevron hairline */}
      <path
        d="M6.4 6.5L12 4.6L17.6 6.5"
        stroke="#fde68a"
        strokeOpacity="0.45"
        strokeWidth="0.7"
        strokeLinecap="round"
      />

      {/* Signature 4-point Spark star */}
      <path
        d="M12 6.1L13.45 10.55L17.9 12L13.45 13.45L12 17.9L10.55 13.45L6.1 12L10.55 10.55L12 6.1Z"
        fill={`url(#${sparkId})`}
      />

      {/* Bright core glint */}
      <circle cx="12" cy="12" r="1.25" fill="#fffdf0" />
    </svg>
  );
}

function CrestBadge({ awards, heading = "Star of the Month", size = "sm", className = "" }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0, placement: "top" });
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const closeTimer = useRef(null);

  const place = () => {
    if (!btnRef.current) return;
    const r = btnRef.current.getBoundingClientRect();
    const popWidth = 228;
    const vw = window.innerWidth;
    const left = Math.min(Math.max(12, r.left + r.width / 2 - popWidth / 2), vw - popWidth - 12);
    const spaceAbove = r.top;
    if (spaceAbove > 110) {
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
        btnRef.current &&
        !btnRef.current.contains(e.target) &&
        popRef.current &&
        !popRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onScroll = () => setOpen(false);
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [open]);

  if (!awards || awards.length === 0) return null;

  const summary = awards.map((a) => `${a.categoryLabel} (${a.monthLabel})`).join(", ");
  const dims = size === "md" ? "h-7 w-7" : "h-[19px] w-[19px]";
  const multi = awards.length > 1;

  const showHover = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    place();
    setOpen(true);
  };
  const hideHover = () => {
    closeTimer.current = setTimeout(() => setOpen(false), 120);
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
        ref={btnRef}
        type="button"
        onClick={onClick}
        onMouseEnter={showHover}
        onMouseLeave={hideHover}
        aria-label={`${heading}: ${summary}`}
        aria-expanded={open}
        className={`relative inline-flex shrink-0 items-center justify-center align-middle transition-transform duration-150 hover:scale-110 focus:outline-none focus-visible:scale-110 ${className}`}
        style={{ filter: "drop-shadow(0 2px 5px rgba(217, 119, 6, 0.45))" }}
      >
        <SparkCrestIcon className={dims} />
        {multi && (
          <span
            aria-hidden="true"
            className="absolute -right-1 -top-1 flex h-3.5 min-w-[0.875rem] items-center justify-center rounded-full bg-amber-400 px-0.5 text-[8px] font-black leading-none text-slate-950 ring-1 ring-white"
          >
            {awards.length}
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
              width: 228,
              transform: pos.placement === "top" ? "translateY(-100%)" : "none",
              zIndex: 9999,
            }}
            className="rounded-xl border border-amber-400/35 bg-[#0b1020] p-3 text-left text-white shadow-2xl ring-1 ring-white/10"
          >
            <p className="mb-2 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-amber-300">
              <LuSparkles className="h-3 w-3 text-amber-300" aria-hidden="true" />
              {heading}
            </p>
            <ul className="space-y-1.5">
              {awards.map((a) => (
                <li
                  key={a.id}
                  className="rounded-lg border border-amber-400/15 bg-white/[0.06] px-2.5 py-1.5"
                >
                  <p className="text-xs font-bold leading-tight text-white">{a.categoryLabel}</p>
                  <p className="mt-0.5 text-[10.5px] font-semibold text-amber-300/90">{a.monthLabel}</p>
                  {a.statLine && (
                    <p className="mt-0.5 text-[10px] leading-snug text-slate-300">{a.statLine}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>,
          document.body
        )}
    </>
  );
}

import { PlayerBadgesStrip, TeamBadgesStrip } from "./AchievementBadges";

/** Unlocked sporty badges for a player (Monthly Stars, Milestones & Season Awards). */
export default function MonthlyStarBadge({ playerId, size = "sm", className = "", maxVisible = 3, compact = false }) {
  const px = size === "lg" ? 30 : size === "md" ? 26 : 19;
  return <PlayerBadgesStrip playerId={playerId} size={px} maxVisible={maxVisible} compact={compact} className={className} />;
}

/** Unlocked sporty badges for a team (strictly the 4 team badges). */
export function TeamStarBadge({ teamId, size = "sm", className = "", maxVisible = 4, compact = false }) {
  const px = size === "lg" ? 32 : size === "md" ? 26 : 19;
  return <TeamBadgesStrip teamId={teamId} size={px} maxVisible={maxVisible} compact={compact} className={className} />;
}
