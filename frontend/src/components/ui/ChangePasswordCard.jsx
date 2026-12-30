// Reusable clean password-change card for both Team Admin and Master Admin dashboards.
import React, { useState } from "react";
import { LuCheck, LuEye, LuEyeOff, LuLoaderCircle } from "react-icons/lu";
import { Alert } from "./kit";

const inputCls =
  "block h-10 w-full rounded-lg border border-slate-300 bg-white px-3 pr-10 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-[#0b1f3a] focus:outline-none focus:ring-2 focus:ring-[#0b1f3a]/15";

const labelCls = "mb-1.5 block text-xs font-semibold text-slate-700";

function PasswordInput({ id, labelText, value, onChange, autoComplete, placeholder }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label className={labelCls} htmlFor={id}>
        {labelText}
      </label>
      <div className="relative">
        <input
          id={id}
          type={show ? "text" : "password"}
          required
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className={inputCls}
        />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? `Hide ${labelText.toLowerCase()}` : `Show ${labelText.toLowerCase()}`}
          className="absolute right-1.5 top-1/2 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#0b1f3a]"
        >
          {show ? <LuEyeOff className="h-4 w-4" aria-hidden="true" /> : <LuEye className="h-4 w-4" aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

export default function ChangePasswordCard({
  id = "change-password",
  title = "Password",
  subtitle = "Minimum 6 characters.",
  onSave,
}) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setDone("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      return setError("Please fill in all three password fields.");
    }
    if (newPassword.length < 6) {
      return setError("New password must be at least 6 characters.");
    }
    if (newPassword !== confirmPassword) {
      return setError("New password and confirm password do not match.");
    }
    if (newPassword === currentPassword) {
      return setError("New password must be different from your current password.");
    }

    setBusy(true);
    try {
      const res = await onSave({ currentPassword, newPassword, confirmPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setDone((res && res.message) || "Password updated.");
    } catch (err) {
      setError(err.message || "Could not update password.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      id={id}
      className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(11,31,58,0.04)]"
    >
      <form onSubmit={submit}>
        <div className="grid gap-4 p-5 sm:p-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-8">
          <div className="min-w-0">
            <h2 className="text-sm font-bold text-[#0b1f3a]">{title}</h2>
            {subtitle && <p className="mt-1 text-xs leading-relaxed text-slate-500">{subtitle}</p>}
          </div>

          <div className="space-y-4">
            <PasswordInput
              id={`${id}-current`}
              labelText="Current password"
              value={currentPassword}
              onChange={(v) => {
                setCurrentPassword(v);
                setError("");
                setDone("");
              }}
              autoComplete="current-password"
              placeholder=""
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <PasswordInput
                id={`${id}-new`}
                labelText="New password"
                value={newPassword}
                onChange={(v) => {
                  setNewPassword(v);
                  setError("");
                  setDone("");
                }}
                autoComplete="new-password"
                placeholder="Min 6 characters"
              />
              <PasswordInput
                id={`${id}-confirm`}
                labelText="Confirm password"
                value={confirmPassword}
                onChange={(v) => {
                  setConfirmPassword(v);
                  setError("");
                  setDone("");
                }}
                autoComplete="new-password"
                placeholder=""
              />
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="min-w-0 text-xs">
            {error && <Alert tone="error">{error}</Alert>}
            {done && (
              <p className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <LuCheck className="h-3.5 w-3.5" strokeWidth={3} aria-hidden="true" />
                {done}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#0b1f3a] px-5 text-sm font-semibold text-white transition hover:bg-[#071529] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b1f3a] focus-visible:ring-offset-2 disabled:opacity-60 sm:w-auto"
          >
            {busy && <LuLoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Update password
          </button>
        </div>
      </form>
    </section>
  );
}
