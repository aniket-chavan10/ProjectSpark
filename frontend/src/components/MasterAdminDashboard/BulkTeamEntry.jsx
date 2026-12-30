import { useCallback, useEffect, useMemo, useState } from "react";
import {
  LuCheck,
  LuCheckCheck,
  LuRefreshCw,
  LuSearch,
  LuTrash2,
  LuUserPlus,
  LuUsers,
  LuX,
} from "react-icons/lu";
import { associationApi, fileUrl, shortDate } from "../../api/sparkApi";
import { Banner, Pill, Spinner } from "../AdminDashboard/Team/common";
import { btn, card, field, label } from "../ui/classes";

const STATUS_TONE = {
  open: "green",
  live: "red",
  in_progress: "blue",
  pending: "amber",
  completed: "slate",
};

const FILTER_TABS = [
  { id: "available", label: "Not registered" },
  { id: "registered", label: "Registered" },
  { id: "all", label: "All teams" },
];

function TeamAvatar({ team }) {
  const src = fileUrl(team.logo);
  if (src) {
    return (
      <img
        src={src}
        alt=""
        className="h-9 w-9 shrink-0 rounded-full border border-slate-200 bg-white object-cover"
      />
    );
  }
  const initials = String(team.name || "T")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0b1f3a] text-[11px] font-bold text-white">
      {initials}
    </span>
  );
}

