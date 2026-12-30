import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import {
  LuCalendar,
  LuCamera,
  LuCheck,
  LuEye,
  LuEyeOff,
  LuGlobe,
  LuInstagram,
  LuKeyRound,
  LuLoaderCircle,
  LuMapPin,
  LuPencil,
  LuPhone,
  LuX,
  LuYoutube,
} from "react-icons/lu";
import adminApi from "../../api/adminApi";
import { fileUrl, teamNewsApi } from "../../api/sparkApi";
import { Alert, Spinner, TeamLogo } from "../ui/kit";
import { TeamName } from "../Public/ui";
import TitlesWonCard from "../Public/TitlesWonCard";
import ImageCropper from "../ui/ImageCropper";

const BIO_MAX = 500;
const TAGLINE_MAX = 120;

const inputCls =
  "block h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 text-[15px] text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0b1f3a] focus:outline-none focus:ring-2 focus:ring-[#0b1f3a]/15 sm:h-10 sm:text-sm";

const labelCls = "mb-1.5 block text-xs font-semibold text-slate-700";

const toForm = (team) => ({
  name: team?.name || "",
  adminName: team?.admin?.name || "",
  tagline: team?.tagline || "",
  bio: team?.bio || "",
  homeGround: team?.homeGround || "",
  foundedYear: team?.foundedYear != null ? String(team.foundedYear) : "",
  instagramUrl: team?.instagramUrl || "",
  youtubeUrl: team?.youtubeUrl || "",
  facebookUrl: team?.facebookUrl || "",
  contactPhone: team?.contactPhone || "",
});

const HONOUR_META = {
  1: {
    short: "1st",
    ribbon: "1ST PLACE",
    c1: "#fff8d6",
    c2: "#f0c243",
    c3: "#9e6b0f",
    shadow: "drop-shadow(0 10px 20px rgba(240, 194, 67, 0.42))",
    ribbonBg: "linear-gradient(90deg, #8a5a08 0%, #f0c243 50%, #8a5a08 100%)",
    ribbonText: "text-[#1a1102]",
    titleText: "text-[#fff5cc]",
    yearText: "text-[#f0c243]",
    isCup: true,
    numeral: "1",
  },
  2: {
    short: "2nd",
    ribbon: "2ND PLACE",
    c1: "#ffffff",
    c2: "#cbd5e1",
    c3: "#475569",
    shadow: "drop-shadow(0 10px 18px rgba(148, 163, 184, 0.34))",
    ribbonBg: "linear-gradient(90deg, #475569 0%, #e2e8f0 50%, #475569 100%)",
    ribbonText: "text-slate-950",
    titleText: "text-slate-100",
    yearText: "text-slate-300",
    isCup: false,
    numeral: "2",
  },
  3: {
    short: "3rd",
    ribbon: "3RD PLACE",
    c1: "#ffedd5",
    c2: "#d9823c",
    c3: "#7c3410",
    shadow: "drop-shadow(0 10px 18px rgba(205, 127, 50, 0.36))",
    ribbonBg: "linear-gradient(90deg, #6b2f0e 0%, #e69d5c 50%, #6b2f0e 100%)",
    ribbonText: "text-[#1c0c02]",
    titleText: "text-amber-50",
    yearText: "text-[#e69d5c]",
    isCup: false,
    numeral: "3",
  },
  4: {
    short: "4th",
    ribbon: "4TH PLACE",
    c1: "#e0f2fe",
    c2: "#60a5fa",
    c3: "#1d4ed8",
    shadow: "drop-shadow(0 10px 18px rgba(96, 165, 250, 0.28))",
    ribbonBg: "linear-gradient(90deg, #1e3a8a 0%, #60a5fa 50%, #1e3a8a 100%)",
    ribbonText: "text-white",
    titleText: "text-blue-50",
    yearText: "text-blue-300",
    isCup: false,
    numeral: "4",
  },
};

