import React, { useState } from "react";
import { LuBan, LuRotateCcw, LuShieldAlert, LuShieldCheck, LuTrash2 } from "react-icons/lu";
import { associationApi, shortDate } from "../../api/sparkApi";
import { Alert, Button, Dialog, cx } from "../ui/kit";
import { field } from "../ui/classes";
import { PlayerAchievementCrest, TeamAchievementCrest } from "../AdminDashboard/AchievementBadge";

const TEAM_BADGE_LABELS = {
  best_team_month: "Best Team of the Month",
  title_won: "Title Won",
  first_win: "First Win",
  top_four: "Top 4 Entry",
};

const PLAYER_BADGE_LABELS = {
  best_batsman: "Best Batsman of the Month",
  best_bowler: "Best Bowler of the Month",
  best_allrounder: "Best All-Rounder of the Month",
  best_fielder: "Best Fielder of the Month",
  player_of_match: "Player of the Match",
  century_runs: "100 Runs",
  fifty_runs: "50 Runs",
  maiden_over: "Maiden Over",
  five_wickets: "5-Wicket Haul",
  three_wickets: "3-Wicket Haul",
  three_catches: "3+ Catches",
  three_sixes_row: "3 Sixes in a Row",
  hat_trick: "Hat-Trick",
};

const badgeLabelOf = (subjectType, key, fallback) => {
  if (fallback) return fallback;
  const map = subjectType === "team" ? TEAM_BADGE_LABELS : PLAYER_BADGE_LABELS;
  return map[key] || String(key || "").replace(/_/g, " ");
};

/** Phone helper for tel: and WhatsApp links (adds +91 when 10 digits without country code). */
export const formatPhoneHref = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return null;
  return digits.length === 10 ? `91${digits}` : digits;
};

/**
 * Reusable quick ban / unban dialog for Master Admin on Teams & Players pages.
 * target = { subjectType: 'team' | 'player', subjectId, name, banned, banId, banReason }
 */
