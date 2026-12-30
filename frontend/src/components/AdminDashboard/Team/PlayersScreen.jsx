// My Players: team admin adds, edits and removes players with a mobile-first 3-step cricket profile wizard.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  LuArrowLeft,
  LuArrowRight,
  LuCamera,
  LuCheck,
  LuFlame,
  LuLoaderCircle,
  LuMapPin,
  LuPencil,
  LuPhone,
  LuSearch,
  LuShield,
  LuTrash2,
  LuUserPlus,
  LuUsers,
  LuX,
  LuZap,
} from "react-icons/lu";
import teamAdminApi from "../../../api/teamAdminApi";
import { cx } from "../../ui/kit";
import ImageCropper from "../../ui/ImageCropper";
import { Avatar, Banner, Pill, Spinner } from "./common";
import MonthlyStarBadge from "../../Public/MonthlyStarBadge";

const SQUAD_MIN = 11;
const BIO_MAX = 400;

const STEPS = [
  { id: 0, label: "Basic", hint: "Photo, name & contact" },
  { id: 1, label: "Cricket", hint: "Role, hand & bowling style" },
  { id: 2, label: "Profile", hint: "Birthdate, jersey & bio" },
];

const ROLES = [
  { id: "batsman", label: "Batsman", desc: "Specialist batter", icon: LuFlame },
  { id: "bowler", label: "Bowler", desc: "Pace or spin attack", icon: LuZap },
  { id: "all_rounder", label: "All-rounder", desc: "Bats & bowls", icon: LuUsers },
  { id: "wicket_keeper", label: "Wicket-keeper", desc: "Keeps & bats", icon: LuShield },
];

const ROLE_LABEL = {
  batsman: "Batsman",
  bowler: "Bowler",
  all_rounder: "All-rounder",
  wicket_keeper: "Wicket-keeper",
};

const ROLE_BADGE = {
  batsman: "bg-orange-50 text-orange-700 ring-orange-200/80",
  bowler: "bg-sky-50 text-sky-700 ring-sky-200/80",
  all_rounder: "bg-violet-50 text-violet-700 ring-violet-200/80",
  wicket_keeper: "bg-emerald-50 text-emerald-700 ring-emerald-200/80",
};

const BAT_HANDS = [
  { id: "right_hand", label: "Right-handed", short: "RHB" },
  { id: "left_hand", label: "Left-handed", short: "LHB" },
];

const BOWL_ARMS = [
  { id: "right_arm", label: "Right-arm", short: "RA" },
  { id: "left_arm", label: "Left-arm", short: "LA" },
];

const BOWL_TYPES_BY_ARM = {
  right_arm: [
    { id: "fast", label: "Fast (Pace)" },
    { id: "medium_fast", label: "Medium-fast" },
    { id: "medium", label: "Medium" },
    { id: "off_spin", label: "Off spin" },
    { id: "leg_spin", label: "Leg spin" },
  ],
  left_arm: [
    { id: "fast", label: "Fast (Pace)" },
    { id: "medium_fast", label: "Medium-fast" },
    { id: "medium", label: "Medium" },
    { id: "slow_orthodox", label: "Orthodox spin" },
    { id: "chinaman", label: "Wrist spin (Chinaman)" },
  ],
};

const BOWL_TYPE_LABEL = {
  fast: "Fast",
  medium_fast: "Medium-fast",
  medium: "Medium",
  off_spin: "Off spin",
  leg_spin: "Leg spin",
  slow_orthodox: "Orthodox spin",
  chinaman: "Wrist spin",
};

const BAT_POSITIONS = [
  { id: "opener", label: "Opener" },
  { id: "top_order", label: "Top order" },
  { id: "middle_order", label: "Middle order" },
  { id: "finisher", label: "Finisher" },
  { id: "lower_order", label: "Lower order" },
];

const ROLE_FILTERS = [
  { id: "all", label: "All" },
  { id: "batsman", label: "Batsmen" },
  { id: "bowler", label: "Bowlers" },
  { id: "all_rounder", label: "All-rounders" },
  { id: "wicket_keeper", label: "Keepers" },
];

const blank = {
  firstName: "",
  middleName: "",
  lastName: "",
  mobile: "",
  email: "",
  photo: null,
  playingRole: "",
  battingStyle: "",
  bowlingArm: "",
  bowlingStyle: "",
  battingPosition: "",
  isWicketKeeper: false,
  dateOfBirth: "",
  jerseyNumber: "",
  city: "",
  bio: "",
};

