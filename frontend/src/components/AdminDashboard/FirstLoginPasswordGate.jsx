import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LuCheck, LuEye, LuEyeOff, LuLoaderCircle, LuLock, LuLogOut, LuShieldCheck } from "react-icons/lu";
import { teamNewsApi } from "../../api/sparkApi";

const inputCls =
  "block h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 pr-11 text-[15px] text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0b1f3a] focus:outline-none focus:ring-2 focus:ring-[#0b1f3a]/15 sm:text-sm";

const labelCls = "mb-1.5 block text-xs font-semibold text-slate-700";

/** Mandatory modal pop-up shown over the dashboard on a team admin's first login using a temporary password. */
export default function FirstLoginPasswordGate({ teamName, onDone, onLogout }) {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  const minOk = newPassword.length >= 6;
  const matchOk = confirmPassword.length > 0 && newPassword === confirmPassword;
  const canSubmit = minOk && matchOk && !saving;

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!minOk) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setSaving(true);
    try {
      await teamNewsApi.updatePassword({ newPassword, confirmPassword });
      if (onDone) onDone();
    } catch (err) {
      setError(err?.message || "Could not update your password. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const modal = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-[#061326]/65 p-4 backdrop-blur-[3px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="fl-password-title"
    >
      <div className="max-h-[90dvh] w-full max-w-[430px] overflow-y-auto rounded-xl bg-white shadow-2xl ring-1 ring-slate-900/10">
        {/* Compact royal navy header band */}
        <div className="relative bg-[#0b1f3a] px-5 pb-5 pt-5 text-white sm:px-6">
          <div className="flex items-start gap-3.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/[0.08] text-[#d4af57]">
              <LuShieldCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#d4af57]">
                Account Security
              </p>
              <h1 id="fl-password-title" className="mt-0.5 text-lg font-bold tracking-tight text-white sm:text-xl">
                Set your password
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                {teamName ? `${teamName} · ` : ""}Replace your one-time password to unlock the dashboard.
              </p>
            </div>
          </div>
          <span className="absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/50 to-transparent" aria-hidden="true" />
        </div>

        {/* Form body */}
        <form onSubmit={submit} className="space-y-4 px-5 py-5 sm:px-6 sm:py-6" noValidate>
          {error && (
            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="fl-new-password" className={labelCls}>
              New password
            </label>
            <div className="relative">
              <input
                id="fl-new-password"
                type={showNew ? "text" : "password"}
                autoComplete="new-password"
                required
                autoFocus
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Enter new password"
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setShowNew((v) => !v)}
                aria-label={showNew ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 transition hover:text-[#0b1f3a]"
              >
                {showNew ? <LuEyeOff className="h-4 w-4" aria-hidden="true" /> : <LuEye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="fl-confirm-password" className={labelCls}>
              Confirm password
            </label>
            <div className="relative">
              <input
                id="fl-confirm-password"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (error) setError("");
                }}
                placeholder="Re-enter new password"
                className={inputCls}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((v) => !v)}
                aria-label={showConfirm ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-slate-400 transition hover:text-[#0b1f3a]"
              >
                {showConfirm ? <LuEyeOff className="h-4 w-4" aria-hidden="true" /> : <LuEye className="h-4 w-4" aria-hidden="true" />}
              </button>
            </div>
          </div>

          {/* Stable compact checklist (zero layout shift) */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg bg-slate-50 px-3 py-2.5 text-xs ring-1 ring-inset ring-slate-200/80">
            <span className={`inline-flex items-center gap-1.5 font-medium transition-colors ${minOk ? "text-emerald-700" : "text-slate-500"}`}>
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full ${
                  minOk ? "bg-emerald-600 text-white" : "bg-slate-200 text-transparent"
                }`}
                aria-hidden="true"
              >
                <LuCheck className="h-2.5 w-2.5" strokeWidth={3} />
              </span>
              6+ characters
            </span>
            <span className={`inline-flex items-center gap-1.5 font-medium transition-colors ${matchOk ? "text-emerald-700" : "text-slate-500"}`}>
              <span
                className={`flex h-4 w-4 items-center justify-center rounded-full ${
                  matchOk ? "bg-emerald-600 text-white" : "bg-slate-200 text-transparent"
                }`}
                aria-hidden="true"
              >
                <LuCheck className="h-2.5 w-2.5" strokeWidth={3} />
              </span>
              Passwords match
            </span>
          </div>

          <div className="pt-1">
            <button
              type="submit"
              disabled={!canSubmit}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0b1f3a] px-4 text-sm font-semibold text-white transition hover:bg-[#071529] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b1f3a] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
            >
              {saving ? (
                <>
                  <LuLoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Updating…
                </>
              ) : (
                <>
                  <LuLock className="h-4 w-4" aria-hidden="true" />
                  Update password
                </>
              )}
            </button>
          </div>

          <div className="flex items-center justify-center border-t border-slate-100 pt-3.5">
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
            >
              <LuLogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out instead
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return createPortal(modal, document.body);
}