/** Master Admin page to register multiple teams to a tournament in one step. */
export default function BulkTeamEntry() {
  const [tournaments, setTournaments] = useState([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState("");
  const [tournament, setTournament] = useState(null);
  const [teams, setTeams] = useState([]);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [regStatus, setRegStatus] = useState("confirmed");
  const [filterTab, setFilterTab] = useState("available");
  const [query, setQuery] = useState("");

  const [loadingList, setLoadingList] = useState(true);
  const [loadingTeams, setLoadingTeams] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const loadTournaments = useCallback(async (keepId) => {
    setLoadingList(true);
    try {
      const list = await associationApi.bulkEntryTournaments();
      setTournaments(list || []);
      setSelectedTournamentId((prev) => {
        const wanted = keepId || prev;
        if (wanted && (list || []).some((t) => String(t.id) === String(wanted))) {
          return String(wanted);
        }
        return list && list.length > 0 ? String(list[0].id) : "";
      });
    } catch (e) {
      setError(e.message || "Could not load tournaments.");
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadTeams = useCallback(async (tid) => {
    if (!tid) {
      setTournament(null);
      setTeams([]);
      return;
    }
    setLoadingTeams(true);
    setError("");
    try {
      const data = await associationApi.bulkEntryTeams(tid);
      setTournament(data.tournament);
      setTeams(data.items || []);
      setSelectedIds(new Set());
    } catch (e) {
      setError(e.message || "Could not load teams.");
    } finally {
      setLoadingTeams(false);
    }
  }, []);

  useEffect(() => {
    loadTournaments();
  }, [loadTournaments]);

  useEffect(() => {
    if (selectedTournamentId) {
      loadTeams(selectedTournamentId);
    }
  }, [selectedTournamentId, loadTeams]);

  const counts = useMemo(() => {
    let available = 0;
    let registered = 0;
    for (const t of teams) {
      if (t.participantStatus) registered += 1;
      else if (!t.banned) available += 1;
    }
    return { available, registered, all: teams.length };
  }, [teams]);

  const filteredTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return teams.filter((t) => {
      if (filterTab === "available" && t.participantStatus) return false;
      if (filterTab === "registered" && !t.participantStatus) return false;
      if (!q) return true;
      return (
        String(t.name || "").toLowerCase().includes(q) ||
        String(t.village || "").toLowerCase().includes(q) ||
        String(t.adminName || "").toLowerCase().includes(q)
      );
    });
  }, [teams, filterTab, query]);

  const eligibleVisible = useMemo(
    () => filteredTeams.filter((t) => !t.participantStatus && !t.banned),
    [filteredTeams]
  );

  const toggleTeam = (team) => {
    if (team.participantStatus || team.banned) return;
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(team.id)) next.delete(team.id);
      else next.add(team.id);
      return next;
    });
  };

  const selectAllVisible = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      eligibleVisible.forEach((t) => next.add(t.id));
      return next;
    });
  };

  const fillRemainingSlots = () => {
    if (!tournament) return;
    const slots = Math.max(0, tournament.availableSlots);
    if (slots === 0) return;
    const pool = eligibleVisible.length > 0 ? eligibleVisible : teams.filter((t) => !t.participantStatus && !t.banned);
    setSelectedIds(new Set(pool.slice(0, slots).map((t) => t.id)));
  };

  const clearSelection = () => setSelectedIds(new Set());

  const handleApply = async () => {
    if (!tournament || selectedIds.size === 0) return;
    setSubmitting(true);
    setError("");
    setDone("");
    try {
      const res = await associationApi.bulkApplyTeams(tournament.id, {
        teamIds: [...selectedIds],
        status: regStatus,
      });
      const addedCount = (res.added || []).length;
      const skippedCount = (res.skipped || []).length;
      setDone(
        `Registered ${addedCount} team${addedCount === 1 ? "" : "s"} as ${
          res.status === "confirmed" ? "Confirmed" : "Payment pending"
        }.${skippedCount ? ` Skipped ${skippedCount}.` : ""} (${res.appliedCount}/${res.totalSlots} slots filled.)`
      );
      await Promise.all([loadTeams(String(tournament.id)), loadTournaments(String(tournament.id))]);
    } catch (e) {
      setError(e.message || "Could not register selected teams.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemove = async (team) => {
    if (!tournament || team.hasFixtures) return;
    setRemovingId(team.id);
    setError("");
    setDone("");
    try {
      await associationApi.bulkRemoveParticipant(tournament.id, team.id);
      setDone(`Removed ${team.name} from ${tournament.name}.`);
      await Promise.all([loadTeams(String(tournament.id)), loadTournaments(String(tournament.id))]);
    } catch (e) {
      setError(e.message || "Could not remove team.");
    } finally {
      setRemovingId(null);
    }
  };

  const overLimit = tournament ? selectedIds.size > tournament.availableSlots : false;
  const pct = tournament && tournament.totalSlots > 0
    ? Math.min(100, Math.round((tournament.appliedCount / tournament.totalSlots) * 100))
    : 0;

  return (
    <div className="space-y-5">
      {error && <Banner tone="error">{error}</Banner>}
      {done && <Banner tone="success">{done}</Banner>}

      {/* Tournament selector & summary */}
      <section className={`${card} p-5`}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0 flex-1">
            <label htmlFor="bulk-tournament-select" className={label}>
              Select tournament
            </label>
            {loadingList && tournaments.length === 0 ? (
              <div className="py-2"><Spinner /></div>
            ) : tournaments.length === 0 ? (
              <p className="text-sm text-slate-500">No tournaments found yet. Create a tournament first.</p>
            ) : (
              <select
                id="bulk-tournament-select"
                value={selectedTournamentId}
                onChange={(e) => {
                  setSelectedTournamentId(e.target.value);
                  setDone("");
                  setError("");
                }}
                className={field}
              >
                {tournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.appliedCount}/{t.totalSlots} teams · {t.status}
                    {t.startDate ? ` · ${shortDate(t.startDate)}` : ""})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div>
              <span className={label}>Entry status</span>
              <div className="inline-flex rounded-xl border border-ink-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setRegStatus("confirmed")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    regStatus === "confirmed"
                      ? "bg-[#0b1f3a] text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Confirmed
                </button>
                <button
                  type="button"
                  onClick={() => setRegStatus("payment_pending")}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                    regStatus === "payment_pending"
                      ? "bg-[#0b1f3a] text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Payment pending
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setDone("");
                loadTournaments(selectedTournamentId);
                if (selectedTournamentId) loadTeams(selectedTournamentId);
              }}
              className={btn.secondary}
              disabled={loadingTeams}
            >
              <LuRefreshCw className={`h-4 w-4 ${loadingTeams ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        {tournament && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Pill tone={STATUS_TONE[tournament.status] || "slate"}>{tournament.status}</Pill>
                {tournament.venue && <span className="text-xs font-medium text-slate-500">{tournament.venue}</span>}
                {tournament.startDate && (
                  <span className="text-xs text-slate-400">
                    {shortDate(tournament.startDate)}
                    {tournament.endDate && tournament.endDate !== tournament.startDate
                      ? ` – ${shortDate(tournament.endDate)}`
                      : ""}
                  </span>
                )}
              </div>
              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                {tournament.appliedCount} / {tournament.totalSlots} slots filled
              </span>
            </div>

            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-[#0b1f3a] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Total slots</p>
                <p className="mt-0.5 text-lg font-extrabold text-[#0b1f3a] tabular-nums">{tournament.totalSlots}</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Registered</p>
                <p className="mt-0.5 text-lg font-extrabold text-emerald-700 tabular-nums">{tournament.appliedCount}</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Remaining</p>
                <p className="mt-0.5 text-lg font-extrabold text-[#b8922f] tabular-nums">{tournament.availableSlots}</p>
              </div>
              <div className="rounded-xl border border-slate-100 bg-slate-50/70 px-3.5 py-2.5">
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Selected</p>
                <p className={`mt-0.5 text-lg font-extrabold tabular-nums ${overLimit ? "text-red-600" : "text-[#0b1f3a]"}`}>
                  {selectedIds.size}
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Team selection list */}
      {tournament && (
        <section className={`${card} overflow-hidden`}>
          {/* Toolbar */}
          <div className="space-y-3 border-b border-slate-100 p-4 sm:p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              {/* Filter tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {FILTER_TABS.map((tab) => {
                  const active = filterTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterTab(tab.id)}
                      className={`shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                        active
                          ? "bg-[#0b1f3a] text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
                      }`}
                    >
                      {tab.label} ({counts[tab.id]})
                    </button>
                  );
                })}
              </div>

              {/* Search */}
              <div className="relative w-full md:w-72">
                <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search team or village"
                  className={`${field} py-2 pl-9`}
                />
              </div>
            </div>

            {/* Bulk quick actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={fillRemainingSlots}
                disabled={tournament.availableSlots === 0 || counts.available === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#d4af57]/60 bg-amber-50/70 px-3 py-1.5 text-xs font-bold text-[#7c5c12] transition hover:bg-amber-100/70 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <LuCheckCheck className="h-3.5 w-3.5" />
                Fill remaining ({Math.min(tournament.availableSlots, eligibleVisible.length || counts.available)})
              </button>
              <button
                type="button"
                onClick={selectAllVisible}
                disabled={eligibleVisible.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
              >
                Select all shown ({eligibleVisible.length})
              </button>
              {selectedIds.size > 0 && (
                <button
                  type="button"
                  onClick={clearSelection}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <LuX className="h-3.5 w-3.5" />
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Rows */}
          {loadingTeams ? (
            <div className="flex justify-center py-12"><Spinner /></div>
          ) : filteredTeams.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No teams match this filter.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredTeams.map((team) => {
                const isRegistered = Boolean(team.participantStatus);
                const disabled = isRegistered || team.banned;
                const checked = selectedIds.has(team.id);

                return (
                  <div
                    key={team.id}
                    onClick={() => !disabled && toggleTeam(team)}
                    className={`flex items-center gap-3 px-4 py-3 transition sm:px-5 ${
                      disabled
                        ? "bg-slate-50/40"
                        : checked
                          ? "cursor-pointer bg-blue-50/55"
                          : "cursor-pointer hover:bg-slate-50"
                    }`}
                  >
                    {/* Checkbox */}
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleTeam(team);
                      }}
                      aria-label={`Select ${team.name}`}
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition ${
                        disabled
                          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-300"
                          : checked
                            ? "border-[#0b1f3a] bg-[#0b1f3a] text-white"
                            : "border-slate-300 bg-white hover:border-[#0b1f3a]"
                      }`}
                    >
                      {(checked || isRegistered) && <LuCheck className="h-3.5 w-3.5" strokeWidth={3} />}
                    </button>

                    <TeamAvatar team={team} />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[#0b1f3a]">{team.name}</p>
                      <p className="flex flex-wrap items-center gap-x-2.5 text-xs text-slate-500">
                        {team.village && <span className="truncate">{team.village}</span>}
                        <span className="inline-flex items-center gap-1 tabular-nums">
                          <LuUsers className="h-3 w-3 text-slate-400" />
                          {team.players}
                        </span>
                      </p>
                    </div>

                    {/* Right status / remove */}
                    <div className="flex shrink-0 items-center gap-2">
                      {team.banned && <Pill tone="red">Banned</Pill>}
                      {isRegistered && (
                        <>
                          <Pill tone={team.participantStatus === "confirmed" ? "green" : "amber"}>
                            {team.participantStatus === "confirmed" ? "Confirmed" : "Pending"}
                            {team.groupName ? ` · G${team.groupName}` : ""}
                          </Pill>
                          {!team.hasFixtures && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemove(team);
                              }}
                              disabled={removingId === team.id}
                              title="Remove from tournament"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                            >
                              <LuTrash2 className="h-4 w-4" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Sticky bottom submit bar */}
          <div className="sticky bottom-0 flex flex-col gap-2.5 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="text-xs font-medium text-slate-600">
              {overLimit ? (
                <span className="font-bold text-red-600">
                  {selectedIds.size} selected — only {tournament.availableSlots} slot{tournament.availableSlots === 1 ? "" : "s"} remaining.
                </span>
              ) : selectedIds.size > 0 ? (
                <span>
                  <strong className="text-[#0b1f3a]">{selectedIds.size}</strong> team{selectedIds.size === 1 ? "" : "s"} selected · will be added as{" "}
                  <strong className="text-[#0b1f3a]">{regStatus === "confirmed" ? "Confirmed" : "Payment pending"}</strong>
                </span>
              ) : (
                <span>Select teams above to register them together.</span>
              )}
            </div>

            <button
              type="button"
              onClick={handleApply}
              disabled={selectedIds.size === 0 || overLimit || submitting}
              className={btn.dark}
            >
              <LuUserPlus className="h-4 w-4" />
              {submitting
                ? "Registering..."
                : `Apply ${selectedIds.size || ""} ${selectedIds.size === 1 ? "team" : "teams"}`}
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
