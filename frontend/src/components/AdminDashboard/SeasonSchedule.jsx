// Season schedule for team admins: view every reserved hosting window (season plan) and all scheduled match fixtures.
import React, { useEffect, useMemo, useState } from "react";
import { LuCalendarClock, LuCalendarDays, LuGitFork, LuMapPin, LuRadio } from "react-icons/lu";
import { publicApi, shortDate, teamNewsApi } from "../../api/sparkApi";
import { field, stageName, stageStyle } from "../ui/classes";
import { shortTeamName } from "../Scoring/scoreUtils";
import { Badge, cx, Spinner } from "../ui/kit";
import { useLoad } from "../Public/ui";
import TournamentBracketView from "../Public/TournamentBracketView";
import { Banner } from "./Team/common";

const PLAN_STATUS = {
  pending: ["Reserved", "amber"],
  allocated: ["Hosting", "blue"],
  completed: ["Completed", "green"],
  cancelled: ["Cancelled", "slate"],
};

const FIXTURE_FILTERS = [
  ["upcoming", "Upcoming"],
  ["mine", "My team"],
  ["live", "Live"],
  ["done", "Finished"],
  ["all", "All"],
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const parseDate = (s) => {
  if (!s) return null;
  const d = new Date(`${String(s).slice(0, 10)}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
};

const todayIso = () => {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const clock12 = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
  if (!m) return t || "TBD";
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "am" : "pm"}`;
};

const headingForDate = (iso, today) => {
  const d = parseDate(iso);
  if (!d) return iso;
  if (iso === today) return `Today · ${shortDate(iso)}`;
  const t = parseDate(today);
  if (t) {
    const diff = Math.round((d - t) / 86400000);
    if (diff === 1) return `Tomorrow · ${shortDate(iso)}`;
    if (diff === -1) return `Yesterday · ${shortDate(iso)}`;
  }
  return `${WEEKDAYS[d.getDay()]} · ${shortDate(iso)}`;
};

const SeasonSchedule = () => {
  const { data, error, loading } = useLoad(() => teamNewsApi.seasonSchedule(), []);
  const tournamentsRes = useLoad(() => publicApi.tournaments(), []);
  const [tab, setTab] = useState("plan"); // "plan" | "fixtures" | "bracket"
  const [filter, setFilter] = useState("upcoming");
  const [bracketTid, setBracketTid] = useState("");
  const [bracketDetail, setBracketDetail] = useState(null);
  const [bracketLoading, setBracketLoading] = useState(false);
  const [bracketError, setBracketError] = useState("");

  const today = useMemo(todayIso, []);
  const myTeamName = (data && data.myTeamName) || "";
  const reservations = (data && data.reservations) || [];
  const fixtures = (data && data.fixtures) || [];
  const allTournaments = useMemo(() => (Array.isArray(tournamentsRes.data) ? tournamentsRes.data : []), [tournamentsRes.data]);

  // Auto-select first tournament (preferring one with scheduled/played matches) when entering Bracket view
  useEffect(() => {
    if (bracketTid || !allTournaments.length) return;
    const withMatches = allTournaments.find((t) => (Number(t.matchesPlayed) || 0) + (Number(t.upcomingCount) || 0) + (Number(t.liveCount) || 0) > 0);
    setBracketTid(String((withMatches || allTournaments[0]).id));
  }, [allTournaments, bracketTid]);

  useEffect(() => {
    if (tab !== "bracket" || !bracketTid) return undefined;
    let alive = true;
    setBracketLoading(true);
    setBracketError("");
    publicApi
      .tournament(bracketTid)
      .then((res) => {
        if (alive) setBracketDetail(res);
      })
      .catch((e) => {
        if (alive) setBracketError(e.message || "Could not load tournament bracket.");
      })
      .finally(() => alive && setBracketLoading(false));
    return () => {
      alive = false;
    };
  }, [tab, bracketTid]);

  const openBracketFor = (tid) => {
    if (!tid) return;
    setBracketTid(String(tid));
    setTab("bracket");
  };

  const stats = useMemo(() => {
    const activePlans = reservations.filter((r) => r.status !== "cancelled").length;
    const liveMatches = fixtures.filter((f) => f.status === "ongoing").length;
    const upcomingMatches = fixtures.filter((f) => f.status !== "completed" && f.date >= today).length;
    return { activePlans, liveMatches, upcomingMatches };
  }, [reservations, fixtures, today]);

  const filteredFixtures = useMemo(() => {
    return fixtures.filter((f) => {
      if (filter === "upcoming") return f.status !== "completed" && f.status !== "ongoing" && f.date >= today;
      if (filter === "live") return f.status === "ongoing";
      if (filter === "done") return f.status === "completed";
      if (filter === "mine") {
        if (!myTeamName) return false;
        const me = myTeamName.toLowerCase();
        return (f.team1 || "").toLowerCase() === me || (f.team2 || "").toLowerCase() === me;
      }
      return true;
    });
  }, [fixtures, filter, today, myTeamName]);

  const groupedFixtures = useMemo(() => {
    const map = new Map();
    for (const f of filteredFixtures) {
      const k = f.date || "TBD";
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(f);
    }
    return [...map.entries()];
  }, [filteredFixtures]);

  if (loading && !data) return <Spinner />;
  if (error) return <Banner tone="error">{error}</Banner>;

  return (
    <div className={cx("mx-auto space-y-4", tab === "bracket" ? "max-w-6xl" : "max-w-3xl")}>
      {/* Compact stats strip */}
      <section className="grid grid-cols-3 divide-x divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        <div className="px-3 py-3 text-center">
          <p className="tabular text-xl font-bold leading-none text-slate-900">{stats.activePlans}</p>
          <p className="mt-1 text-[10.5px] font-medium uppercase tracking-wider text-slate-500">Events</p>
        </div>
        <div className="px-3 py-3 text-center">
          <p className={cx("tabular text-xl font-bold leading-none", stats.liveMatches > 0 ? "text-rose-600" : "text-slate-900")}>
            {stats.liveMatches}
          </p>
          <p className="mt-1 text-[10.5px] font-medium uppercase tracking-wider text-slate-500">Live</p>
        </div>
        <div className="px-3 py-3 text-center">
          <p className="tabular text-xl font-bold leading-none text-slate-900">{stats.upcomingMatches}</p>
          <p className="mt-1 text-[10.5px] font-medium uppercase tracking-wider text-slate-500">Upcoming</p>
        </div>
      </section>

      {/* Primary tab switch */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1 text-xs font-semibold" role="tablist">
        {[
          ["plan", `Season plan (${reservations.length})`],
          ["fixtures", `Fixtures (${fixtures.length})`],
          ["bracket", "Group chart"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={cx(
              "rounded-lg px-2 py-2 transition-all sm:px-3",
              tab === id ? "bg-white text-[#0b1f3a] shadow-sm" : "text-slate-600 hover:text-slate-900"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* SEASON PLAN */}
      {tab === "plan" && (
        reservations.length === 0 ? (
          <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <LuCalendarDays className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-bold text-slate-900">No season dates yet</p>
            <p className="mt-1 max-w-xs text-xs text-slate-500">
              When the association reserves tournament hosting dates, they will show up here.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            <ul className="divide-y divide-slate-100">
              {reservations.map((r) => {
                const start = parseDate(r.startDate);
                const [statusLabel, tone] = PLAN_STATUS[r.status] || PLAN_STATUS.pending;
                const cancelled = r.status === "cancelled";
                const isMine = myTeamName && r.host && r.host.toLowerCase() === myTeamName.toLowerCase();
                return (
                  <li
                    key={r.id}
                    className={cx("flex items-start gap-3.5 p-4", isMine && !cancelled && "bg-orange-50/40")}
                  >
                    <div
                      className={cx(
                        "flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl text-white",
                        cancelled
                          ? "bg-slate-300"
                          : r.status === "completed"
                            ? "bg-emerald-600"
                            : r.status === "pending"
                              ? "bg-amber-500"
                              : "bg-slate-900"
                      )}
                    >
                      <span className="tabular text-lg font-bold leading-none">{start ? start.getDate() : "—"}</span>
                      <span className="mt-0.5 text-[9px] font-bold uppercase tracking-wider opacity-85">
                        {start ? MONTHS[start.getMonth()] : ""}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className={cx("truncate text-sm font-bold", cancelled ? "text-slate-400 line-through" : "text-slate-900")}>
                              {r.tournament || r.host || "Tournament"}
                            </p>
                            {isMine && (
                              <span className="rounded bg-orange-600 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-white">
                                You host
                              </span>
                            )}
                          </div>
                          {r.tournament && r.host && (
                            <p className="mt-0.5 truncate text-xs text-slate-500" title={`Host: ${r.host}`}>
                              Host: {shortTeamName(r.host)}
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <Badge tone={tone}>{statusLabel}</Badge>
                          {r.tournamentId && (
                            <button
                              type="button"
                              onClick={() => openBracketFor(r.tournamentId)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[10.5px] font-bold text-[#0b1f3a] transition hover:bg-slate-50"
                            >
                              <LuGitFork className="h-3 w-3 text-[#b8922f]" aria-hidden="true" />
                              Group chart
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs font-medium text-slate-500">
                        {shortDate(r.startDate)} – {shortDate(r.endDate)} · {r.days} day{Number(r.days) === 1 ? "" : "s"}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )
      )}

      {/* FIXTURES */}
      {tab === "fixtures" && (
        <div className="space-y-3.5">
          <div className="-mx-0.5 flex gap-1.5 overflow-x-auto px-0.5 pb-0.5">
            {FIXTURE_FILTERS.map(([id, label]) => {
              const active = filter === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFilter(id)}
                  className={cx(
                    "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors",
                    active
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {groupedFixtures.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                <LuCalendarClock className="h-6 w-6" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-bold text-slate-900">No fixtures found</p>
              <p className="mt-1 text-xs text-slate-500">Try switching the filter above to view more matches.</p>
            </div>
          ) : (
            groupedFixtures.map(([iso, list]) => (
              <section key={iso} className="space-y-2">
                <h2 className="px-0.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                  {headingForDate(iso, today)}
                </h2>
                <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <ul className="divide-y divide-slate-100">
                    {list.map((f) => {
                      const live = f.status === "ongoing";
                      const done = f.status === "completed";
                      const me = myTeamName.toLowerCase();
                      const isMine =
                        me && ((f.team1 || "").toLowerCase() === me || (f.team2 || "").toLowerCase() === me);
                      return (
                        <li
                          key={f.id}
                          className={cx(
                            "p-3.5 sm:p-4",
                            live ? "bg-rose-50/40" : isMine ? "bg-orange-50/35" : ""
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="tabular font-bold text-slate-900">{clock12(f.time)}</span>
                                <span className="text-slate-300" aria-hidden="true">·</span>
                                <span className="truncate font-medium text-slate-500">
                                  {f.tournament} · M{f.matchNo}
                                </span>
                              </div>
                              <p className="mt-1 text-sm font-bold text-slate-900">
                                <span className="sm:hidden">{f.team1 ? shortTeamName(f.team1) : "TBD"}</span>
                                <span className="hidden sm:inline">{f.team1 || "TBD"}</span>{" "}
                                <span className="font-normal text-slate-400">vs</span>{" "}
                                <span className="sm:hidden">{f.team2 ? shortTeamName(f.team2) : "TBD"}</span>
                                <span className="hidden sm:inline">{f.team2 || "TBD"}</span>
                              </p>
                              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                                <span
                                  className={cx(
                                    "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                    stageStyle[f.stage] || stageStyle.group
                                  )}
                                >
                                  {stageName[f.stage] || f.stage}
                                  {f.group ? ` ${f.group}` : ""}
                                </span>
                                {f.venue && (
                                  <span className="inline-flex items-center gap-0.5 text-[11px] text-slate-500">
                                    <LuMapPin className="h-3 w-3 text-slate-400" aria-hidden="true" />
                                    {f.venue}
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="shrink-0">
                              {live ? (
                                <span className="inline-flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                                  <LuRadio className="h-3 w-3 animate-pulse" aria-hidden="true" />
                                  Live
                                </span>
                              ) : done ? (
                                <Badge tone="green">Finished</Badge>
                              ) : (
                                <Badge tone="slate">Scheduled</Badge>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {/* DIGITAL GROUP BRACKET CHART */}
      {tab === "bracket" && (
        <div className="space-y-4">
          {allTournaments.length > 0 && (
            <div className="flex flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center sm:justify-between sm:px-4">
              <label htmlFor="bracket-tournament-select" className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Select tournament
              </label>
              <select
                id="bracket-tournament-select"
                value={bracketTid}
                onChange={(e) => setBracketTid(e.target.value)}
                className={`${field} py-2 sm:w-80`}
              >
                {allTournaments.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({(Number(t.matchesPlayed) || 0) + (Number(t.upcomingCount) || 0) + (Number(t.liveCount) || 0)} matches)
                  </option>
                ))}
              </select>
            </div>
          )}

          {bracketLoading && <Spinner />}
          {bracketError && <Banner tone="error">{bracketError}</Banner>}
          {!bracketLoading && !bracketError && bracketDetail && (
            <TournamentBracketView tournament={bracketDetail} myTeamName={myTeamName} />
          )}
        </div>
      )}
    </div>
  );
};

export default SeasonSchedule;