export function QuickBanModal({ target, onClose, onDone }) {
  const [reason, setReason] = useState("");
  const [endsOn, setEndsOn] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (!target) return null;
  const isUnban = Boolean(target.banned && target.banId);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (isUnban) {
        await associationApi.revokeBan(target.banId, reason.trim() || "Ban lifted by association");
      } else {
        if (reason.trim().length < 3) {
          setError("Please write a short reason (at least 3 characters).");
          setSaving(false);
          return;
        }
        await associationApi.ban({
          subjectType: target.subjectType,
          subjectId: target.subjectId,
          reason: reason.trim(),
          endsOn: endsOn || undefined,
        });
      }
      onDone?.();
      onClose?.();
    } catch (err) {
      setError(err.message || "Could not update ban status");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      width="max-w-md"
      title={isUnban ? `Lift ban · ${target.name}` : `Ban ${target.subjectType} · ${target.name}`}
    >
      <form onSubmit={submit} className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}

        {isUnban ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm text-emerald-900">
            <p className="font-bold">Active ban reason:</p>
            <p className="mt-1 text-xs text-emerald-800">{target.banReason || "Not specified"}</p>
          </div>
        ) : (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs text-rose-900">
            {target.subjectType === "team"
              ? "A banned team cannot register for new tournaments or play matches until the ban expires or is lifted."
              : "A banned player cannot be picked in a squad or take part in matches until the ban expires or is lifted."}
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
            {isUnban ? "Note (optional)" : "Reason *"}
          </label>
          <textarea
            className={cx(field, "min-h-[84px] resize-y")}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={isUnban ? "Reason for lifting the ban..." : "e.g. Unsporting conduct during semifinal"}
            maxLength={300}
            required={!isUnban}
          />
        </div>

        {!isUnban && (
          <div>
            <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-600">
              End date <span className="font-medium normal-case text-slate-400">(leave empty for indefinite)</span>
            </label>
            <input
              type="date"
              className={field}
              value={endsOn}
              onChange={(e) => setEndsOn(e.target.value)}
            />
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <Button variant="secondary" type="button" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={saving}
            className={
              isUnban
                ? "!bg-emerald-600 !text-white hover:!bg-emerald-700"
                : "!bg-rose-600 !text-white hover:!bg-rose-700"
            }
            icon={isUnban ? LuShieldCheck : LuBan}
          >
            {saving ? "Saving…" : isUnban ? "Lift ban" : "Confirm ban"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

/**
 * Manage (view, take down, or restore) achievement badges for a team or player.
 * subject = { subjectType: 'team' | 'player', subjectId, name, badges: [], revokedBadges: [] }
 */
export function BadgeModerationModal({ subject, onClose, onChanged }) {
  const [busyKey, setBusyKey] = useState(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  if (!subject) return null;
  const active = subject.badges || [];
  const revoked = subject.revokedBadges || [];

  const handleRevoke = async (badge) => {
    setError("");
    setBusyKey(badge.key);
    try {
      await associationApi.revokeBadge({
        subjectType: subject.subjectType,
        subjectId: subject.subjectId,
        badgeKey: badge.key,
        reason: reason.trim() || "Taken down by association admin",
      });
      setReason("");
      onChanged?.();
    } catch (err) {
      setError(err.message || "Could not take down badge");
    } finally {
      setBusyKey(null);
    }
  };

  const handleRestore = async (rev) => {
    setError("");
    setBusyKey(rev.key);
    try {
      await associationApi.restoreBadge({
        subjectType: subject.subjectType,
        subjectId: subject.subjectId,
        badgeKey: rev.key,
      });
      onChanged?.();
    } catch (err) {
      setError(err.message || "Could not restore badge");
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <Dialog
      open
      onClose={onClose}
      width="max-w-lg"
      title={`Badges · ${subject.name}`}
    >
      <div className="space-y-5">
        {error && <Alert tone="error">{error}</Alert>}

        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Optional reason when taking down a badge
          </label>
          <input
            type="text"
            className={field}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Awarded in error or disciplinary action"
            maxLength={200}
          />
        </div>

        {/* Active badges */}
        <div>
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-[#0b1f3a]">
            Active badges ({active.length})
          </p>
          {active.length ? (
            <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
              {active.map((b) => (
                <li key={b.key} className="flex items-center gap-3 px-3.5 py-2.5">
                  <div className="shrink-0">
                    {subject.subjectType === "team" ? (
                      <TeamAchievementCrest badgeKey={b.key} unlocked bestPosition={b.bestPosition || 1} size={36} />
                    ) : (
                      <PlayerAchievementCrest category={b.key} source={b.source || "milestone"} size={36} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#0b1f3a]">
                      {b.label || badgeLabelOf(subject.subjectType, b.key)}
                      {b.count > 1 && (
                        <span className="ml-1.5 rounded bg-[#0b1f3a]/10 px-1.5 py-0.5 text-[10px] font-extrabold text-[#0b1f3a] tabular-nums">
                          ×{b.count}
                        </span>
                      )}
                    </p>
                    {b.detail && <p className="truncate text-[11px] text-slate-500">{b.detail}</p>}
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === b.key}
                    onClick={() => handleRevoke(b)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                  >
                    <LuTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    {busyKey === b.key ? "…" : "Take down"}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs text-slate-500">
              No active badges right now.
            </p>
          )}
        </div>

        {/* Taken-down badges (reversible) */}
        {revoked.length > 0 && (
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-700">
              <LuShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              Taken down ({revoked.length})
            </p>
            <ul className="divide-y divide-rose-100 overflow-hidden rounded-xl border border-rose-200 bg-rose-50/40">
              {revoked.map((r) => (
                <li key={r.key} className="flex items-center gap-3 px-3.5 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-rose-900">
                      {badgeLabelOf(subject.subjectType, r.key)}
                    </p>
                    <p className="truncate text-[11px] text-rose-700/80">
                      {r.reason || "Removed by admin"}
                      {r.revokedAt ? ` · ${shortDate(r.revokedAt)}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === r.key}
                    onClick={() => handleRestore(r)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-200 bg-white px-2.5 py-1.5 text-xs font-bold text-emerald-700 transition hover:bg-emerald-50 disabled:opacity-50"
                  >
                    <LuRotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    {busyKey === r.key ? "…" : "Restore"}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex justify-end pt-1">
          <Button variant="secondary" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
