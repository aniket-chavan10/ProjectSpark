import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { LuArrowLeft, LuArrowUp, LuCalendar, LuChevronRight, LuCrown, LuDownload, LuInstagram, LuMapPin, LuMaximize2, LuShield, LuTrophy, LuX } from "react-icons/lu";
import { fileUrl, publicApi, shortDate } from "../../api/sparkApi";
import { Empty, ErrorBox, Loading, PlayerPhoto, PublicLayout, Section, TeamLogo, TeamName, useLoad } from "../../components/Public/ui";
import MonthlySpecialCard, { MonthlyCardBadge } from "../../components/Public/MonthlySpecialCard";
import { usePlayerBadges } from "../../components/Public/AchievementBadges";
import ShareProfileButton from "../../components/Public/ShareProfileButton";
import { PlayerAchievementCrest } from "../../components/AdminDashboard/AchievementBadge";
import {
  downloadBlob,
  generateMonthlyCardStoryBlob,
  generatePlayerCardStoryBlob,
  shareOrDownloadStory,
  slugifyFilename,
} from "../../utils/storyShare";
import {
  BAT_POS_LABEL,
  BAT_STYLE_LABEL,
  ROLE_BADGE_DARK,
  formatBowlingStyle,
  formatRole,
  roleKeyOf,
} from "../../utils/playerProfile";

/** Group duplicate monthly card wins by category: keep the latest card, attach win count & months list. */
function groupMonthlyCards(cards = []) {
  const map = new Map();
  const sorted = [...cards].sort(
    (a, b) => Number(b.seasonYear || 0) - Number(a.seasonYear || 0) || Number(b.cardMonth || b.month || 0) - Number(a.cardMonth || a.month || 0)
  );
  for (const mc of sorted) {
    const key = mc.category || mc.id;
    const mLabel = mc.monthLabel || mc.monthShort || "";
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      if (mLabel && !existing.months.includes(mLabel)) existing.months.push(mLabel);
    } else {
      map.set(key, {
        ...mc,
        count: 1,
        months: mLabel ? [mLabel] : [],
      });
    }
  }
  return [...map.values()];
}

// Subtle sporty angled trading-card silhouette (modern, crisp, not bubbly rounded)
const CARD_CLIP = "polygon(0 0, calc(100% - 18px) 0, 100% 18px, 100% 100%, 18px 100%, 0 calc(100% - 18px))";

