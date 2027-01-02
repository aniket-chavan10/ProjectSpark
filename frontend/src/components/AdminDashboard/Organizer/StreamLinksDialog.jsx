// Organizer dialog for adding/editing day-wise YouTube livestream links (e.g. Day 1, Day 2, Day 3).
import React, { useEffect, useState } from "react";
import { LuExternalLink, LuPlus, LuTrash2 } from "react-icons/lu";
import tournamentApi from "../../../api/tournamentApi1";
import { YouTubeIcon } from "../../Public/TournamentCard";
import { Alert, Dialog, Spinner } from "../../ui/kit";
import { btn, field, label } from "../../ui/classes";

export const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

export const toDateInput = (value) => {
  if (!value) return "";
  const s = String(value).trim();
  // Pure YYYY-MM-DD string: keep as-is
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  // ISO timestamp (e.g. "2026-12-23T18:30:00.000Z" from mysql2 in IST): convert to local calendar date
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const formatShortDate = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

/** Returns the saved stream entry for a given YYYY-MM-DD date, or null if none exists. */
export function findStreamForDate(streams, dateValue) {
  const target = toDateInput(dateValue) || todayIso();
  return (streams || []).find((s) => toDateInput(s.streamDate) === target && String(s.youtubeUrl || "").trim()) || null;
}

const addDays = (iso, offset) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return "";
  const [y, m, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offset));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
};

const formatShort = (iso) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso || "")) return "";
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

const pad2 = (n) => String(n).padStart(2, "0");

const nowTimeHHMM = () => {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
};

/** Build initial rows covering at least 3 days (or the full tournament date span, up to 14). */
function buildInitialRows(tournament, existing, requiredIso = "") {
  const startIso = toDateInput(tournament?.start_date_str || tournament?.start_date);
  const endIso = toDateInput(tournament?.end_date_str || tournament?.end_date);
  let dayCount = 3;
  if (startIso && endIso && endIso >= startIso) {
    const ms = new Date(`${endIso}T00:00:00Z`) - new Date(`${startIso}T00:00:00Z`);
    const span = Math.floor(ms / 86400000) + 1;
    dayCount = Math.min(Math.max(span, 3), 14);
  }
  const byDay = Object.fromEntries((existing || []).map((s) => [Number(s.dayNumber), s]));
  const maxExisting = (existing || []).reduce((m, s) => Math.max(m, Number(s.dayNumber) || 0), 0);
  const total = Math.min(Math.max(dayCount, maxExisting), 14);

  const rows = Array.from({ length: total }, (_, idx) => {
    const dayNumber = idx + 1;
    const saved = byDay[dayNumber];
    return {
      dayNumber,
      streamDate: saved?.streamDate ? toDateInput(saved.streamDate) : startIso ? addDays(startIso, idx) : "",
      label: saved?.label || "",
      youtubeUrl: saved?.youtubeUrl || "",
      streamStartTime: saved?.streamStartTime || "",
    };
  });

  // Make sure the required match date always has a row the organizer can fill in
  if (requiredIso && !rows.some((r) => r.streamDate === requiredIso) && rows.length < 14) {
    rows.push({
      dayNumber: rows.length + 1,
      streamDate: requiredIso,
      label: "",
      youtubeUrl: "",
      streamStartTime: "",
    });
  }
  return rows;
}