const inputClass =
  "block h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-orange-500 focus:outline-none focus:ring-4 focus:ring-orange-500/10 disabled:bg-slate-50 disabled:text-slate-400 sm:text-sm";

const labelClass = "mb-1.5 block text-xs font-semibold text-slate-700";

function splitLegacyName(full = "") {
  const parts = String(full || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", middleName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], middleName: "", lastName: "" };
  if (parts.length === 2) return { firstName: parts[0], middleName: "", lastName: parts[1] };
  return { firstName: parts[0], middleName: parts.slice(1, -1).join(" "), lastName: parts[parts.length - 1] };
}

function toFormState(player) {
  if (!player) return blank;
  const fallback = splitLegacyName(player.name);
  return {
    firstName: player.firstName || fallback.firstName || "",
    middleName: player.middleName ?? (player.firstName ? "" : fallback.middleName),
    lastName: player.lastName ?? (player.firstName ? "" : fallback.lastName),
    mobile: player.mobile || "",
    email: player.email || "",
    photo: null,
    playingRole: player.playingRole || "",
    battingStyle: player.battingStyle || "",
    bowlingArm: player.bowlingArm || "",
    bowlingStyle: player.bowlingStyle || "",
    battingPosition: player.battingPosition || "",
    isWicketKeeper: !!player.isWicketKeeper,
    dateOfBirth: player.dateOfBirth || "",
    jerseyNumber: player.jerseyNumber == null ? "" : String(player.jerseyNumber),
    city: player.city || "",
    bio: player.bio || "",
  };
}

function ageFromDob(dob) {
  if (!dob || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) return null;
  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age -= 1;
  return age >= 0 && age <= 110 ? age : null;
}

function styleSummary(p) {
  const parts = [];
  if (p.battingStyle === "right_hand") parts.push("RHB");
  if (p.battingStyle === "left_hand") parts.push("LHB");
  if (p.bowlingArm && p.bowlingStyle) {
    const arm = p.bowlingArm === "right_arm" ? "Right-arm" : "Left-arm";
    const type = BOWL_TYPE_LABEL[p.bowlingStyle] || "";
    parts.push(`${arm} ${type}`.trim());
  } else if (p.bowlingArm) {
    parts.push(p.bowlingArm === "right_arm" ? "Right-arm bowler" : "Left-arm bowler");
  }
  return parts.join(" · ");
}

function digitsOf(raw) {
  let d = String(raw || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  return d;
}

const todayIso = () => new Date().toISOString().slice(0, 10);

const PlayerForm = ({ player, onSaved, onClose }) => {
  const editing = !!player;
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(() => toFormState(player));
  const [preview, setPreview] = useState(null);
  const [crop, setCrop] = useState(null); // { url, name }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const bodyRef = useRef(null);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  useEffect(() => () => crop && URL.revokeObjectURL(crop.url), [crop]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [busy, onClose]);

  const scrollTop = () => {
    if (bodyRef.current) bodyRef.current.scrollTo({ top: 0, behavior: "smooth" });
  };

  const set = (key) => (e) => {
    setError("");
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  const pick = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      setError("Choose an image file (JPG or PNG).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("That photo is too big. Choose one under 10 MB.");
      return;
    }
    setError("");
    setCrop({ url: URL.createObjectURL(file), name: file.name });
  };

  const applyCrop = (croppedFile) => {
    setCrop(null);
    setForm((f) => ({ ...f, photo: croppedFile }));
    setPreview(URL.createObjectURL(croppedFile));
  };

  const clearSelectedPhoto = () => {
    setForm((f) => ({ ...f, photo: null }));
    setPreview(null);
  };

  const selectRole = (roleId) => {
    setError("");
    setForm((f) => ({
      ...f,
      playingRole: roleId,
      bowlingArm: roleId === "batsman" || roleId === "wicket_keeper" ? "" : f.bowlingArm,
      bowlingStyle: roleId === "batsman" || roleId === "wicket_keeper" ? "" : f.bowlingStyle,
      isWicketKeeper: roleId === "wicket_keeper" ? true : roleId === "batsman" ? f.isWicketKeeper : false,
    }));
  };

  const selectBowlingArm = (arm) => {
    setError("");
    setForm((f) => {
      const validForNewArm = (BOWL_TYPES_BY_ARM[arm] || []).some((t) => t.id === f.bowlingStyle);
      return {
        ...f,
        bowlingArm: arm,
        bowlingStyle: validForNewArm ? f.bowlingStyle : "",
      };
    });
  };

  const validateStep = (s) => {
    if (s === 0) {
      if (!form.photo && !(player && player.photo)) return "Upload a player photo before continuing.";
      const fName = form.firstName.trim();
      const lName = form.lastName.trim();
      if (fName.length < 2) return "Enter the player's first name (at least 2 letters).";
      if (lName.length < 1) return "Enter the player's last name.";
      if (!/^\d{10}$/.test(digitsOf(form.mobile))) return "Enter a valid 10-digit mobile number.";
      const em = form.email.trim();
      if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return "That email address does not look right.";
      return "";
    }
    if (s === 1) {
      if (!form.playingRole) return "Select the player's playing role.";
      if (["batsman", "all_rounder", "wicket_keeper"].includes(form.playingRole) && !form.battingStyle) {
        return "Choose whether the player bats right-handed or left-handed.";
      }
      if (["bowler", "all_rounder"].includes(form.playingRole)) {
        if (!form.bowlingArm) return "Choose whether the player bowls right-arm or left-arm.";
        if (!form.bowlingStyle) return "Select the bowling type (pace, medium, spin, etc.).";
      }
      return "";
    }
    if (s === 2) {
      if (!form.dateOfBirth) return "Select the player's date of birth.";
      if (form.dateOfBirth > todayIso()) return "Date of birth cannot be in the future.";
      const j = form.jerseyNumber.trim();
      if (!j) return "Enter the player's jersey number (0 to 999).";
      if (!/^\d{1,3}$/.test(j) || Number(j) < 0 || Number(j) > 999) {
        return "Jersey number must be between 0 and 999.";
      }
      if (!form.city.trim()) return "Enter the player's city or village.";
      if (form.bio.length > BIO_MAX) return `Bio must be ${BIO_MAX} characters or less.`;
      return "";
    }
    return "";
  };

  const goNext = () => {
    const msg = validateStep(step);
    if (msg) {
      setError(msg);
      scrollTop();
      return;
    }
    setError("");
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
    scrollTop();
  };

  const goBack = () => {
    setError("");
    setStep((s) => Math.max(0, s - 1));
    scrollTop();
  };

  const jumpTo = (target) => {
    if (target < step) {
      setError("");
      setStep(target);
      scrollTop();
    } else if (target > step) {
      const msg = validateStep(step);
      if (msg) {
        setError(msg);
        scrollTop();
        return;
      }
      if (target === 2 && step === 0) {
        const msg1 = validateStep(1);
        if (msg1) {
          setError(msg1);
          setStep(1);
          scrollTop();
          return;
        }
      }
      setError("");
      setStep(target);
      scrollTop();
    }
  };

  const savePlayer = async () => {
    if (busy) return;
    for (let s = 0; s < STEPS.length; s += 1) {
      const msg = validateStep(s);
      if (msg) {
        setStep(s);
        setError(msg);
        scrollTop();
        return;
      }
    }
    setBusy(true);
    setError("");
    try {
      const fullName = [form.firstName, form.middleName, form.lastName].map((v) => v.trim()).filter(Boolean).join(" ");
      const payload = { ...form, name: fullName };
      const saved = editing
        ? await teamAdminApi.updatePlayer(player.id, payload)
        : await teamAdminApi.addPlayer(payload);
      onSaved(saved, editing);
    } catch (err) {
      setError(err.message);
      scrollTop();
      setBusy(false);
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (step < STEPS.length - 1) goNext();
  };

  const fullNamePreview = [form.firstName, form.middleName, form.lastName].map((v) => v.trim()).filter(Boolean).join(" ");
  const shownPhoto = preview || (player && player.photo);
  const needsBattingHand = ["batsman", "all_rounder", "wicket_keeper"].includes(form.playingRole);
  const needsBowling = ["bowler", "all_rounder"].includes(form.playingRole);
  const bowlingTypes = form.bowlingArm ? BOWL_TYPES_BY_ARM[form.bowlingArm] || [] : [];
  const age = ageFromDob(form.dateOfBirth);
  const progressPct = Math.round(((step + 1) / STEPS.length) * 100);

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-end justify-center pt-[max(0.75rem,env(safe-area-inset-top))] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editing ? "Edit player" : "Add player"}
    >
      <div
        className="absolute inset-0 animate-fade-in bg-slate-950/60 backdrop-blur-[2px]"
        onClick={busy ? undefined : onClose}
      />

      <form
        onSubmit={submit}
        noValidate
        className="relative flex max-h-[88dvh] w-full animate-pop-in flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:max-h-[90dvh] sm:max-w-lg sm:rounded-2xl"
      >
        {/* Drag handle for phone bottom sheet */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-slate-200" />
        </div>

        {/* Header */}
        <div className="border-b border-slate-100 px-5 pb-3.5 pt-2.5 sm:pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-bold tracking-tight text-slate-900">
                {editing ? "Edit player" : "Add cricket player"}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Step {step + 1} of {STEPS.length} · {STEPS[step].hint}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="-mr-1.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
              aria-label="Close"
            >
              <LuX className="h-5 w-5" />
            </button>
          </div>

          {/* Step pills */}
          <div className="mt-3 grid grid-cols-3 gap-2">
            {STEPS.map((s) => {
              const isCurrent = s.id === step;
              const isDone = s.id < step;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => jumpTo(s.id)}
                  className={cx(
                    "flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors",
                    isCurrent
                      ? "bg-slate-900 text-white"
                      : isDone
                        ? "bg-orange-50 text-orange-700 hover:bg-orange-100"
                        : "bg-slate-100 text-slate-500 hover:bg-slate-200/70"
                  )}
                >
                  {isDone ? (
                    <LuCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <span className="tabular text-[11px] opacity-80">{s.id + 1}.</span>
                  )}
                  <span className="truncate">{s.label}</span>
                </button>
              );
            })}
          </div>

          {/* Thin progress track */}
          <div className="mt-3 h-1 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <div
              className="h-full rounded-full bg-orange-500 transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Scrollable step body */}
        <div ref={bodyRef} className="flex-1 overflow-y-auto px-5 py-5">
          {error && (
            <div className="mb-4">
              <Banner tone="error">{error}</Banner>
            </div>
          )}

          {/* STEP 1: Basic Info */}
          {step === 0 && (
            <div className="animate-fade-up space-y-4">
              {/* Centered photo uploader */}
              <div className="flex flex-col items-center pb-1">
                <label className="group relative cursor-pointer">
                  <div className="rounded-full ring-2 ring-slate-200 transition group-hover:ring-orange-400">
                    <Avatar name={fullNamePreview || "?"} photo={shownPhoto} size={76} />
                  </div>
                  <span className="absolute bottom-0 right-0 flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-white shadow-sm ring-2 ring-white transition-colors group-hover:bg-orange-600">
                    <LuCamera className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <input type="file" accept="image/*" className="sr-only" onChange={pick} />
                </label>
                <div className="mt-2 flex items-center gap-2">
                  <label className="cursor-pointer text-xs font-semibold text-orange-600 hover:text-orange-700">
                    {shownPhoto ? "Change photo" : "Upload photo"}
                    {!shownPhoto && <span className="ml-0.5 text-orange-600">*</span>}
                    <input type="file" accept="image/*" className="sr-only" onChange={pick} />
                  </label>
                  {preview && (
                    <>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <button
                        type="button"
                        onClick={clearSelectedPhoto}
                        className="text-xs font-medium text-slate-500 hover:text-slate-800"
                      >
                        Undo
                      </button>
                    </>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Required <span className="text-orange-600">*</span> · Max 5 MB
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <label htmlFor="pl-first" className={labelClass}>
                    First name <span className="text-orange-600">*</span>
                  </label>
                  <input
                    id="pl-first"
                    className={inputClass}
                    value={form.firstName}
                    onChange={set("firstName")}
                    autoComplete="off"
                    maxLength={60}
                    placeholder="First name"
                  />
                </div>
                <div>
                  <label htmlFor="pl-middle" className={labelClass}>
                    Middle name <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="pl-middle"
                    className={inputClass}
                    value={form.middleName}
                    onChange={set("middleName")}
                    autoComplete="off"
                    maxLength={60}
                    placeholder="Middle name"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="pl-last" className={labelClass}>
                  Last name <span className="text-orange-600">*</span>
                </label>
                <input
                  id="pl-last"
                  className={inputClass}
                  value={form.lastName}
                  onChange={set("lastName")}
                  autoComplete="off"
                  maxLength={60}
                  placeholder="Last name"
                />
              </div>

              <div>
                <label htmlFor="pl-mobile" className={labelClass}>
                  Mobile number <span className="text-orange-600">*</span>
                </label>
                <input
                  id="pl-mobile"
                  className={inputClass}
                  value={form.mobile}
                  onChange={set("mobile")}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Enter mobile number"
                />
              </div>

              <div>
                <label htmlFor="pl-email" className={labelClass}>
                  Email <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="pl-email"
                  type="email"
                  className={inputClass}
                  value={form.email}
                  onChange={set("email")}
                  autoComplete="off"
                  placeholder="Enter email address"
                />
              </div>
            </div>
          )}

          {/* STEP 2: Cricket Role & Style */}
          {step === 1 && (
            <div className="animate-fade-up space-y-5">
              <div>
                <p className={labelClass}>
                  Playing role <span className="text-orange-600">*</span>
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  {ROLES.map((r) => {
                    const active = form.playingRole === r.id;
                    const Icon = r.icon;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => selectRole(r.id)}
                        className={cx(
                          "flex flex-col items-start rounded-xl border p-3 text-left transition-all",
                          active
                            ? "border-orange-500 bg-orange-50/70 ring-2 ring-orange-500/20"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                        )}
                      >
                        <span
                          className={cx(
                            "flex h-8 w-8 items-center justify-center rounded-lg",
                            active ? "bg-orange-600 text-white" : "bg-slate-100 text-slate-500"
                          )}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className={cx("mt-2 text-sm font-bold", active ? "text-slate-900" : "text-slate-800")}>
                          {r.label}
                        </span>
                        <span className="text-[11px] text-slate-500">{r.desc}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Batsman / All-rounder / WK: Batting hand */}
              {needsBattingHand && (
                <div className="animate-fade-up">
                  <p className={labelClass}>
                    Batting hand <span className="text-orange-600">*</span>
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {BAT_HANDS.map((h) => {
                      const active = form.battingStyle === h.id;
                      return (
                        <button
                          key={h.id}
                          type="button"
                          onClick={() => {
                            setError("");
                            setForm((f) => ({ ...f, battingStyle: h.id }));
                          }}
                          className={cx(
                            "flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-all",
                            active
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                          )}
                        >
                          <span>{h.label}</span>
                          <span className={cx("text-[10px] font-bold", active ? "text-orange-400" : "text-slate-400")}>
                            {h.short}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Batsman optional WK toggle */}
              {form.playingRole === "batsman" && (
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Also keeps wicket</p>
                    <p className="text-[11px] text-slate-500">Check if this batter can play as keeper</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={form.isWicketKeeper}
                    onChange={(e) => setForm((f) => ({ ...f, isWicketKeeper: e.target.checked }))}
                    className="h-5 w-5 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                  />
                </label>
              )}

              {/* Bowler / All-rounder: Bowling arm & type */}
              {needsBowling && (
                <div className="animate-fade-up space-y-4">
                  <div>
                    <p className={labelClass}>
                      Bowling arm <span className="text-orange-600">*</span>
                    </p>
                    <div className="grid grid-cols-2 gap-2.5">
                      {BOWL_ARMS.map((a) => {
                        const active = form.bowlingArm === a.id;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => selectBowlingArm(a.id)}
                            className={cx(
                              "flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-sm font-semibold transition-all",
                              active
                                ? "border-slate-900 bg-slate-900 text-white"
                                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                            )}
                          >
                            <span>{a.label}</span>
                            <span className={cx("text-[10px] font-bold", active ? "text-orange-400" : "text-slate-400")}>
                              {a.short}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {form.bowlingArm && (
                    <div className="animate-fade-up">
                      <p className={labelClass}>
                        Bowling type <span className="text-orange-600">*</span>
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {bowlingTypes.map((bt) => {
                          const active = form.bowlingStyle === bt.id;
                          return (
                            <button
                              key={bt.id}
                              type="button"
                              onClick={() => {
                                setError("");
                                setForm((f) => ({ ...f, bowlingStyle: bt.id }));
                              }}
                              className={cx(
                                "rounded-full border px-3.5 py-2 text-xs font-semibold transition-all",
                                active
                                  ? "border-orange-600 bg-orange-600 text-white shadow-sm"
                                  : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                              )}
                            >
                              {bt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Optional batting hand for pure bowler */}
                  {form.playingRole === "bowler" && (
                    <div>
                      <p className={labelClass}>
                        Batting hand <span className="font-normal text-slate-400">(optional)</span>
                      </p>
                      <div className="grid grid-cols-2 gap-2.5">
                        {BAT_HANDS.map((h) => {
                          const active = form.battingStyle === h.id;
                          return (
                            <button
                              key={h.id}
                              type="button"
                              onClick={() =>
                                setForm((f) => ({ ...f, battingStyle: f.battingStyle === h.id ? "" : h.id }))
                              }
                              className={cx(
                                "flex h-10 items-center justify-center rounded-xl border px-3 text-xs font-semibold transition-all",
                                active
                                  ? "border-orange-500 bg-orange-50 text-orange-700"
                                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                              )}
                            >
                              {h.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Batting order position */}
              {form.playingRole && (
                <div>
                  <p className={labelClass}>
                    Preferred batting position <span className="font-normal text-slate-400">(optional)</span>
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {BAT_POSITIONS.map((pos) => {
                      const active = form.battingPosition === pos.id;
                      return (
                        <button
                          key={pos.id}
                          type="button"
                          onClick={() =>
                            setForm((f) => ({ ...f, battingPosition: f.battingPosition === pos.id ? "" : pos.id }))
                          }
                          className={cx(
                            "rounded-full border px-3 py-1.5 text-xs font-semibold transition-all",
                            active
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          )}
                        >
                          {pos.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* STEP 3: Personal & Bio */}
          {step === 2 && (
            <div className="animate-fade-up space-y-4">
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="pl-dob" className="text-xs font-semibold text-slate-700">
                    Date of birth <span className="text-orange-600">*</span>
                  </label>
                  {age != null && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                      {age} yrs
                    </span>
                  )}
                </div>
                <input
                  id="pl-dob"
                  type="date"
                  max={todayIso()}
                  className={inputClass}
                  value={form.dateOfBirth}
                  onChange={set("dateOfBirth")}
                />
              </div>

              <div className="grid grid-cols-[110px_minmax(0,1fr)] gap-3">
                <div>
                  <label htmlFor="pl-jersey" className={labelClass}>
                    Jersey # <span className="text-orange-600">*</span>
                  </label>
                  <input
                    id="pl-jersey"
                    className={inputClass}
                    value={form.jerseyNumber}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, "").slice(0, 3);
                      setError("");
                      setForm((f) => ({ ...f, jerseyNumber: v }));
                    }}
                    inputMode="numeric"
                    placeholder="0–999"
                  />
                </div>
                <div>
                  <label htmlFor="pl-city" className={labelClass}>
                    City / Village <span className="text-orange-600">*</span>
                  </label>
                  <input
                    id="pl-city"
                    className={inputClass}
                    value={form.city}
                    onChange={set("city")}
                    maxLength={80}
                    placeholder="Enter city or village"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label htmlFor="pl-bio" className="text-xs font-semibold text-slate-700">
                    Bio / description <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <span className={cx("tabular text-[11px] font-medium", form.bio.length >= BIO_MAX ? "text-rose-600" : "text-slate-400")}>
                    {form.bio.length}/{BIO_MAX}
                  </span>
                </div>
                <textarea
                  id="pl-bio"
                  rows={3}
                  maxLength={BIO_MAX}
                  value={form.bio}
                  onChange={set("bio")}
                  placeholder="Playing style, strengths, achievements..."
                  className="block w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 transition-colors focus:border-orange-500 focus:outline-none focus:ring-4 focus:ring-orange-500/10 sm:text-sm"
                />
              </div>

              {/* Compact player summary preview */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5">
                <p className="mb-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Preview</p>
                <div className="flex items-center gap-3">
                  <Avatar name={fullNamePreview || "?"} photo={shownPhoto} size={46} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="truncate text-sm font-bold text-slate-900">{fullNamePreview || "Player name"}</p>
                      {form.jerseyNumber !== "" && (
                        <span className="tabular rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-bold text-white">
                          #{form.jerseyNumber}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      {form.playingRole && (
                        <span
                          className={cx(
                            "rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset",
                            ROLE_BADGE[form.playingRole]
                          )}
                        >
                          {ROLE_LABEL[form.playingRole]}
                        </span>
                      )}
                      {styleSummary(form) && (
                        <span className="text-[11px] font-medium text-slate-500">{styleSummary(form)}</span>
                      )}
                    </div>
                    {(age != null || form.city.trim()) && (
                      <p className="mt-1 text-[11px] text-slate-400">
                        {[age != null ? `${age} yrs` : null, form.city.trim() || null].filter(Boolean).join(" · ")}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky footer above phone gesture bar */}
        <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 bg-slate-50/70 px-5 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] sm:pb-4">
          {step === 0 ? (
            <button
              type="button"
              onClick={onClose}
              disabled={busy}
              className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
          ) : (
            <button
              type="button"
              onClick={goBack}
              disabled={busy}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              <LuArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          )}

          {step < STEPS.length - 1 ? (
            <button
              key="btn-next"
              type="button"
              onClick={goNext}
              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800 active:bg-slate-950"
            >
              Next
              <LuArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          ) : (
            <button
              key="btn-save"
              type="button"
              onClick={savePlayer}
              disabled={busy}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-orange-500 active:bg-orange-700 disabled:opacity-60"
            >
              {busy && <LuLoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {busy ? "Saving…" : editing ? "Save changes" : "Add player"}
            </button>
          )}
        </div>
      </form>
      {crop && (
        <ImageCropper
          src={crop.url}
          fileName={crop.name}
          title="Frame player's face"
          shape="round"
          onCancel={() => setCrop(null)}
          onDone={applyCrop}
        />
      )}
    </div>,
    document.body
  );
};

const PlayersScreen = () => {
  const [players, setPlayers] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [form, setForm] = useState(null); // null = closed, {} = add, { player } = edit
  const [removing, setRemoving] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setError("");
    try {
      setPlayers(await teamAdminApi.listPlayers());
    } catch (err) {
      setError(err.message);
      setPlayers([]);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const hasAnyRole = useMemo(() => (players || []).some((p) => p.playingRole), [players]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (players || []).filter((p) => {
      if (roleFilter !== "all") {
        if (roleFilter === "wicket_keeper") {
          if (p.playingRole !== "wicket_keeper" && !p.isWicketKeeper) return false;
        } else if (p.playingRole !== roleFilter) {
          return false;
        }
      }
      if (!q) return true;
      return (
        (p.name || "").toLowerCase().includes(q) ||
        (p.mobile || "").includes(q) ||
        (p.city || "").toLowerCase().includes(q) ||
        (ROLE_LABEL[p.playingRole] || "").toLowerCase().includes(q)
      );
    });
  }, [players, query, roleFilter]);

  const saved = (player, wasEdit) => {
    setPlayers((list) =>
      (wasEdit ? list.map((p) => (p.id === player.id ? player : p)) : [...list, player]).sort((a, b) =>
        (a.name || "").localeCompare(b.name || "")
      )
    );
    setNotice(wasEdit ? `${player.name} updated` : `${player.name} added to your team`);
    setForm(null);
  };

  const remove = async (player) => {
    setBusyId(player.id);
    setError("");
    try {
      await teamAdminApi.removePlayer(player.id);
      setPlayers((list) => list.filter((p) => p.id !== player.id));
      setNotice(`${player.name} removed`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
      setRemoving(null);
    }
  };

  const roleCounts = useMemo(() => {
    const out = { all: (players || []).length, batsman: 0, bowler: 0, all_rounder: 0, wicket_keeper: 0 };
    (players || []).forEach((p) => {
      if (p.playingRole === "wicket_keeper" || p.isWicketKeeper) out.wicket_keeper += 1;
      if (p.playingRole && p.playingRole !== "wicket_keeper" && out[p.playingRole] !== undefined) {
        out[p.playingRole] += 1;
      }
    });
    return out;
  }, [players]);

  const count = players ? players.length : 0;
  const ready = count >= SQUAD_MIN;
  const pct = Math.min(100, Math.round((count / SQUAD_MIN) * 100));

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-5">
      {/* Minimal top header */}
      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-950">Players</h1>
            {players !== null && (
              <span className="tabular text-sm font-medium text-slate-400">{count}</span>
            )}
          </div>
          {players !== null && (
            <p className="mt-0.5 text-xs font-medium text-slate-500">
              {ready ? (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <LuCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Squad ready
                </span>
              ) : (
                `${SQUAD_MIN - count} more needed for a playing XI`
              )}
            </p>
          )}
          {players !== null && !ready && (
            <div
              className="mt-2 h-1.5 w-48 max-w-full overflow-hidden rounded-full bg-slate-200/80"
              role="progressbar"
              aria-valuenow={count}
              aria-valuemin={0}
              aria-valuemax={SQUAD_MIN}
              aria-label="Squad readiness"
            >
              <div className="h-full rounded-full bg-orange-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setForm({})}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-orange-500 active:bg-orange-700 sm:h-9 sm:text-[13px]"
        >
          <LuUserPlus className="h-4 w-4" aria-hidden="true" />
          <span>Add player</span>
        </button>
      </div>

      {error && (
        <Banner tone="error" onClose={() => setError("")}>
          {error}
        </Banner>
      )}
      {notice && (
        <Banner tone="success" onClose={() => setNotice("")}>
          {notice}
        </Banner>
      )}

      {/* Search & role filters */}
      {players && players.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {players.length > 3 && (
            <div className="relative w-full sm:max-w-xs">
              <LuSearch
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                className="block h-10 w-full rounded-xl border border-slate-200/90 bg-white pl-10 pr-9 text-base text-slate-900 placeholder:text-slate-400 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition-colors focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/15 sm:text-sm"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search players"
                aria-label="Search players"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <LuX className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          {hasAnyRole && (
            <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {ROLE_FILTERS.map((f) => {
                const active = roleFilter === f.id;
                const n = roleCounts[f.id] || 0;
                if (f.id !== "all" && n === 0 && !active) return null;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setRoleFilter(f.id)}
                    className={cx(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors",
                      active
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                    )}
                  >
                    <span>{f.label}</span>
                    <span className={cx("tabular text-[11px]", active ? "text-slate-300" : "text-slate-400")}>
                      {n}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Roster grid */}
      {players === null ? (
        <Spinner />
      ) : players.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <LuUsers className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-4 text-sm font-bold text-slate-900">No players yet</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
            Add your players with their role, batting hand, bowling style, and bio.
          </p>
          <button
            type="button"
            onClick={() => setForm({})}
            className="mt-5 inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
          >
            <LuUserPlus className="h-4 w-4" aria-hidden="true" />
            Add first player
          </button>
        </div>
      ) : shown.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <LuSearch className="h-5 w-5" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-900">No matching players</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setRoleFilter("all");
            }}
            className="mt-2 text-xs font-semibold text-orange-600 hover:text-orange-700"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((p) => {
            const isConfirming = removing === p.id;
            const style = styleSummary(p);
            const age = ageFromDob(p.dateOfBirth);
            const roleText = p.playingRole
              ? `${ROLE_LABEL[p.playingRole]}${p.playingRole === "batsman" && p.isWicketKeeper ? " · WK" : ""}`
              : "";
            return (
              <li
                key={p.id}
                className={cx(
                  "flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors",
                  isConfirming ? "border-rose-200 bg-rose-50/30" : "border-slate-200/80 hover:border-slate-300"
                )}
              >
                <div className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={p.name} photo={p.photo} id={p.id} size={46} className="shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-1">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                            <span className="truncate">{p.name}</span>
                          </p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                            {roleText && <span className="font-medium text-slate-700">{roleText}</span>}
                            {p.jerseyNumber != null && (
                              <span className="tabular text-slate-400">#{p.jerseyNumber}</span>
                            )}
                            {p.banned && <Pill tone="red">Banned</Pill>}
                          </div>
                        </div>

                        {!isConfirming && (
                          <div className="-mr-1 -mt-1 flex shrink-0 items-center">
                            <button
                              type="button"
                              onClick={() => setForm({ player: p })}
                              aria-label={`Edit ${p.name}`}
                              title="Edit"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-900"
                            >
                              <LuPencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRemoving(p.id)}
                              aria-label={`Remove ${p.name}`}
                              title="Remove"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                            >
                              <LuTrash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>

                      {style && (
                        <p className="mt-1.5 truncate text-xs text-slate-500">{style}</p>
                      )}
                      <div className="mt-2">
                        <MonthlyStarBadge playerId={p.id} size="md" maxVisible={5} />
                      </div>
                    </div>
                  </div>

                  {isConfirming && (
                    <div className="mt-3 rounded-xl border border-rose-200/80 bg-white p-3">
                      <p className="text-xs font-medium text-rose-800">
                        Remove <span className="font-bold">{p.name}</span> from your team?
                      </p>
                      <div className="mt-2.5 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setRemoving(null)}
                          disabled={busyId === p.id}
                          className="inline-flex h-8 items-center justify-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(p)}
                          disabled={busyId === p.id}
                          className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                        >
                          {busyId === p.id && <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                          {busyId === p.id ? "Removing…" : "Remove"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {(p.mobile || age != null || p.city) && !isConfirming && (
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-xs text-slate-500">
                    {p.mobile ? (
                      <a
                        href={`tel:${p.mobile}`}
                        className="tabular inline-flex items-center gap-1 font-medium text-slate-600 hover:text-orange-600"
                      >
                        <LuPhone className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        {p.mobile}
                      </a>
                    ) : (
                      <span />
                    )}
                    <span className="flex items-center gap-2 truncate">
                      {age != null && <span>{age} yrs</span>}
                      {p.city && (
                        <span className="inline-flex items-center gap-0.5 truncate">
                          <LuMapPin className="h-3 w-3 shrink-0 text-slate-400" aria-hidden="true" />
                          <span className="truncate">{p.city}</span>
                        </span>
                      )}
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {form && <PlayerForm player={form.player} onSaved={saved} onClose={() => setForm(null)} />}
    </div>
  );
};

export default PlayersScreen;