/** Box-free sculpted laurel-wreath honour crest (cup for 1st, crest shield for 2nd–4th). */
function HonourEmblemSvg({ meta, className = "h-24 w-24 sm:h-28 sm:w-28" }) {
  const id = `honour-emblem-${meta.short}`;
  const leafAngles = [-68, -46, -24, -2, 20, 42];
  return (
    <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="20" y1="10" x2="100" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={meta.c1} />
          <stop offset="48%" stopColor={meta.c2} />
          <stop offset="100%" stopColor={meta.c3} />
        </linearGradient>
        <linearGradient id={`${id}-inner`} x1="35" y1="20" x2="85" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#050b16" />
        </linearGradient>
      </defs>

      {/* Left laurel wreath branch */}
      <g opacity="0.95">
        <path
          d="M53 102 C25 94, 13 68, 22 40 C26 28, 33 20, 39 16"
          stroke={`url(#${id})`}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {leafAngles.map((deg, idx) => {
          const t = (idx + 0.5) / leafAngles.length;
          const x = 44 - Math.sin(t * Math.PI * 0.92) * 23;
          const y = 94 - t * 66;
          return (
            <ellipse
              key={`l-${idx}`}
              cx={x}
              cy={y}
              rx="8.5"
              ry="3.6"
              fill={`url(#${id})`}
              transform={`rotate(${deg - 16} ${x} ${y})`}
            />
          );
        })}
      </g>

      {/* Right laurel wreath branch (mirrored) */}
      <g opacity="0.95" transform="translate(120 0) scale(-1 1)">
        <path
          d="M53 102 C25 94, 13 68, 22 40 C26 28, 33 20, 39 16"
          stroke={`url(#${id})`}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {leafAngles.map((deg, idx) => {
          const t = (idx + 0.5) / leafAngles.length;
          const x = 44 - Math.sin(t * Math.PI * 0.92) * 23;
          const y = 94 - t * 66;
          return (
            <ellipse
              key={`r-${idx}`}
              cx={x}
              cy={y}
              rx="8.5"
              ry="3.6"
              fill={`url(#${id})`}
              transform={`rotate(${deg - 16} ${x} ${y})`}
            />
          );
        })}
      </g>

      {/* Top crown star for Champions */}
      {meta.isCup && (
        <path
          d="m60 7 3.2 6.8 7.5 1-5.4 5.2 1.3 7.5-6.6-3.6-6.6 3.6 1.3-7.5-5.4-5.2 7.5-1L60 7Z"
          fill={`url(#${id})`}
        />
      )}

      {/* Center piece: Sculpted Championship Cup (1st) OR Notched Crest Shield (2nd–4th) */}
      {meta.isCup ? (
        <g transform="translate(0 6)">
          <path d="M40 33h-8c0 12 4.5 18 11 20" stroke={`url(#${id})`} strokeWidth="3.6" strokeLinecap="round" />
          <path d="M80 33h8c0 12-4.5 18-11 20" stroke={`url(#${id})`} strokeWidth="3.6" strokeLinecap="round" />
          <path d="M40 27h40v18c0 12.5-9 22-20 22s-20-9.5-20-22V27Z" fill={`url(#${id})`} />
          <path d="M48 31h5v17c0 5 1 9 3.5 12-5.5-2-8.5-7.5-8.5-14.5V31Z" fill="white" fillOpacity="0.35" />
          <rect x="38" y="25" width="44" height="4" rx="2" fill={meta.c1} />
          <rect x="55" y="66" width="10" height="10" fill={`url(#${id})`} />
          <path d="M47 76h26l3.5 7.5h-33L47 76Z" fill={`url(#${id})`} />
          <rect x="41" y="83.5" width="38" height="4.5" rx="2" fill={meta.c3} />
          <text
            x="60"
            y="53"
            textAnchor="middle"
            fill="#1a1102"
            fillOpacity="0.72"
            fontSize="20"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            1
          </text>
        </g>
      ) : (
        <g transform="translate(0 4)">
          <path
            d="M60 20 84 28v25c0 18-10.5 31-24 38-13.5-7-24-20-24-38V28l24-8Z"
            fill={`url(#${id})`}
          />
          <path
            d="M60 26 78.5 32.2v20.5c0 14.5-8.2 24.5-18.5 30.2-10.3-5.7-18.5-15.7-18.5-30.2V32.2L60 26Z"
            fill={`url(#${id}-inner)`}
            stroke={meta.c1}
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          {/* Subtle top sheen */}
          <path d="M43 35h34L60 54 43 35Z" fill="white" fillOpacity="0.06" />
          <text
            x="60"
            y="64"
            textAnchor="middle"
            fill={meta.c1}
            fontSize="29"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {meta.numeral}
          </text>
        </g>
      )}
    </svg>
  );
}