export default function StreamLinksDialog({ tournament, locked = false, requiredDate = "", requiredNote = "", onClose, onSaved }) {
  const tournamentId = tournament?.tournament_id || tournament?.id;
  const requiredIso = toDateInput(requiredDate);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    tournamentApi
      .getTournamentStreams(tournamentId)
      .then((streams) => {
        if (alive) setRows(buildInitialRows(tournament, streams, requiredIso));
      })
      .catch(() => {
        if (alive) {
          setRows(buildInitialRows(tournament, [], requiredIso));
          setError("Could not load existing YouTube links.");
        }
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [tournamentId, requiredIso]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateRow = (dayNumber, patch) => {
    setRows((prev) => prev.map((r) => (r.dayNumber === dayNumber ? { ...r, ...patch } : r)));
  };

  const addDay = () => {
    setRows((prev) => {
      if (prev.length >= 14) return prev;
      const last = prev[prev.length - 1];
      const nextNum = (last?.dayNumber || 0) + 1;
      const nextDate = last?.streamDate ? addDays(last.streamDate, 1) : "";
      return [...prev, { dayNumber: nextNum, streamDate: nextDate, label: "", youtubeUrl: "", streamStartTime: "" }];
    });
  };

  const clearRow = (dayNumber) => updateRow(dayNumber, { youtubeUrl: "", label: "", streamStartTime: "" });

  const save = async (e) => {
    e.preventDefault();
    setError("");
    setNotice("");

    if (requiredIso) {
      const reqRow = rows.find((r) => r.streamDate === requiredIso && String(r.youtubeUrl || "").trim());
      if (!reqRow) {
        setError(`Please enter the YouTube live link for ${formatShortDate(requiredIso)} to continue.`);
        return;
      }
    }

    setSaving(true);
    try {
      const saved = await tournamentApi.saveTournamentStreams(tournamentId, rows);
      setNotice("YouTube links saved.");
      if (onSaved) onSaved(saved);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || err.message || "Could not save YouTube links.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      width="max-w-xl"
      title={requiredIso ? "YouTube link required" : "YouTube live links"}
      subtitle={`Add one YouTube stream link per day for ${tournament?.name || "this tournament"}. Fans see these right on the tournament card.`}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          {!locked && rows.length < 14 ? (
            <button type="button" onClick={addDay} className={`${btn.secondary} py-2 text-xs`}>
              <LuPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Day {rows.length + 1}
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={`${btn.secondary} py-2 text-xs`}>
              {locked ? "Close" : "Cancel"}
            </button>
            {!locked && (
              <button type="submit" form="stream-links-form" disabled={saving} className={`${btn.dark} py-2 text-xs`}>
                {saving ? "Saving…" : requiredIso ? "Save & continue" : "Save links"}
              </button>
            )}
          </div>
        </div>
      }
    >
      {loading ? (
        <Spinner label="Loading stream links…" />
      ) : (
        <form id="stream-links-form" onSubmit={save} className="space-y-4">
          {requiredIso && !locked && (
            <Alert tone="warn" title={`Required for ${formatShortDate(requiredIso)}`}>
              {requiredNote || "You need to add the YouTube live link for this day before starting a match."}
            </Alert>
          )}
          {error && <Alert tone="error">{error}</Alert>}
          {notice && <Alert tone="success">{notice}</Alert>}
          {locked && (
            <Alert tone="warn">This tournament is locked, so stream links are read-only.</Alert>
          )}

          <div className="space-y-3">
            {rows.map((r) => {
              const isRequired = !!requiredIso && r.streamDate === requiredIso;
              return (
                <div
                  key={r.dayNumber}
                  className={`rounded-xl border p-3.5 ${
                    isRequired ? "border-red-300 bg-red-50/50 ring-1 ring-red-200" : "border-slate-200 bg-slate-50/70"
                  }`}
                >
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <YouTubeIcon className="h-3.5 w-5 shrink-0" />
                      <span className="text-sm font-bold text-[#0b1f3a]">
                        Day {r.dayNumber}
                        {r.streamDate && (
                          <span className="ml-2 text-xs font-medium text-slate-500">{formatShort(r.streamDate)}</span>
                        )}
                      </span>
                      {isRequired && (
                        <span className="rounded bg-red-600 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                          Required
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {r.youtubeUrl && /^https?:\/\//i.test(r.youtubeUrl.trim()) && (
                        <a
                          href={r.youtubeUrl.trim()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          Test <LuExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                      {!locked && (r.youtubeUrl || r.label) && (
                        <button
                          type="button"
                          onClick={() => clearRow(r.dayNumber)}
                          aria-label={`Clear Day ${r.dayNumber}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                        >
                          <LuTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-2.5 sm:grid-cols-[1fr_140px]">
                    <div>
                      <label className={label} htmlFor={`yt-url-${r.dayNumber}`}>
                        YouTube link
                      </label>
                      <input
                        id={`yt-url-${r.dayNumber}`}
                        type="url"
                        autoFocus={isRequired && !r.youtubeUrl}
                        disabled={locked}
                        value={r.youtubeUrl}
                        onChange={(e) => updateRow(r.dayNumber, { youtubeUrl: e.target.value })}
                        placeholder="https://youtube.com/live/..."
                        className={field}
                      />
                    </div>
                    <div>
                      <label className={label} htmlFor={`yt-date-${r.dayNumber}`}>
                        Date
                      </label>
                      <input
                        id={`yt-date-${r.dayNumber}`}
                        type="date"
                        disabled={locked}
                        value={r.streamDate}
                        onChange={(e) => updateRow(r.dayNumber, { streamDate: e.target.value })}
                        className={field}
                      />
                    </div>
                  </div>

                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-[1fr_170px]">
                    <div>
                      <label className={label} htmlFor={`yt-label-${r.dayNumber}`}>
                        Optional label
                      </label>
                      <input
                        id={`yt-label-${r.dayNumber}`}
                        type="text"
                        maxLength={60}
                        disabled={locked}
                        value={r.label}
                        onChange={(e) => updateRow(r.dayNumber, { label: e.target.value })}
                        placeholder="e.g. Group stage, Semi-finals, Final day"
                        className={field}
                      />
                    </div>
                    <div>
                      <label className={label} htmlFor={`yt-start-${r.dayNumber}`}>
                        Stream started at
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id={`yt-start-${r.dayNumber}`}
                          type="time"
                          disabled={locked}
                          value={r.streamStartTime || ""}
                          onChange={(e) => updateRow(r.dayNumber, { streamStartTime: e.target.value })}
                          className={`${field} min-w-0 flex-1`}
                        />
                        {!locked && (
                          <button
                            type="button"
                            onClick={() => updateRow(r.dayNumber, { streamStartTime: nowTimeHHMM() })}
                            title="Set stream start to current time"
                            className="inline-flex h-[42px] shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-[#0b1f3a] transition hover:bg-slate-100"
                          >
                            Now
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[11px] text-slate-400">
                    Set the time YouTube went live so each match&apos;s &ldquo;Watch match&rdquo; button jumps straight to its first ball.
                  </p>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-slate-500">
            Leave a day blank to hide its button on the public page. Only YouTube links (youtube.com or youtu.be) are accepted.
          </p>
        </form>
      )}
    </Dialog>
  );
}