function PlayerPhotoModal({ p, roleText, showWkPill, batText, bowlText, bestMonthly, onClose }) {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 25, active: false });
  const [sharing, setSharing] = useState(false);
  const [shareMsg, setShareMsg] = useState("");

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const isStar = Boolean(bestMonthly);
  const photoUrl = fileUrl(p.photo);
  const ratingVal = p.rating && p.rating.overall != null ? Math.round(p.rating.overall) : null;
  const rankVal = p.rating && p.rating.ranks && p.rating.ranks.overall ? `#${p.rating.ranks.overall}` : null;
  const roleLine = [roleText, showWkPill ? "WK" : null, batText || bowlText].filter(Boolean).join("  ·  ");

  const stats =
    p.matches > 0
      ? [
          { label: "MAT", value: p.matches },
          { label: "RUN", value: p.runs },
          { label: "WKT", value: p.wickets },
          { label: "RTG", value: ratingVal ?? "—", highlight: isStar },
        ]
      : [
          { label: "MAT", value: 0 },
          { label: "RUN", value: 0 },
          { label: "WKT", value: 0 },
          { label: "RTG", value: "—" },
        ];

  const handleMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 8,
      ry: (px - 0.5) * 10,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
      active: true,
    });
  };

  const resetTilt = () => setTilt({ rx: 0, ry: 0, gx: 50, gy: 25, active: false });

  const makeStoryBlob = () =>
    isStar
      ? generateMonthlyCardStoryBlob({
          ...bestMonthly,
          photo: bestMonthly.photo || p.photo,
          teamName: bestMonthly.teamName || p.teamName,
          teamLogo: bestMonthly.teamLogo || p.teamLogo,
          jerseyNumber: bestMonthly.jerseyNumber ?? p.jerseyNumber,
          playerName: bestMonthly.playerName || p.name,
        })
      : generatePlayerCardStoryBlob({
          name: p.name,
          teamName: p.teamName,
          teamLogoUrl: p.teamLogo,
          photoUrl: p.photo,
          roleLine,
          jerseyNumber: p.jerseyNumber,
          stats,
          isStar: false,
          rankLabel: rankVal || "",
        });

  const handleStoryShare = async () => {
    setSharing(true);
    setShareMsg("");
    try {
      const blob = await makeStoryBlob();
      const filename = `${slugifyFilename([p.name, isStar ? "monthly-star" : "player-card", "story"])}.png`;
      const res = await shareOrDownloadStory({
        blob,
        filename,
        title: `${p.name} — Spark Player Card`,
        text: `${p.name}${p.teamName ? ` (${p.teamName})` : ""} on Spark Cricket Association`,
      });
      if (res.method === "insecure") {
        setShareMsg("Saved! Direct Instagram share sheet works over HTTPS — upload from gallery.");
      } else if (res.method === "downloaded") {
        setShareMsg("Story image saved! Open Instagram → Your Story → pick from gallery.");
      }
    } catch {
      setShareMsg("Could not create the story image.");
    } finally {
      setSharing(false);
    }
  };

  const handleSave = async () => {
    setSharing(true);
    setShareMsg("");
    try {
      const blob = await makeStoryBlob();
      const filename = `${slugifyFilename([p.name, isStar ? "monthly-star" : "player-card", "story"])}.png`;
      downloadBlob(blob, filename);
      setShareMsg("Saved 1080×1920 story image to your device.");
    } catch {
      setShareMsg("Could not save the story image.");
    } finally {
      setSharing(false);
    }
  };

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={`${p.name} player card`}
      onClick={onClose}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[9995] flex flex-col items-center justify-center bg-[#030812]/90 p-5 backdrop-blur-md"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close player card"
        className="fixed right-4 top-4 z-30 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#071529]/90 text-white transition hover:bg-white hover:text-[#071529]"
      >
        <LuX className="h-5 w-5" aria-hidden="true" />
      </button>

      {/* Card stage: Monthly Star shows the EXISTING MonthlySpecialCard directly! */}
      <div onClick={(e) => e.stopPropagation()} className="flex w-full max-w-[300px] flex-col items-center sm:max-w-[320px]">
        {isStar ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.88, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 12 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            className="w-full"
          >
            <MonthlySpecialCard card={bestMonthly} to={null} />
          </motion.div>
        ) : (
          <div style={{ perspective: 1100 }} className="w-full">
            <motion.div
              onMouseMove={handleMove}
              onMouseLeave={resetTilt}
              initial={{ opacity: 0, scale: 0.88, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: 12 }}
              transition={{ type: "spring", stiffness: 320, damping: 26 }}
              style={{
                transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                transition: tilt.active ? "transform 80ms linear" : "transform 340ms cubic-bezier(.22,1,.36,1)",
                transformStyle: "preserve-3d",
                filter: "drop-shadow(0 20px 40px rgba(0,0,0,0.72))",
              }}
            >
              <div
                style={{ clipPath: CARD_CLIP }}
                className="bg-gradient-to-br from-slate-300/60 via-slate-500/40 to-[#0f3460] p-[2px]"
              >
                <div
                  style={{ clipPath: CARD_CLIP }}
                  className="relative aspect-[3/4.15] w-full overflow-hidden bg-gradient-to-b from-[#0f2647] via-[#09182e] to-[#050d1a] text-white"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-20 transition-opacity duration-300"
                    style={{
                      opacity: tilt.active ? 0.25 : 0.06,
                      background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.35) 0%, transparent 55%)`,
                    }}
                  />

                  <div className="absolute inset-x-0 bottom-[26%] top-0 bg-[#061326]">
                    {photoUrl && (
                      <img src={photoUrl} alt={p.name} className="h-full w-full object-cover object-top" />
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#040c18]/85 via-[#040c18]/40 to-transparent"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#050d1a] via-[#050d1a]/75 to-transparent"
                    />
                  </div>

                  {/* Top club bar: Logo + Team Name + Jersey # */}
                  <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-2 px-3 pt-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <TeamLogo team={{ id: p.teamId, name: p.teamName, logo: p.teamLogo }} size={30} />
                      <p className="truncate font-display text-[13px] font-extrabold uppercase leading-none tracking-wide text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.8)]">
                        {p.teamName || "Spark Club"}
                      </p>
                    </div>
                    {p.jerseyNumber != null && (
                      <span className="shrink-0 font-display text-xl font-black leading-none tabular-nums text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
                        #{p.jerseyNumber}
                      </span>
                    )}
                  </div>

                  {/* Bottom nameplate + single-row 4-stat strip */}
                  <div className="absolute inset-x-0 bottom-0 z-10 px-4 pb-4 pt-3 text-center">
                    <h2 className="font-display text-[30px] font-black uppercase leading-[0.94] tracking-wide text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.7)]">
                      {p.name}
                    </h2>
                    <p className="mt-1 truncate text-[10px] font-bold uppercase tracking-[0.18em] text-slate-300">
                      {roleLine}
                    </p>
                    <div
                      aria-hidden="true"
                      className="mx-auto my-2.5 h-[1.5px] w-full bg-gradient-to-r from-transparent via-white/35 to-transparent"
                    />
                    <div className="grid grid-cols-4 divide-x divide-white/10">
                      {stats.map((s) => (
                        <div key={s.label} className="px-1">
                          <p className="font-display text-[22px] font-black leading-none tabular-nums text-white">
                            {s.value}
                          </p>
                          <p className="mt-0.5 text-[8.5px] font-bold uppercase tracking-[0.18em] text-slate-400">
                            {s.label}
                          </p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-2.5 text-[8.5px] font-bold uppercase tracking-[0.26em] text-slate-500">
                      Spark{rankVal ? `  ·  Rank ${rankVal}` : ""}
                    </p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}

        {/* Instagram Story share + Save actions */}
        <div className="mt-4 flex w-full gap-2">
          <button
            type="button"
            onClick={handleStoryShare}
            disabled={sharing}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f09433] via-[#dc2743] to-[#bc1888] px-3.5 py-2.5 text-xs font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50 sm:text-sm"
          >
            <LuInstagram className="h-4 w-4 shrink-0" aria-hidden="true" />
            {sharing ? "Preparing…" : "Share to Story"}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={sharing}
            aria-label="Save story image"
            title="Save 1080×1920 PNG"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-white/20 disabled:opacity-50"
          >
            <LuDownload className="h-4 w-4" aria-hidden="true" />
            Save
          </button>
        </div>

        {shareMsg && (
          <p className="mt-2.5 text-center text-[11px] font-medium text-emerald-300">
            {shareMsg}
          </p>
        )}
      </div>
    </motion.div>,
    document.body
  );
}

/** Clean athletic metric cell (replaces generic plain StatBox squares). */
function MetricCell({ label, value, highlight = false, accent = "navy" }) {
  const bar =
    accent === "gold"
      ? "bg-[#d4af57]"
      : accent === "blue"
        ? "bg-[#0f3460]"
        : "bg-[#0b1f3a]";
  return (
    <div className="group relative overflow-hidden rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-[0_1px_2px_rgba(11,31,58,0.03)] sm:px-4 sm:py-3.5">
      <span className={`absolute inset-x-0 top-0 h-[2px] ${highlight ? "bg-[#d4af57]" : bar} opacity-80`} aria-hidden="true" />
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">{label}</p>
      <p
        className={`mt-1 font-display text-2xl font-extrabold leading-none tracking-tight tabular-nums sm:text-3xl ${
          highlight ? "text-[#9a690a]" : "text-[#0b1f3a]"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

/** A player's full public profile — modern ICC/BCCI-inspired sporty layout for phone & desktop. */
export default function PlayerPage() {
  const { id } = useParams();
  const { data: p, error, loading } = useLoad(() => publicApi.player(id), [id]);
  const badges = usePlayerBadges(Number(id));
  const [showPhoto, setShowPhoto] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const heroRef = useRef(null);

  useEffect(() => {
    setShowPhoto(false);
  }, [id]);

  useEffect(() => {
    const el = heroRef.current;
    if (!el || !p) {
      setShowStickyBar(false);
      return undefined;
    }
    const obs = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting),
      { threshold: 0, rootMargin: "-64px 0px 0px 0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [p]);

  const rKey = p ? roleKeyOf(p) : null;
  const roleText = p ? formatRole(p.playingRole, p.role) : null;
  const darkBadgeCls = ROLE_BADGE_DARK[rKey] || "bg-white/10 text-slate-100 ring-white/20";
  const bowlText = p ? formatBowlingStyle(p.bowlingArm, p.bowlingStyle) : null;
  const batText = p ? BAT_STYLE_LABEL[p.battingStyle] || null : null;
  const posText = p ? BAT_POS_LABEL[p.battingPosition] || null : null;
  const showWkPill = p && p.isWicketKeeper && p.playingRole !== "wicket_keeper";

  const hasTier1 = badges.some((b) => b.tier === 1 || b.source === "season_award");
  const hasMonthly = badges.some((b) => b.tier === 2 || b.source === "monthly_star") || (p?.monthlyCards?.length > 0);
  const isPrestige = hasTier1 || hasMonthly;

  const groupedMonthly = p ? groupMonthlyCards(p.monthlyCards) : [];

  const profileItems = p
    ? [
        batText && ["Batting style", batText],
        bowlText && ["Bowling style", bowlText],
        posText && ["Batting order", posText],
        p.jerseyNumber != null && ["Jersey no.", `#${p.jerseyNumber}`],
        p.age != null && ["Age", `${p.age} yrs`],
        p.city && ["Home", p.city],
      ].filter(Boolean)
    : [];

  const overallRating = p?.rating?.overall != null ? Math.round(p.rating.overall) : null;

  const hero = p ? (
    <div className="bg-[#f4f6f9]">
      {/* Light top bar separating dark navbar from player hero */}
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6 lg:px-10">
        {p.teamId ? (
          <Link
            to={`/teams/${p.teamId}`}
            className="inline-flex min-w-0 items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:text-[#0b1f3a]"
          >
            <LuArrowLeft className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <TeamName name={p.teamName || "All teams"} className="truncate" />
          </Link>
        ) : (
          <Link
            to="/players"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:text-[#0b1f3a]"
          >
            <LuArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            All players
          </Link>
        )}
        <div className="flex shrink-0 items-center gap-2">
          {p.photo && (
            <button
              type="button"
              onClick={() => setShowPhoto(true)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-wider text-[#0b1f3a] transition hover:border-[#0b1f3a]/30 hover:bg-slate-50"
            >
              <LuMaximize2 className="h-3 w-3" aria-hidden="true" />
              Player Card
            </button>
          )}
          <ShareProfileButton
            title={p.name}
            text={`${p.name}${p.teamName ? ` (${p.teamName})` : ""} — View stats, ratings & badges on Spark Cricket Association`}
          />
        </div>
      </div>

      {/* Full-bleed sporty player hero */}
      <section
        ref={heroRef}
        className={`relative w-full overflow-hidden text-white ${
          isPrestige
            ? "bg-[radial-gradient(ellipse_at_top_left,#182b4d_0%,#0b1f3a_55%,#061326_100%)]"
            : "bg-[#0b1f3a]"
        }`}
      >
        {/* Subtle top accent seam (gold for trophy/monthly-star holders, clean hairline otherwise) */}
        {isPrestige ? (
          <div className="h-[2.5px] w-full bg-gradient-to-r from-[#d4af57] via-[#f0cf78]/70 to-[#1a3357]/30" aria-hidden="true" />
        ) : (
          <div className="h-px w-full bg-white/10" aria-hidden="true" />
        )}

        {/* Giant ghost jersey watermark (pure sports broadcast touch) */}
        {p.jerseyNumber != null && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -right-2 bottom-2 select-none font-display text-[130px] font-black leading-none tracking-tighter text-white/[0.045] sm:right-6 sm:text-[210px] lg:right-16"
          >
            {p.jerseyNumber}
          </span>
        )}

        <div className="relative mx-auto max-w-[1600px] px-4 py-5 sm:px-6 sm:py-7 lg:px-10 lg:py-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
            {/* Left: Portrait + Name + Badges + Meta */}
            <div className="flex items-center gap-4 sm:gap-6">
              <div className="relative shrink-0">
                {p.photo ? (
                  <button
                    type="button"
                    onClick={() => setShowPhoto(true)}
                    aria-label={`View ${p.name} player card`}
                    className={`group relative block rounded-full transition focus:outline-none ${
                      isPrestige
                        ? "team-logo-shine bg-gradient-to-br from-[#f3d478] via-[#c99b2e] to-[#0b1f3a] p-[2.5px] shadow-[0_12px_28px_rgba(0,0,0,0.5)] ring-[3px] ring-[#071529]"
                        : "bg-white/20 p-[2px] ring-2 ring-[#071529] hover:ring-white/40"
                    }`}
                  >
                    <div className="rounded-full bg-[#071529] p-[2px]">
                      <span className="sm:hidden">
                        <PlayerPhoto player={p} size={74} />
                      </span>
                      <span className="hidden sm:inline-flex">
                        <PlayerPhoto player={p} size={108} />
                      </span>
                    </div>
                  </button>
                ) : (
                  <div
                    className={`rounded-full ${
                      isPrestige
                        ? "bg-gradient-to-br from-[#f3d478] via-[#c99b2e] to-[#0b1f3a] p-[2.5px] ring-[3px] ring-[#071529]"
                        : "bg-white/20 p-[2px] ring-2 ring-[#071529]"
                    }`}
                  >
                    <div className="rounded-full bg-[#071529] p-[2px]">
                      <span className="sm:hidden">
                        <PlayerPhoto player={p} size={74} />
                      </span>
                      <span className="hidden sm:inline-flex">
                        <PlayerPhoto player={p} size={108} />
                      </span>
                    </div>
                  </div>
                )}

                {p.jerseyNumber != null && (
                  <span
                    className={`pointer-events-none absolute -bottom-1 -right-1 inline-flex h-7 min-w-[1.75rem] items-center justify-center rounded-full px-1.5 text-[11px] font-black tabular-nums ring-2 ring-[#071529] sm:h-8 sm:min-w-[2rem] sm:text-xs ${
                      isPrestige
                        ? "bg-gradient-to-br from-[#f3d478] to-[#b8922f] text-[#071529]"
                        : "bg-white text-[#071529]"
                    }`}
                  >
                    #{p.jerseyNumber}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                {/* Role + WK + grouped monthly card pills */}
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {roleText && (
                    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ring-1 ring-inset sm:text-[11px] ${darkBadgeCls}`}>
                      {roleText}
                    </span>
                  )}
                  {showWkPill && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200 ring-1 ring-inset ring-emerald-400/40 sm:text-[11px]">
                      <LuShield className="h-3 w-3" aria-hidden="true" /> WK
                    </span>
                  )}
                  {groupedMonthly.map((mc) => (
                    <span key={mc.category || mc.id} className="hidden items-center gap-1 sm:inline-flex" title={mc.months.join(", ")}>
                      <MonthlyCardBadge card={mc} />
                      {mc.count > 1 && (
                        <span className="rounded-full bg-[#d4af57] px-1.5 py-0.5 text-[10px] font-black leading-none text-[#071529]">
                          ×{mc.count}
                        </span>
                      )}
                    </span>
                  ))}
                </div>

                <h1 className="mt-1.5 break-words font-display text-[28px] font-extrabold uppercase leading-[0.98] tracking-wide text-white sm:mt-2 sm:text-5xl">
                  {p.name}
                </h1>

                <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs font-medium text-slate-300 sm:mt-2.5 sm:gap-x-3.5 sm:text-[13px]">
                  {p.teamName && (
                    <Link
                      to={`/teams/${p.teamId}`}
                      className={`font-semibold transition hover:underline ${
                        isPrestige ? "text-[#f3d478]" : "text-white"
                      }`}
                    >
                      <TeamName name={p.teamName} />
                    </Link>
                  )}
                  {p.city && (
                    <span className="inline-flex items-center gap-1">
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <LuMapPin className="h-3 w-3 text-slate-400 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                      {p.city}
                    </span>
                  )}
                  {p.age != null && (
                    <span className="inline-flex items-center gap-1">
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <LuCalendar className="h-3 w-3 text-slate-400 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                      {p.age} yrs
                    </span>
                  )}
                </div>

                {/* Quick style text line (e.g. Right-hand bat · Right-arm fast) */}
                {(batText || bowlText) && (
                  <p className="mt-1.5 hidden text-xs text-slate-400 sm:block">
                    {[batText, bowlText].filter(Boolean).join("  ·  ")}
                  </p>
                )}
              </div>
            </div>

            {/* Right (Desktop): Broadcast headline career strip */}
            <dl className="hidden shrink-0 grid-cols-4 divide-x divide-white/10 lg:grid lg:border-l lg:border-white/10 lg:pl-7">
              {[
                ["Matches", p.matches, false],
                ["Runs", p.runs, false],
                ["Wickets", p.wickets, false],
                ["Rating", overallRating ?? "—", isPrestige],
              ].map(([label, val, gold]) => (
                <div key={label} className="px-5 text-center first:pl-0 last:pr-0">
                  <dd
                    className={`font-display text-[38px] font-black leading-none tracking-tight tabular-nums ${
                      gold ? "text-[#f3d478]" : "text-white"
                    }`}
                  >
                    {val}
                  </dd>
                  <dt className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                    {label}
                  </dt>
                </div>
              ))}
            </dl>
          </div>
        </div>

        {/* Phone/Tablet: flush full-width athletic stat band */}
        <dl
          className={`grid grid-cols-4 divide-x border-t lg:hidden ${
            isPrestige
              ? "divide-[#d4af57]/20 border-[#d4af57]/30 bg-[#050e1c]"
              : "divide-white/10 border-white/10 bg-[#071529]"
          }`}
        >
          {[
            ["Mat", p.matches, false],
            ["Runs", p.runs, false],
            ["Wkts", p.wickets, false],
            ["Rating", overallRating ?? "—", isPrestige],
          ].map(([label, val, gold]) => (
            <div key={label} className="px-2 py-3 text-center">
              <dd
                className={`font-display text-2xl font-black leading-none tracking-tight tabular-nums ${
                  gold ? "text-[#f3d478]" : "text-white"
                }`}
              >
                {val}
              </dd>
              <dt className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">
                {label}
              </dt>
            </div>
          ))}
        </dl>
      </section>
    </div>
  ) : null;

  return (
    <PublicLayout hero={hero} fullBleed>
      {/* Slim sticky mini-header once player hero scrolls out of view */}
      {p && (
        <div
          aria-hidden={!showStickyBar}
          className={`fixed inset-x-0 top-14 z-30 border-b bg-[#0b1f3a]/95 text-white shadow-md backdrop-blur-md transition-all duration-200 sm:top-16 ${
            isPrestige ? "border-[#d4af57]/45" : "border-white/10"
          } ${
            showStickyBar ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-full opacity-0"
          }`}
        >
          <div className="mx-auto flex h-12 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
            <div className="flex min-w-0 items-center gap-2.5">
              <PlayerPhoto player={p} size={28} />
              <span className="truncate font-display text-base font-extrabold uppercase tracking-wide text-white sm:text-lg">
                {p.name}
              </span>
              {p.jerseyNumber != null && (
                <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-200">
                  #{p.jerseyNumber}
                </span>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {p.matches > 0 && (
                <>
                  <a
                    href="#player-stats"
                    className="rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-200 transition hover:bg-white/10 hover:text-white"
                  >
                    Stats
                  </a>
                  <a
                    href="#player-matches"
                    className="hidden rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-200 transition hover:bg-white/10 hover:text-white sm:inline-flex"
                  >
                    Matches
                  </a>
                </>
              )}
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                aria-label="Scroll to top"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-200 transition hover:bg-white/15 hover:text-white"
              >
                <LuArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {loading && <Loading />}
        {error && <ErrorBox>{error}</ErrorBox>}
        {p && (
          <>
            {/* Badges Showcase — borderless sporty medal rack (zero outline card boxes) */}
            {badges.length > 0 && (
              <Section title="Badges">
                <div className="flex flex-wrap items-start gap-x-7 gap-y-6 pt-1 sm:gap-x-10">
                  {badges.map((b) => {
                    const isTrophy = b.tier === 1 || b.source === "season_award";
                    const isMonthly = b.tier === 2 || b.source === "monthly_star";
                    const crestSize = isTrophy ? 68 : isMonthly ? 62 : 56;
                    const rankBar = isTrophy
                      ? "bg-gradient-to-r from-transparent via-[#d4af57] to-transparent"
                      : b.rank === "royal"
                        ? "bg-gradient-to-r from-transparent via-[#7c3aed] to-transparent"
                        : b.rank === "gold"
                          ? "bg-gradient-to-r from-transparent via-[#d4af57] to-transparent"
                          : b.rank === "silver"
                            ? "bg-gradient-to-r from-transparent via-slate-400 to-transparent"
                            : b.rank === "bronze"
                              ? "bg-gradient-to-r from-transparent via-[#b86b35] to-transparent"
                              : isMonthly
                                ? "bg-gradient-to-r from-transparent via-[#0b1f3a] to-transparent"
                                : "bg-gradient-to-r from-transparent via-slate-300 to-transparent";
                    const tierText = isTrophy
                      ? "Trophy"
                      : isMonthly
                        ? "Monthly"
                        : "Match";
                    const tierTone = isTrophy
                      ? "text-[#9a690a]"
                      : isMonthly
                        ? "text-[#0b1f3a]"
                        : "text-slate-500";

                    return (
                      <div
                        key={b.key}
                        className="group flex w-[92px] flex-col items-center text-center sm:w-[104px]"
                      >
                        <div className="relative flex h-[74px] w-[74px] items-center justify-center transition-transform duration-200 group-hover:-translate-y-0.5">
                          {/* Soft ground contact shadow under the crest */}
                          <div
                            className={`drop-shadow-[0_6px_12px_rgba(11,31,58,0.2)] ${
                              isTrophy ? "drop-shadow-[0_6px_14px_rgba(212,175,87,0.45)]" : ""
                            }`}
                          >
                            <PlayerAchievementCrest
                              category={b.key}
                              source={b.source}
                              rank={b.rank}
                              count={b.count || 1}
                              size={crestSize}
                            />
                          </div>
                          {b.count > 1 && (
                            <span className="absolute -right-0.5 -top-0.5 rounded-full bg-[#071529] px-1.5 py-0.5 text-[10px] font-black leading-none text-[#f3d478] shadow-sm ring-2 ring-[#f6f8fb]">
                              ×{b.count}
                            </span>
                          )}
                        </div>

                        {/* Sleek tapered metallic shelf underline */}
                        <span className={`mt-1.5 h-[2px] w-12 rounded-full ${rankBar}`} aria-hidden="true" />

                        <span className="mt-2 line-clamp-2 font-display text-[13px] font-bold uppercase leading-[1.08] tracking-[0.03em] text-[#0b1f3a] sm:text-sm">
                          {b.label}
                        </span>
                        <span className={`mt-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.14em] ${tierTone}`}>
                          {tierText}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </Section>
            )}

            {/* Bio & Playing Details */}
            {(p.bio || profileItems.length > 0) && (
              <section className="mb-10 grid gap-4 lg:grid-cols-3" aria-label="Player bio and playing details">
                {p.bio && (
                  <div className={`rounded-xl border border-slate-200 border-l-4 border-l-[#0b1f3a] bg-white p-5 shadow-[0_1px_2px_rgba(11,31,58,0.03)] ${profileItems.length > 0 ? "lg:col-span-2" : "lg:col-span-3"}`}>
                    <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#b8922f]">About</h2>
                    <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-[15px]">{p.bio}</p>
                  </div>
                )}

                {profileItems.length > 0 && (
                  <div className={`rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(11,31,58,0.03)] ${p.bio ? "" : "lg:col-span-3"}`}>
                    <h2 className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#b8922f]">Playing Profile</h2>
                    <dl className={`mt-3 grid gap-2.5 ${p.bio ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"}`}>
                      {profileItems.map(([label, val]) => (
                        <div key={label} className="rounded-lg bg-slate-50 px-3 py-2.5 ring-1 ring-inset ring-slate-200/70">
                          <dt className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">{label}</dt>
                          <dd className="mt-0.5 text-sm font-bold text-[#0b1f3a]">{val}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                )}
              </section>
            )}

            {/* Season Special Cards (grouped — 1 card per category with ×N) */}
            {groupedMonthly.length > 0 && (
              <Section
                title="Season Special Cards"
                link={{ to: "/monthly-stars", label: "All monthly stars" }}
              >
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {groupedMonthly.map((mc) => (
                    <div key={mc.category || mc.id} className="relative flex flex-col items-center">
                      {mc.count > 1 && (
                        <span
                          title={`Won ${mc.count} times: ${mc.months.join(", ")}`}
                          className="absolute right-2 top-2 z-30 rounded-full bg-[#071529] px-2.5 py-1 text-xs font-black leading-none text-[#f0c243] shadow-lg ring-2 ring-[#d4af57]"
                        >
                          ×{mc.count}
                        </span>
                      )}
                      <MonthlySpecialCard card={mc} to={null} />
                      {mc.count > 1 && mc.months.length > 0 && (
                        <p className="mt-2.5 text-center text-[11px] font-semibold text-slate-500">
                          Won {mc.count}× · {mc.months.join(", ")}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </Section>
            )}

            {/* Official Rating — clean ICC-style rating strip (no progress bars) */}
            {p.rating && (
              <Section title="Official Rating">
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(11,31,58,0.03)]">
                  <div className="grid grid-cols-1 lg:grid-cols-[220px_minmax(0,1fr)]">
                    {/* Overall featured navy tile */}
                    <div className="relative flex items-center justify-between gap-4 bg-[#0b1f3a] px-5 py-4 text-white lg:flex-col lg:items-start lg:justify-center lg:gap-1 lg:py-5">
                      <span className="absolute inset-x-0 top-0 h-[2.5px] bg-[#d4af57]" aria-hidden="true" />
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af57]">
                          Overall Rating
                        </p>
                        <p className="mt-1 font-display text-4xl font-black leading-none tracking-tight tabular-nums text-white sm:text-5xl">
                          {p.rating.overall != null ? Math.round(Number(p.rating.overall)) : "—"}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1 lg:mt-2 lg:items-start">
                        {p.rating.ranks?.overall && (
                          <span className="rounded-full bg-[#d4af57] px-2.5 py-0.5 text-[11px] font-black tabular-nums text-[#071529]">
                            Rank #{p.rating.ranks.overall}
                          </span>
                        )}
                        <span className="text-[10.5px] font-medium text-slate-300">
                          Out of 1000
                        </span>
                      </div>
                    </div>

                    {/* 4 discipline ratings in a crisp divided grid */}
                    <div className="grid grid-cols-2 divide-x divide-y divide-slate-100 sm:grid-cols-4 sm:divide-y-0">
                      {[
                        ["Batting", "batting"],
                        ["Bowling", "bowling"],
                        ["All-rounder", "allrounder"],
                        ["Fielding", "fielding"],
                      ].map(([name, key]) => {
                        const raw = p.rating[key];
                        const num = raw != null ? Math.round(Number(raw)) : null;
                        const rk = p.rating.ranks && p.rating.ranks[key];
                        return (
                          <div
                            key={key}
                            className="flex flex-col items-center justify-center px-4 py-4 text-center sm:py-5"
                          >
                            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
                              {name}
                            </p>
                            <p className="mt-1 font-display text-3xl font-extrabold leading-none tabular-nums text-[#0b1f3a] sm:text-4xl">
                              {num ?? "—"}
                            </p>
                            {rk ? (
                              <span className="mt-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-600">
                                #{rk}
                              </span>
                            ) : (
                              <span className="mt-1.5 text-[10px] font-medium text-slate-300">—</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-2.5 text-[11.5px] text-slate-500">
                    Last five matches form:{" "}
                    <span className="font-bold text-[#0b1f3a] tabular-nums">{p.rating.form} pts</span>
                  </div>
                </div>
              </Section>
            )}

            {/* Career Stats */}
            {p.matches === 0 ? (
              <Empty>No finished matches yet.</Empty>
            ) : (
              <>
                <div id="player-stats" className="scroll-mt-32">
                  <Section title="Batting Stats">
                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:grid-cols-6">
                      <MetricCell label="Matches" value={p.matches} />
                      <MetricCell label="Runs" value={p.runs} highlight={p.runs > 0} accent="gold" />
                      <MetricCell label="Average" value={p.average ?? "—"} />
                      <MetricCell label="Strike Rate" value={p.strikeRate ?? "—"} />
                      <MetricCell label="Highest" value={p.highest} />
                      <MetricCell label="50s / 100s" value={`${p.fifties}/${p.hundreds}`} />
                    </div>
                  </Section>

                  <Section title="Bowling & Fielding">
                    <div className="grid grid-cols-3 gap-2.5 sm:gap-3 lg:grid-cols-6">
                      <MetricCell label="Wickets" value={p.wickets} highlight={p.wickets > 0} accent="gold" />
                      <MetricCell label="Overs" value={p.overs} accent="blue" />
                      <MetricCell label="Economy" value={p.economy ?? "—"} accent="blue" />
                      <MetricCell label="Best" value={p.bestWickets} accent="blue" />
                      <MetricCell label="Catches" value={p.catches} accent="blue" />
                      <MetricCell label="Stumpings" value={p.stumpings} accent="blue" />
                    </div>
                  </Section>
                </div>

                {/* Recent Matches — airy cards on phone, crisp table on desktop */}
                <div id="player-matches" className="scroll-mt-32">
                  <Section title="Recent Matches" className="!mb-0">
                    {/* Mobile cards */}
                    <div className="space-y-2.5 sm:hidden">
                      {p.recent.map((r) => (
                        <Link
                          key={r.matchId}
                          to={`/matches/${r.matchId}`}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 shadow-[0_1px_2px_rgba(11,31,58,0.03)] transition active:bg-slate-50"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-[#0b1f3a]">
                              {r.against || `Match ${r.matchId}`}
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-slate-500">
                              {r.tournament} · {shortDate(r.date)}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-semibold tabular-nums">
                              {r.batted && (
                                <span className="text-[#0b1f3a]">
                                  Bat {r.runs}{r.notOut ? "*" : ""} <span className="font-normal text-slate-400">({r.balls})</span>
                                </span>
                              )}
                              {r.overs !== "0.0" && (
                                <span className="text-[#0f3460]">
                                  Bowl {r.wickets}/{r.runsConceded} <span className="font-normal text-slate-400">({r.overs})</span>
                                </span>
                              )}
                              {r.catches > 0 && (
                                <span className="text-slate-600">{r.catches} ct</span>
                              )}
                            </div>
                          </div>
                          <LuChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                        </Link>
                      ))}
                    </div>

                    {/* Desktop table */}
                    <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(11,31,58,0.03)] sm:block">
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-slate-100">
                          <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            <tr>
                              <th className="px-4 py-3 text-left">Match</th>
                              <th className="px-4 py-3 text-right">Batting</th>
                              <th className="px-4 py-3 text-right">Bowling</th>
                              <th className="px-4 py-3 text-right">Catches</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {p.recent.map((r) => (
                              <tr key={r.matchId} className="transition hover:bg-slate-50/80">
                                <td className="px-4 py-3">
                                  <Link
                                    to={`/matches/${r.matchId}`}
                                    className="font-bold text-[#0b1f3a] transition hover:text-[#0f3460] hover:underline"
                                  >
                                    {r.against || `Match ${r.matchId}`}
                                  </Link>
                                  <span className="block text-xs text-slate-500">
                                    {r.tournament} · {shortDate(r.date)}
                                  </span>
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-bold tabular-nums text-[#0b1f3a]">
                                  {r.batted ? (
                                    <>
                                      {r.runs}{r.notOut ? "*" : ""}{" "}
                                      <span className="font-normal text-slate-400">({r.balls})</span>
                                    </>
                                  ) : (
                                    <span className="text-slate-300">—</span>
                                  )}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-bold tabular-nums text-[#0f3460]">
                                  {r.overs !== "0.0" ? (
                                    <>
                                      {r.wickets}/{r.runsConceded}{" "}
                                      <span className="font-normal text-slate-400">({r.overs})</span>
                                    </>
                                  ) : (
                                    <span className="text-slate-300">—</span>
                                  )}
                                </td>
                                <td className="whitespace-nowrap px-4 py-3 text-right text-sm font-semibold tabular-nums text-slate-600">
                                  {r.catches || <span className="text-slate-300">—</span>}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </Section>
                </div>
              </>
            )}

            <AnimatePresence>
              {showPhoto && p.photo && (
                <PlayerPhotoModal
                  key="player-card-modal"
                  p={p}
                  roleText={roleText}
                  showWkPill={showWkPill}
                  batText={batText}
                  bowlText={bowlText}
                  posText={posText}
                  bestMonthly={groupedMonthly[0] || null}
                  onClose={() => setShowPhoto(false)}
                />
              )}
            </AnimatePresence>
          </>
        )}
      </div>
    </PublicLayout>
  );
}
