import React, { useEffect, useMemo, useState } from "react";
import {
  LuCalendar,
  LuCheck,
  LuCircleCheck,
  LuCircleX,
  LuClock,
  LuInbox,
  LuMail,
  LuMapPin,
  LuMessageCircle,
  LuPhone,
  LuSearch,
  LuUser,
  LuX,
} from "react-icons/lu";
import masterAdminApi from "../../api/masterAdminApi";
import { shortDate } from "../../api/sparkApi";
import { Alert, Spinner, cx } from "../ui/kit";
import { field } from "../ui/classes";
import { formatPhoneHref } from "./ModerationModals";

const TABS = [
  { id: "pending", label: "Pending", icon: LuClock },
  { id: "approved", label: "Approved", icon: LuCircleCheck },
  { id: "rejected", label: "Rejected", icon: LuCircleX },
];

const STATUS_BADGE = {
  pending: "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200",
  approved: "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200",
  rejected: "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200",
};

const TeamRequests = () => {
  const [teamRequests, setTeamRequests] = useState([]);
  const [activeTab, setActiveTab] = useState("pending");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    masterAdminApi
      .getAllVillages()
      .then((res) => {
        if (alive) setTeamRequests(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {
        if (alive) setError("Could not load team registration requests.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const counts = useMemo(() => {
    const out = { pending: 0, approved: 0, rejected: 0 };
    teamRequests.forEach((r) => {
      if (out[r.status] !== undefined) out[r.status] += 1;
    });
    return out;
  }, [teamRequests]);

  const filteredRequests = useMemo(() => {
    const text = q.trim().toLowerCase();
    return teamRequests
      .filter((r) => r.status === activeTab)
      .filter((r) =>
        !text
          ? true
          : `${r.team_name || ""} ${r.village_name || ""} ${r.admin_name || ""} ${r.phone_number || ""} ${r.email_address || ""}`
              .toLowerCase()
              .includes(text)
      )
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }, [teamRequests, activeTab, q]);

  const handleStatusChange = async (req, status) => {
    setError("");
    setNotice("");
    setBusyId(req.id);
    try {
      await masterAdminApi.updateVillageStatus(req.id, { status });
      setTeamRequests((prev) =>
        prev.map((item) => (item.id === req.id ? { ...item, status } : item))
      );
      setNotice(
        status === "approved"
          ? `${req.team_name} approved and added to the association.`
          : `${req.team_name} marked as rejected.`
      );
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to update request status.");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Navy & Gold Header */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d2546] via-[#091b33] to-[#050f1e] text-white shadow-md">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#d4af57]">
              Members & onboarding
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold uppercase leading-none tracking-wide sm:text-3xl">
              Team Requests
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Review new club registrations, contact applicants directly, and approve or reject entries.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:shrink-0">
            <div className="rounded-xl bg-white/10 px-3.5 py-2 text-center ring-1 ring-inset ring-white/10">
              <p className="font-display text-2xl font-extrabold leading-none text-[#f0d17a] tabular-nums">{counts.pending}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-300">Pending</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3.5 py-2 text-center ring-1 ring-inset ring-white/10">
              <p className="font-display text-2xl font-extrabold leading-none text-emerald-300 tabular-nums">{counts.approved}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-300">Approved</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3.5 py-2 text-center ring-1 ring-inset ring-white/10">
              <p className="font-display text-2xl font-extrabold leading-none text-rose-300 tabular-nums">{counts.rejected}</p>
              <p className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-300">Rejected</p>
            </div>
          </div>
        </div>
        <div className="h-[2px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/50 to-transparent" aria-hidden="true" />
      </section>

      {error && <Alert tone="error">{error}</Alert>}
      {notice && <Alert tone="success">{notice}</Alert>}

      {/* Filter Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex w-full overflow-x-auto rounded-xl bg-slate-200/70 p-1 sm:w-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={cx(
                  "inline-flex flex-1 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition sm:flex-initial",
                  active ? "bg-[#0b1f3a] text-white shadow-sm" : "text-slate-600 hover:text-slate-900"
                )}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
                <span
                  className={cx(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums",
                    active ? "bg-white/20 text-[#f0d17a]" : "bg-white text-slate-600"
                  )}
                >
                  {counts[tab.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <LuSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search team, village, admin or phone"
            className={cx(field, "!pl-10")}
          />
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <Spinner label="Loading team requests…" />
      ) : filteredRequests.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <LuInbox className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-sm font-bold text-[#0b1f3a]">No {activeTab} requests</p>
          <p className="mt-1 text-xs text-slate-500">
            {q ? "Try clearing your search filter." : `There are currently no ${activeTab} registration requests.`}
          </p>
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredRequests.map((req) => {
            const wa = formatPhoneHref(req.phone_number);
            const busy = busyId === req.id;
            return (
              <article
                key={req.id}
                className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-[#0b1f3a]/25 hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3.5">
                  <div className="min-w-0">
                    <h3 className="truncate font-display text-xl font-extrabold uppercase leading-tight tracking-wide text-[#0b1f3a]">
                      {req.team_name}
                    </h3>
                    <p className="mt-1 flex items-center gap-1 truncate text-xs font-semibold text-slate-500">
                      <LuMapPin className="h-3.5 w-3.5 shrink-0 text-[#d4af57]" aria-hidden="true" />
                      {req.village_name || "Village not specified"}
                    </p>
                  </div>
                  <span
                    className={cx(
                      "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider",
                      STATUS_BADGE[req.status] || STATUS_BADGE.pending
                    )}
                  >
                    {req.status}
                  </span>
                </div>

                <div className="flex-1 space-y-2.5 px-4 py-3.5 text-xs">
                  <div className="flex items-center gap-2.5 text-slate-700">
                    <LuUser className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                    <span className="truncate font-bold text-slate-900">{req.admin_name || "No admin name"}</span>
                  </div>

                  {req.phone_number && (
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={`tel:${req.phone_number}`}
                        className="inline-flex min-w-0 items-center gap-2 truncate font-semibold text-slate-700 hover:text-[#0b1f3a]"
                      >
                        <LuPhone className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span className="truncate tabular-nums">{req.phone_number}</span>
                      </a>
                      {wa && (
                        <a
                          href={`https://wa.me/${wa}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[10.5px] font-bold text-emerald-700 ring-1 ring-inset ring-emerald-200 transition hover:bg-emerald-100"
                        >
                          <LuMessageCircle className="h-3 w-3" aria-hidden="true" />
                          WhatsApp
                        </a>
                      )}
                    </div>
                  )}

                  {req.email_address && (
                    <a
                      href={`mailto:${req.email_address}`}
                      className="flex items-center gap-2 truncate text-slate-600 hover:text-[#0b1f3a]"
                    >
                      <LuMail className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span className="truncate">{req.email_address}</span>
                    </a>
                  )}

                  <div className="flex items-center gap-2 text-slate-400">
                    <LuCalendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Requested {shortDate(req.created_at)}</span>
                  </div>
                </div>

                {activeTab === "pending" && (
                  <div className="grid grid-cols-2 gap-2 border-t border-slate-100 bg-slate-50/50 px-4 py-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(req, "approved")}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#0b1f3a] px-3 text-xs font-bold text-white transition hover:bg-[#13325b] disabled:opacity-50"
                    >
                      <LuCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      {busy ? "…" : "Approve"}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(req, "rejected")}
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-xs font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                    >
                      <LuX className="h-3.5 w-3.5" aria-hidden="true" />
                      Reject
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default TeamRequests;
