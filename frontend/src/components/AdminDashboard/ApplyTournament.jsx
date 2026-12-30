// Open tournaments: mobile-first cards for team admins to browse and apply.
import React, { useEffect, useState } from "react";
import {
  LuCalendarDays,
  LuCheck,
  LuClock,
  LuLoaderCircle,
  LuMapPin,
  LuMaximize2,
  LuTrophy,
  LuUsers,
} from "react-icons/lu";
import tournamentApi from "../../api/tournamentApi1";
import { shortDate } from "../../api/sparkApi";
import { fileUrl } from "../../utils/files";
import { Badge, cx, Spinner } from "../ui/kit";
import ImageLightbox from "../ui/ImageLightbox";
import { Banner } from "./Team/common";

const todayIso = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const toDateStr = (raw) => (raw ? String(raw).slice(0, 10) : null);

export default function ApplyTournament() {
  const [tournaments, setTournaments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmId, setConfirmId] = useState(null);
  const [applyingId, setApplyingId] = useState(null);
  const [lightbox, setLightbox] = useState(null); // { src, title }

  useEffect(() => {
    fetchOpenTournaments();
  }, []);

  const fetchOpenTournaments = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await tournamentApi.getOpenTournaments();
      const today = todayIso();
      const normalized = (data || []).map((t) => {
        const deadlineStr = t.deadline_str || toDateStr(t.application_deadline);
        const deadlinePassed =
          typeof t.deadline_passed === "boolean"
            ? t.deadline_passed
            : !!(deadlineStr && deadlineStr < today);
        return {
          ...t,
          startStr: t.start_date_str || toDateStr(t.start_date),
          endStr: t.end_date_str || toDateStr(t.end_date),
          deadlineStr,
          deadlinePassed,
          alreadyApplied: !!(t.alreadyApplied ?? t.already_applied),
          availableSlots: Number(t.available_slots ?? 0),
          totalSlots: Number(t.total_slots ?? 32),
        };
      });
      setTournaments(normalized);
    } catch (err) {
      const msg = err?.response?.data?.error || err?.error || err?.message || "Failed to load open tournaments.";
      setError(msg);
      setTournaments([]);
    } finally {
      setLoading(false);
    }
  };

  const apply = async (tournament) => {
    setApplyingId(tournament.id);
    setError("");
    setNotice("");
    try {
      const adminId = localStorage.getItem("userId");
      if (!adminId) {
        setError("User session missing. Please sign in again.");
        return;
      }
      const res = await tournamentApi.applyForTournament({
        tournament_id: tournament.id,
        team_id: adminId,
      });
      setNotice(res.message || `Applied to ${tournament.name} successfully.`);
      setConfirmId(null);
      setTournaments((prev) =>
        prev.map((t) =>
          t.id === tournament.id
            ? {
                ...t,
                alreadyApplied: true,
                availableSlots: Math.max(0, t.availableSlots - 1),
              }
            : t
        )
      );
    } catch (err) {
      setError(err?.error || err?.message || "Could not apply to this tournament.");
    } finally {
      setApplyingId(null);
    }
  };

  if (loading) return <Spinner label="Loading open tournaments…" />;

  return (
    <div className="mx-auto max-w-5xl space-y-4">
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

      {tournaments.length === 0 ? (
        <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <LuTrophy className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-bold text-slate-900">No open tournaments right now</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
            When a host opens a tournament for registrations, it will appear here.
          </p>
          <button
            type="button"
            onClick={fetchOpenTournaments}
            className="mt-4 inline-flex h-9 items-center rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Refresh
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tournaments.map((t) => {
            const full = t.availableSlots <= 0;
            const closed = !t.alreadyApplied && t.deadlinePassed;
            const isConfirming = confirmId === t.id;
            const isBusy = applyingId === t.id;
            const taken = Math.max(0, t.totalSlots - t.availableSlots);
            const pct = t.totalSlots > 0 ? Math.min(100, Math.round((taken / t.totalSlots) * 100)) : 0;
            const seamCls = t.alreadyApplied
              ? "bg-emerald-600"
              : closed
                ? "bg-rose-600"
                : full
                  ? "bg-slate-400"
                  : "bg-gradient-to-r from-[#0b1f3a] via-[#d4af57] to-[#0b1f3a]";

            return (
              <article
                key={t.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_10px_rgba(11,31,58,0.06)] transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_10px_24px_rgba(11,31,58,0.1)]"
              >
                {/* Uncropped banner poster (tap to zoom) */}
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#040d1b]">
                  {t.banner_image ? (
                    <button
                      type="button"
                      onClick={() => setLightbox({ src: fileUrl(t.banner_image), title: t.name })}
                      aria-label={`View banner for ${t.name}`}
                      className="group relative block h-full w-full overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d4af57]"
                    >
                      <img
                        src={fileUrl(t.banner_image)}
                        alt={t.name}
                        className="h-full w-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.015]"
                      />
                      <span className="absolute bottom-2.5 right-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#071529]/70 text-white ring-1 ring-white/20 backdrop-blur-sm transition-colors group-hover:bg-[#071529]/90">
                        <LuMaximize2 className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </button>
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0d2546] via-[#0b1f3a] to-[#071529] text-[#d4af57]/45">
                      <LuTrophy className="h-10 w-10" aria-hidden="true" />
                    </div>
                  )}
                  <div className="pointer-events-none absolute left-3 top-3">
                    {t.alreadyApplied ? (
                      <Badge tone="green">Applied</Badge>
                    ) : closed ? (
                      <Badge tone="red">Closed</Badge>
                    ) : full ? (
                      <Badge tone="slate">Full</Badge>
                    ) : (
                      <span className="inline-flex items-center rounded-full bg-[#d4af57] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#071529] shadow-sm">
                        Open
                      </span>
                    )}
                  </div>
                </div>

                <div className={`h-[2.5px] w-full ${seamCls}`} aria-hidden="true" />

                {/* Details */}
                <div className="flex flex-1 flex-col p-4">
                  <h2 className="font-display text-xl font-bold uppercase leading-tight tracking-wide text-[#0b1f3a]">
                    {t.name}
                  </h2>
                  {t.organizing_team && (
                    <p className="mt-0.5 truncate text-xs font-medium text-slate-500">
                      Hosted by {t.organizing_team}
                    </p>
                  )}

                  <div className="mt-3 space-y-1.5 text-xs font-medium text-slate-600">
                    {t.startStr && (
                      <p className="flex items-center gap-2">
                        <LuCalendarDays className="h-3.5 w-3.5 shrink-0 text-[#b8922f]" aria-hidden="true" />
                        <span>
                          {shortDate(t.startStr)}
                          {t.endStr ? ` – ${shortDate(t.endStr)}` : ""}
                        </span>
                      </p>
                    )}
                    {t.venue && (
                      <p className="flex items-center gap-2">
                        <LuMapPin className="h-3.5 w-3.5 shrink-0 text-[#b8922f]" aria-hidden="true" />
                        <span className="truncate">{t.venue}</span>
                      </p>
                    )}
                    <p className={cx("flex items-center gap-2", closed && "font-semibold text-rose-600")}>
                      <LuClock className={cx("h-3.5 w-3.5 shrink-0", closed ? "text-rose-500" : "text-slate-400")} aria-hidden="true" />
                      <span>
                        {t.deadlineStr
                          ? `Deadline: ${shortDate(t.deadlineStr)}${closed ? " (closed)" : ""}`
                          : "No deadline set"}
                      </span>
                    </p>
                  </div>

                  {/* Slots progress */}
                  <div className="mt-3.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-1 font-medium text-slate-500">
                        <LuUsers className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        Slots
                      </span>
                      <span className="tabular font-bold text-[#0b1f3a]">
                        {t.availableSlots} left of {t.totalSlots}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div className="h-full rounded-full bg-[#0b1f3a]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>

                  {/* Action */}
                  <div className="mt-auto pt-4">
                    {t.alreadyApplied ? (
                      <button
                        type="button"
                        disabled
                        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-50 text-xs font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200"
                      >
                        <LuCheck className="h-4 w-4" aria-hidden="true" />
                        Already applied
                      </button>
                    ) : closed || full ? (
                      <button
                        type="button"
                        disabled
                        className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-slate-100 text-xs font-bold text-slate-400"
                      >
                        {closed ? "Registration closed" : "All slots full"}
                      </button>
                    ) : isConfirming ? (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          disabled={isBusy}
                          className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => apply(t)}
                          disabled={isBusy}
                          className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#0b1f3a] text-xs font-bold text-white hover:bg-[#132f57] disabled:opacity-60"
                        >
                          {isBusy && <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                          {isBusy ? "Applying…" : "Confirm"}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmId(t.id)}
                        className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#0b1f3a] text-xs font-bold text-white shadow-sm transition-colors hover:bg-[#132f57]"
                      >
                        Apply now
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {lightbox && (
        <ImageLightbox
          src={lightbox.src}
          title={lightbox.title}
          alt={lightbox.title}
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