function HonoursCard({ honours = [] }) {
  const sorted = [...honours].sort(
    (a, b) => Number(a.position) - Number(b.position) || Number(b.year || 0) - Number(a.year || 0)
  );
  const prizeCount = sorted.length;
  const counts = [1, 2, 3, 4]
    .map((pos) => ({ pos, short: HONOUR_META[pos].short, n: sorted.filter((h) => Number(h.position) === pos).length }))
    .filter((c) => c.n > 0);

  const PILL_CLS = {
    1: "bg-[#d4af57]/15 text-[#f3d478] ring-[#d4af57]/40",
    2: "bg-slate-300/15 text-slate-200 ring-slate-300/30",
    3: "bg-amber-600/20 text-amber-300 ring-amber-500/35",
    4: "bg-blue-500/20 text-blue-200 ring-blue-400/30",
  };

  return (
    <section
      aria-label="Titles won"
      className="relative overflow-hidden rounded-2xl border border-[#1a3357] bg-[radial-gradient(ellipse_at_top,#122d52_0%,#071529_55%,#040c18_100%)] px-4 pb-6 pt-5 text-white shadow-lg sm:px-7 sm:pb-8 sm:pt-6"
    >
      <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/55 to-transparent" aria-hidden="true" />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div>
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-[0.06em] text-white">
            Titles Won
          </h2>
          {prizeCount > 0 && (
            <p className="mt-0.5 text-xs text-slate-400">
              {prizeCount} {prizeCount === 1 ? "finish" : "finishes"} in top 4
            </p>
          )}
        </div>

        {counts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums">
            {counts.map((c) => (
              <span
                key={c.pos}
                className={`rounded-full px-2.5 py-0.5 ring-1 ring-inset ${PILL_CLS[c.pos]}`}
              >
                {c.n}× {c.short}
              </span>
            ))}
          </div>
        )}
      </div>

      {sorted.length === 0 ? (
        <div className="py-10 text-center">
          <LuTrophy className="mx-auto h-8 w-8 text-slate-500" aria-hidden="true" />
          <p className="mt-2.5 text-xs font-medium text-slate-300">
            No titles yet. 1st, 2nd, 3rd and 4th place finishes will appear here.
          </p>
        </div>
      ) : (
        <div className="relative pt-5 sm:pt-6">
          {/* Open floating emblems — zero square boxes or cards */}
          <div className="grid grid-cols-2 gap-x-3 gap-y-7 sm:grid-cols-4 sm:gap-x-4">
            {sorted.map((h) => {
              const meta = HONOUR_META[Number(h.position)] || HONOUR_META[4];
              return (
                <Link
                  key={`${h.tournamentId}-${h.position}`}
                  to={`/tournaments/${h.tournamentId}`}
                  className="group relative flex flex-col items-center text-center focus:outline-none"
                >
                  {/* Floating metallic laurel emblem */}
                  <div
                    style={{ filter: meta.shadow }}
                    className="transition-transform duration-300 group-hover:-translate-y-1.5 group-hover:scale-105"
                  >
                    <HonourEmblemSvg meta={meta} className="h-[92px] w-[92px] sm:h-[108px] sm:w-[108px]" />
                  </div>

                  {/* Curved/notched ribbon banner overlapping the base */}
                  <span
                    style={{ background: meta.ribbonBg }}
                    className={`relative z-10 -mt-2.5 inline-block rounded-sm px-3 py-[2.5px] text-[9.5px] font-black uppercase tracking-[0.16em] shadow-md ${meta.ribbonText}`}
                  >
                    {meta.ribbon}
                  </span>

                  {/* Clean floating title & year */}
                  <p className={`mt-2 line-clamp-2 max-w-[140px] text-xs font-bold leading-snug sm:text-[13px] ${meta.titleText}`}>
                    {h.tournament}
                  </p>
                  {h.year > 0 && (
                    <p className={`mt-0.5 text-[10.5px] font-bold tabular-nums opacity-90 ${meta.yearText}`}>
                      {h.year}
                    </p>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

const socialHref = (kind, raw = "") => {
  const v = String(raw || "").trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  const handle = v.replace(/^@/, "");
  if (kind === "ig") return `https://instagram.com/${handle}`;
  if (kind === "yt") return `https://youtube.com/@${handle}`;
  if (kind === "fb") return `https://facebook.com/${handle}`;
  return `https://${v}`;
};

function ModalFrame({ title, subtitle, onClose, children }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#061326]/65 p-3 backdrop-blur-[3px] sm:p-6"
      role="dialog"
      aria-modal="true"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="flex max-h-[90dvh] w-full max-w-[520px] flex-col overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-slate-900/10">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-100 bg-[#0b1f3a] px-5 py-4 text-white">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold sm:text-lg">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-slate-300">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <LuX className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body
  );
}

function PasswordModal({ onClose, onSave }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCur, setShowCur] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setDone("");
    if (!currentPassword || !newPassword || !confirmPassword) {
      return setError("Fill in all password fields.");
    }
    if (newPassword.length < 6) {
      return setError("New password must be at least 6 characters.");
    }
    if (newPassword !== confirmPassword) {
      return setError("Passwords do not match.");
    }
    if (newPassword === currentPassword) {
      return setError("Choose a password different from your current one.");
    }
    setBusy(true);
    try {
      await onSave({ currentPassword, newPassword, confirmPassword });
      setDone("Password updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setTimeout(() => onClose(), 800);
    } catch (err) {
      setError(err.message || "Could not update password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalFrame title="Change password" subtitle="Update your team admin sign-in password" onClose={onClose}>
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="space-y-4 overflow-y-auto p-5">
          {error && <Alert tone="error">{error}</Alert>}
          {done && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
              <LuCheck className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
              {done}
            </div>
          )}

          <div>
            <label htmlFor="pw-cur" className={labelCls}>Current password</label>
            <div className="relative">
              <input
                id="pw-cur"
                type={showCur ? "text" : "password"}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => { setCurrentPassword(e.target.value); setError(""); }}
                className={`${inputCls} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowCur((v) => !v)}
                aria-label={showCur ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-[#0b1f3a]"
              >
                {showCur ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="pw-new" className={labelCls}>New password</label>
            <div className="relative">
              <input
                id="pw-new"
                type={showNew ? "text" : "password"}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => { setNewPassword(e.target.value); setError(""); }}
                placeholder="Min 6 characters"
                className={`${inputCls} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label={showNew ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 hover:text-[#0b1f3a]"
              >
                {showNew ? <LuEyeOff className="h-4 w-4" /> : <LuEye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="pw-conf" className={labelCls}>Confirm password</label>
            <input
              id="pw-conf"
              type={showNew ? "text" : "password"}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => { setConfirmPassword(e.target.value); setError(""); }}
              className={inputCls}
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0b1f3a] px-5 text-sm font-semibold text-white transition hover:bg-[#071529] disabled:opacity-60"
          >
            {busy && <LuLoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Update
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

function EditProfileModal({ form, set, onClose, onSubmit, saving, error }) {
  const currentYear = new Date().getFullYear();
  return (
    <ModalFrame title="Edit profile" subtitle="Update your team details and links" onClose={onClose}>
      <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
        <div className="space-y-4 overflow-y-auto p-5">
          {error && <Alert tone="error">{error}</Alert>}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className={labelCls} htmlFor="ep-name">Team name</label>
              <input
                id="ep-name"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={form.name}
                onChange={(e) => set("name", e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="ep-admin-name">Team admin name</label>
              <input
                id="ep-admin-name"
                type="text"
                required
                minLength={2}
                maxLength={100}
                value={form.adminName}
                onChange={(e) => set("adminName", e.target.value)}
                className={inputCls}
              />
            </div>
          </div>

          <div>
            <label className={labelCls} htmlFor="ep-tagline">Tagline</label>
            <input
              id="ep-tagline"
              type="text"
              maxLength={TAGLINE_MAX}
              value={form.tagline}
              onChange={(e) => set("tagline", e.target.value)}
              className={inputCls}
              placeholder="Optional"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <label className="block text-xs font-semibold text-slate-700" htmlFor="ep-bio">Bio</label>
              <span className="text-[11px] font-medium tabular-nums text-slate-400">
                {form.bio.length}/{BIO_MAX}
              </span>
            </div>
            <textarea
              id="ep-bio"
              rows={3}
              maxLength={BIO_MAX}
              value={form.bio}
              onChange={(e) => set("bio", e.target.value)}
              className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0b1f3a] focus:outline-none focus:ring-2 focus:ring-[#0b1f3a]/15 sm:text-sm"
              placeholder="Optional"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_130px]">
            <div>
              <label className={labelCls} htmlFor="ep-ground">Home ground</label>
              <input
                id="ep-ground"
                type="text"
                maxLength={160}
                value={form.homeGround}
                onChange={(e) => set("homeGround", e.target.value)}
                className={inputCls}
                placeholder="Optional"
              />
            </div>
            <div>
              <label className={labelCls} htmlFor="ep-year">Founded</label>
              <input
                id="ep-year"
                type="number"
                min={1900}
                max={currentYear}
                value={form.foundedYear}
                onChange={(e) => set("foundedYear", e.target.value)}
                className={inputCls}
                placeholder="YYYY"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Social &amp; contact</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls} htmlFor="ep-ig">Instagram</label>
                <input
                  id="ep-ig"
                  type="text"
                  maxLength={255}
                  value={form.instagramUrl}
                  onChange={(e) => set("instagramUrl", e.target.value)}
                  className={inputCls}
                  placeholder="@handle or URL"
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="ep-yt">YouTube</label>
                <input
                  id="ep-yt"
                  type="text"
                  maxLength={255}
                  value={form.youtubeUrl}
                  onChange={(e) => set("youtubeUrl", e.target.value)}
                  className={inputCls}
                  placeholder="@handle or URL"
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="ep-fb">Facebook</label>
                <input
                  id="ep-fb"
                  type="text"
                  maxLength={255}
                  value={form.facebookUrl}
                  onChange={(e) => set("facebookUrl", e.target.value)}
                  className={inputCls}
                  placeholder="URL"
                />
              </div>
              <div>
                <label className={labelCls} htmlFor="ep-phone">Phone</label>
                <input
                  id="ep-phone"
                  type="tel"
                  maxLength={20}
                  value={form.contactPhone}
                  onChange={(e) => set("contactPhone", e.target.value)}
                  className={inputCls}
                  placeholder="Optional"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#0b1f3a] px-5 text-sm font-semibold text-white transition hover:bg-[#071529] disabled:opacity-60"
          >
            {saving && <LuLoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Save
          </button>
        </div>
      </form>
    </ModalFrame>
  );
}

/** Social-style Team Profile page: clean cover, avatar with camera upload, stats, bio, and on-demand edit/password modals. */
const Profile = ({ team, onChanged, openPasswordSignal = 0 }) => {
  const [form, setForm] = useState(() => toForm(team));
  const [editing, setEditing] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState("");
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverPreview, setCoverPreview] = useState(null);
  const [adminPhotoBusy, setAdminPhotoBusy] = useState(false);
  const [adminPhotoPreview, setAdminPhotoPreview] = useState(null);
  const [toast, setToast] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [preview, setPreview] = useState(null);
  const [crop, setCrop] = useState(null);
  const [coverCrop, setCoverCrop] = useState(null);
  const [adminCrop, setAdminCrop] = useState(null);
  const input = useRef(null);
  const coverInput = useRef(null);
  const adminPhotoInput = useRef(null);

  useEffect(() => {
    if (team) setForm(toForm(team));
  }, [team]);

  useEffect(() => {
    if (openPasswordSignal > 0) setShowPassword(true);
  }, [openPasswordSignal]);

  useEffect(() => () => crop && URL.revokeObjectURL(crop.url), [crop]);
  useEffect(() => () => coverCrop && URL.revokeObjectURL(coverCrop.url), [coverCrop]);
  useEffect(() => () => adminCrop && URL.revokeObjectURL(adminCrop.url), [adminCrop]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => () => coverPreview && URL.revokeObjectURL(coverPreview), [coverPreview]);
  useEffect(() => () => adminPhotoPreview && URL.revokeObjectURL(adminPhotoPreview), [adminPhotoPreview]);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(""), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  if (!team) return <Spinner />;

  const set = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaveError("");
  };

  const openEdit = () => {
    setForm(toForm(team));
    setSaveError("");
    setEditing(true);
  };

  const pickFile = (e) => {
    const file = e.target.files && e.target.files[0];
    if (input.current) input.current.value = "";
    if (!file) return;
    if (!/^image\//.test(file.type)) return setLogoError("Choose a PNG or JPG image.");
    setLogoError("");
    setCrop({ url: URL.createObjectURL(file), name: file.name });
  };

  const uploadCropped = async (croppedFile) => {
    setCrop(null);
    setLogoError("");
    setPreview(URL.createObjectURL(croppedFile));
    setLogoBusy(true);
    try {
      const res = await adminApi.updateTeamLogo(croppedFile, localStorage.getItem("authToken"));
      if (res.status !== 200) throw new Error("Could not update logo.");
      setToast("Logo updated");
      if (onChanged) onChanged();
    } catch (err) {
      setLogoError(err.response?.data?.message || err.message || "Could not update logo.");
    } finally {
      setLogoBusy(false);
    }
  };

  const pickCover = (e) => {
    const file = e.target.files && e.target.files[0];
    if (coverInput.current) coverInput.current.value = "";
    if (!file) return;
    if (!/^image\//.test(file.type)) return setLogoError("Choose a PNG, JPG or WebP image.");
    setLogoError("");
    setCoverCrop({ url: URL.createObjectURL(file), name: file.name });
  };

  const uploadCroppedCover = async (croppedFile) => {
    setCoverCrop(null);
    setLogoError("");
    setCoverPreview(URL.createObjectURL(croppedFile));
    setCoverBusy(true);
    try {
      const res = await adminApi.updateTeamCover(croppedFile, localStorage.getItem("authToken"));
      if (res.status !== 200) throw new Error("Could not update cover photo.");
      setToast("Cover photo updated");
      if (onChanged) onChanged();
    } catch (err) {
      setCoverPreview(null);
      setLogoError(err.response?.data?.message || err.message || "Could not update cover photo.");
    } finally {
      setCoverBusy(false);
    }
  };

  const pickAdminPhoto = (e) => {
    const file = e.target.files && e.target.files[0];
    if (adminPhotoInput.current) adminPhotoInput.current.value = "";
    if (!file) return;
    if (!/^image\//.test(file.type)) return setLogoError("Choose a PNG, JPG or WebP image.");
    setLogoError("");
    setAdminCrop({ url: URL.createObjectURL(file), name: file.name });
  };

  const uploadCroppedAdminPhoto = async (croppedFile) => {
    setAdminCrop(null);
    setLogoError("");
    setAdminPhotoPreview(URL.createObjectURL(croppedFile));
    setAdminPhotoBusy(true);
    try {
      const res = await adminApi.updateAdminPhoto(croppedFile, localStorage.getItem("authToken"));
      if (res.status !== 200) throw new Error("Could not update admin photo.");
      setToast("Admin photo updated");
      if (onChanged) onChanged();
    } catch (err) {
      setAdminPhotoPreview(null);
      setLogoError(err.response?.data?.message || err.message || "Could not update admin photo.");
    } finally {
      setAdminPhotoBusy(false);
    }
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaveError("");
    setSaving(true);
    try {
      await teamNewsApi.updateProfile({
        name: form.name.trim(),
        ...(form.adminName.trim() ? { adminName: form.adminName.trim() } : {}),
        tagline: form.tagline.trim(),
        bio: form.bio.trim(),
        homeGround: form.homeGround.trim(),
        foundedYear: form.foundedYear === "" ? null : Number(form.foundedYear),
        instagramUrl: form.instagramUrl.trim(),
        youtubeUrl: form.youtubeUrl.trim(),
        facebookUrl: form.facebookUrl.trim(),
        contactPhone: form.contactPhone.trim(),
      });
      setEditing(false);
      setToast("Profile updated");
      if (onChanged) onChanged();
    } catch (err) {
      setSaveError(err.message || "Could not save profile.");
    } finally {
      setSaving(false);
    }
  };

  const playerCount = Array.isArray(team.players) ? team.players.length : 0;
  const honours = Array.isArray(team.honours) ? team.honours : [];
  const championsCount = honours.filter((h) => Number(h.position) === 1).length;
  const stats = [
    ["Players", playerCount],
    ["Matches", team.played ?? 0],
    ["Won", team.won ?? 0],
    ["Titles", Math.max(team.titles ?? 0, championsCount)],
  ];

  const links = [
    team.instagramUrl && { key: "ig", label: "Instagram", href: socialHref("ig", team.instagramUrl), Icon: LuInstagram },
    team.youtubeUrl && { key: "yt", label: "YouTube", href: socialHref("yt", team.youtubeUrl), Icon: LuYoutube },
    team.facebookUrl && { key: "fb", label: "Facebook", href: socialHref("fb", team.facebookUrl), Icon: LuGlobe },
    team.contactPhone && { key: "tel", label: team.contactPhone, href: `tel:${team.contactPhone}`, Icon: LuPhone },
  ].filter(Boolean);

  const coverSrc = coverPreview || fileUrl(team.coverImage);
  const adminPhotoSrc = adminPhotoPreview || fileUrl(team.admin?.photo);
  const adminInitials = String(team.admin?.name || "A")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "")
    .join("");

  return (
    <div className="mx-auto max-w-3xl space-y-4 pb-10">
      {toast && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
          <LuCheck className="h-4 w-4" strokeWidth={3} aria-hidden="true" />
          {toast}
        </div>
      )}
      {logoError && <Alert tone="error">{logoError}</Alert>}

      {/* Social-Style Profile Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Team Cover Banner — pure 2:1 frame matching ImageCropper with zero clamping */}
        <div className="relative aspect-[2/1] w-full overflow-hidden bg-gradient-to-br from-[#061326] via-[#0b1f3a] to-[#153560]">
          {coverSrc && (
            <>
              <img
                src={coverSrc}
                alt={`${team.name} cover`}
                className="h-full w-full object-cover object-center"
              />
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-black/15"
                aria-hidden="true"
              />
            </>
          )}

          <input
            ref={coverInput}
            type="file"
            accept="image/*"
            className="sr-only"
            id="team-cover"
            onChange={pickCover}
          />
          <button
            type="button"
            disabled={coverBusy}
            onClick={() => coverInput.current && coverInput.current.click()}
            className="absolute right-3 top-3 inline-flex h-8 items-center gap-1.5 rounded-full bg-slate-950/65 px-3 text-[11px] font-semibold text-white ring-1 ring-inset ring-white/25 backdrop-blur-sm transition hover:bg-slate-950/85 disabled:opacity-60"
          >
            {coverBusy ? (
              <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <LuCamera className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{coverSrc ? "Change cover" : "Add cover"}</span>
          </button>

          <span className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/50 to-transparent" aria-hidden="true" />
        </div>

        {/* Avatar + Actions + Identity */}
        <div className="px-4 pb-5 sm:px-6 sm:pb-6">
          <div className="relative -mt-12 flex items-end justify-between gap-3 sm:-mt-14">
            {/* Avatar with direct camera upload button */}
            <div className="relative shrink-0">
              <div className="rounded-full bg-white p-1 shadow-md ring-1 ring-slate-200/80">
                {preview ? (
                  <img
                    src={preview}
                    alt={team.name}
                    className="h-20 w-20 rounded-full object-cover sm:h-24 sm:w-24"
                  />
                ) : (
                  <>
                    <span className="sm:hidden">
                      <TeamLogo team={team} size={80} />
                    </span>
                    <span className="hidden sm:inline-flex">
                      <TeamLogo team={team} size={96} />
                    </span>
                  </>
                )}
              </div>
              <input ref={input} type="file" accept="image/*" className="sr-only" id="team-logo" onChange={pickFile} />
              <button
                type="button"
                disabled={logoBusy}
                onClick={() => input.current && input.current.click()}
                aria-label={team.logo ? "Change logo" : "Upload logo"}
                title={team.logo ? "Change logo" : "Upload logo"}
                className="absolute bottom-0.5 right-0.5 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0b1f3a] text-white shadow-md ring-2 ring-white transition hover:bg-[#132f57] disabled:opacity-60"
              >
                {logoBusy ? (
                  <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LuCamera className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>

            {/* Action buttons — Edit profile & on-demand Password */}
            <div className="flex items-center gap-2 pb-1">
              <button
                type="button"
                onClick={openEdit}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0b1f3a] px-3.5 text-xs font-semibold text-white transition hover:bg-[#071529] sm:text-[13px]"
              >
                <LuPencil className="h-3.5 w-3.5" aria-hidden="true" />
                Edit profile
              </button>
              <button
                type="button"
                onClick={() => setShowPassword(true)}
                aria-label="Change password"
                title="Change password"
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:px-3"
              >
                <LuKeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Password</span>
              </button>
            </div>
          </div>

          {/* Name, Tagline, Bio */}
          <div className="mt-3.5">
            <h1 className="text-xl font-extrabold tracking-tight text-[#0b1f3a] sm:text-2xl">
              <TeamName name={team.name} />
            </h1>
            {team.tagline && (
              <p className="mt-0.5 text-sm font-medium text-slate-600">{team.tagline}</p>
            )}

            {(team.village || team.homeGround || team.foundedYear) && (
              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                {(team.homeGround || team.village) && (
                  <span className="inline-flex items-center gap-1">
                    <LuMapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    {team.homeGround || team.village}
                  </span>
                )}
                {team.foundedYear && (
                  <span className="inline-flex items-center gap-1">
                    <LuCalendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    Est. {team.foundedYear}
                  </span>
                )}
              </div>
            )}

            {team.bio ? (
              <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{team.bio}</p>
            ) : (
              <button
                type="button"
                onClick={openEdit}
                className="mt-3 text-xs font-semibold text-[#0f3460] hover:underline"
              >
                + Add a short club bio
              </button>
            )}
          </div>

          {/* Clean Social / Contact Pills */}
          {links.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {links.map(({ key, label, href, Icon }) => (
                <a
                  key={key}
                  href={href}
                  target={key === "tel" ? undefined : "_blank"}
                  rel={key === "tel" ? undefined : "noopener noreferrer"}
                  className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-white hover:text-[#0b1f3a]"
                >
                  <Icon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                  {label}
                </a>
              ))}
            </div>
          )}

          {/* Crisp Instagram-style Horizontal Stats Bar */}
          <dl className="mt-5 grid grid-cols-4 divide-x divide-slate-100 rounded-xl border border-slate-100 bg-slate-50/80 py-3 text-center">
            {stats.map(([label, val]) => (
              <div key={label} className="px-1">
                <dd className="text-lg font-extrabold leading-none tabular-nums text-[#0b1f3a] sm:text-xl">
                  {val}
                </dd>
                <dt className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500 sm:text-[11px]">
                  {label}
                </dt>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Team Admin Photo Card */}
      {team.admin && (
        <section className="flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-4 py-4 shadow-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
            <div className="relative shrink-0">
              {adminPhotoSrc ? (
                <img
                  src={adminPhotoSrc}
                  alt={team.admin.name}
                  className="h-14 w-14 rounded-full bg-slate-100 object-cover ring-2 ring-slate-200 sm:h-16 sm:w-16"
                />
              ) : (
                <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-[#0b1f3a] text-base font-bold text-[#d4af57] ring-2 ring-slate-200 sm:h-16 sm:w-16">
                  {adminInitials || "A"}
                </span>
              )}
              <input
                ref={adminPhotoInput}
                type="file"
                accept="image/*"
                className="sr-only"
                id="admin-photo"
                onChange={pickAdminPhoto}
              />
              <button
                type="button"
                disabled={adminPhotoBusy}
                onClick={() => adminPhotoInput.current && adminPhotoInput.current.click()}
                aria-label="Upload admin photo"
                title="Upload admin photo"
                className="absolute -bottom-0.5 -right-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#0b1f3a] text-white shadow ring-2 ring-white transition hover:bg-[#132f57] disabled:opacity-60"
              >
                {adminPhotoBusy ? (
                  <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LuCamera className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#b8922f]">Team Admin</p>
              <p className="truncate text-sm font-bold text-[#0b1f3a] sm:text-base">{team.admin.name}</p>
              <p className="text-xs text-slate-500">Shown next to Captain &amp; Vice-Captain on your team page</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              disabled={adminPhotoBusy}
              onClick={() => adminPhotoInput.current && adminPhotoInput.current.click()}
              className="hidden rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60 sm:inline-flex"
            >
              {adminPhotoSrc ? "Change photo" : "Add photo"}
            </button>
            <button
              type="button"
              onClick={openEdit}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <LuPencil className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Edit</span>
            </button>
          </div>
        </section>
      )}

      {/* Titles Won Trophy Shelf */}
      <TitlesWonCard honours={honours} />

      {editing && (
        <EditProfileModal
          form={form}
          set={set}
          onClose={() => setEditing(false)}
          onSubmit={saveProfile}
          saving={saving}
          error={saveError}
        />
      )}

      {showPassword && (
        <PasswordModal
          onClose={() => setShowPassword(false)}
          onSave={teamNewsApi.updatePassword}
        />
      )}

      {crop && (
        <ImageCropper
          src={crop.url}
          fileName={crop.name}
          title="Crop team logo"
          shape="round"
          onCancel={() => setCrop(null)}
          onDone={uploadCropped}
        />
      )}

      {coverCrop && (
        <ImageCropper
          src={coverCrop.url}
          fileName={coverCrop.name}
          title="Crop cover photo"
          hint="Exact same frame shown on phone & PC"
          shape="rect"
          aspect={2}
          outputWidth={1500}
          onCancel={() => setCoverCrop(null)}
          onDone={uploadCroppedCover}
        />
      )}

      {adminCrop && (
        <ImageCropper
          src={adminCrop.url}
          fileName={adminCrop.name}
          title="Crop admin photo"
          hint="Drag to position · Zoom to frame face"
          shape="round"
          onCancel={() => setAdminCrop(null)}
          onDone={uploadCroppedAdminPhoto}
        />
      )}
    </div>
  );
};

export default Profile;
