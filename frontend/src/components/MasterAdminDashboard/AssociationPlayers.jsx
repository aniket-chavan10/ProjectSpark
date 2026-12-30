import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  LuAward,
  LuBan,
  LuChevronDown,
  LuList,
  LuMessageCircle,
  LuPhone,
  LuSearch,
  LuShieldCheck,
  LuUsersRound,
} from "react-icons/lu";
import { associationApi, shortDate } from "../../api/sparkApi";
import { Alert, PlayerAvatar, Spinner, TeamLogo, cx } from "../ui/kit";
import { field } from "../ui/classes";
import { useDebounced } from "../Public/ui";
import { PlayerAchievementCrest } from "../AdminDashboard/AchievementBadge";
import { BadgeModerationModal, QuickBanModal, formatPhoneHref } from "./ModerationModals";

function PlayerBadgeStrip({ badges = [], onClick }) {
  if (!badges.length) return <span className="text-xs text-slate-300">—</span>;
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-full bg-slate-50 px-2 py-0.5 ring-1 ring-inset ring-slate-200 transition hover:bg-slate-100"
      title="View or take down badges"
    >
      <span className="flex -space-x-1">
        {badges.slice(0, 3).map((b) => (
          <PlayerAchievementCrest key={b.key} category={b.key} source={b.source || "milestone"} size={18} />
        ))}
      </span>
      <span className="text-[11px] font-extrabold text-[#0b1f3a] tabular-nums">{badges.length}</span>
    </button>
  );
}

const PlayersList = ({ goTo }) => {
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [teamId, setTeamId] = useState("");
  const [quickFilter, setQuickFilter] = useState("all"); // "all" | "banned" | "badged"
  const [teams, setTeams] = useState([]);
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [reloadTick, setReloadTick] = useState(0);
  const [banTarget, setBanTarget] = useState(null);
  const [badgeSubject, setBadgeSubject] = useState(null);

  const reload = () => setReloadTick((n) => n + 1);

  useEffect(() => {
    associationApi.teams("").then((r) => setTeams(r.items)).catch(() => {});
  }, []);

  useEffect(() => {
    setPage(1);
  }, [search, teamId]);

  useEffect(() => {
    let alive = true;
    associationApi
      .players({ q: search, teamId, page, pageSize: 30 })
      .then((d) => {
        if (alive) {
          setError("");
          setData(d);
        }
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [search, teamId, page, reloadTick]);

  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const shown = useMemo(() => {
    const items = data ? data.items : [];
    if (quickFilter === "banned") return items.filter((p) => p.banned);
    if (quickFilter === "badged") return items.filter((p) => (p.badges || []).length > 0);
    return items;
  }, [data, quickFilter]);

  const freshBadgeSubject = badgeSubject
    ? (() => {
        const match = (data?.items || []).find((p) => p.id === badgeSubject.subjectId);
        return match
          ? { ...badgeSubject, badges: match.badges || [], revokedBadges: match.revokedBadges || [] }
          : badgeSubject;
      })()
    : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <LuSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by player name, mobile or email"
            className={cx(field, "!pl-10")}
          />
        </div>
        <select
          aria-label="Filter by team"
          value={teamId}
          onChange={(e) => setTeamId(e.target.value)}
          className={cx(field, "lg:w-64")}
        >
          <option value="">All teams</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <div className="flex gap-1.5">
          {[
            { id: "all", label: "All" },
            { id: "badged", label: "With badges" },
            { id: "banned", label: "Banned" },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setQuickFilter(f.id)}
              className={cx(
                "shrink-0 rounded-full px-3 py-2 text-xs font-bold transition",
                quickFilter === f.id
                  ? "bg-[#0b1f3a] text-white"
                  : "bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}
      {!data && !error && <Spinner />}

      {data && (
        <>
          <p className="text-xs font-semibold text-slate-500">
            Showing {shown.length} of {data.total} players
          </p>

          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {shown.map((p) => {
              const wa = formatPhoneHref(p.mobile);
              const badges = p.badges || [];
              const hasBadgeState = badges.length > 0 || (p.revokedBadges || []).length > 0;
              return (
                <article
                  key={p.id}
                  className={cx(
                    "rounded-2xl border bg-white p-4 shadow-sm",
                    p.banned ? "border-rose-200 bg-rose-50/30" : "border-slate-200"
                  )}
                >
                  <div className="flex items-start gap-3">
                    <PlayerAvatar name={p.name || ""} photo={p.photo} id={p.id} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link to={`/players/${p.id}`} className="truncate text-sm font-bold text-[#0b1f3a]">
                          {p.name}
                        </Link>
                        {p.isCaptain && <span className="rounded bg-[#d4af57] px-1.5 py-0.5 text-[9px] font-extrabold text-[#071529]">C</span>}
                        {p.isViceCaptain && !p.isCaptain && <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-extrabold text-slate-700">VC</span>}
                      </div>
                      <button type="button" onClick={() => p.teamId && goTo("all-teams", p.teamId)} className="truncate text-xs font-semibold text-[#0f3460] hover:underline">
                        {p.teamName || "No team"}
                      </button>
                      {p.mobile && (
                        <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                          <a href={`tel:${p.mobile}`} className="inline-flex items-center gap-1 tabular-nums">
                            <LuPhone className="h-3 w-3" aria-hidden="true" />
                            {p.mobile}
                          </a>
                          {wa && (
                            <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="text-emerald-600">
                              <LuMessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                    <span
                      className={cx(
                        "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase",
                        p.banned ? "bg-rose-50 text-rose-700 ring-1 ring-inset ring-rose-200" : "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                      )}
                    >
                      {p.banned ? "Banned" : "Active"}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-4 gap-2 rounded-xl bg-slate-50 py-2 text-center text-xs tabular-nums">
                    <div><p className="font-extrabold text-[#0b1f3a]">{p.matches}</p><p className="text-[9.5px] font-bold uppercase text-slate-400">Mat</p></div>
                    <div><p className="font-extrabold text-[#0b1f3a]">{p.runs}</p><p className="text-[9.5px] font-bold uppercase text-slate-400">Runs</p></div>
                    <div><p className="font-extrabold text-[#0b1f3a]">{p.wickets}</p><p className="text-[9.5px] font-bold uppercase text-slate-400">Wkts</p></div>
                    <div><p className="font-extrabold text-[#0b1f3a]">{p.rating ?? "—"}</p><p className="text-[9.5px] font-bold uppercase text-slate-400">Rate</p></div>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    {hasBadgeState && (
                      <button
                        type="button"
                        onClick={() => setBadgeSubject({ subjectType: "player", subjectId: p.id, name: p.name, badges, revokedBadges: p.revokedBadges || [] })}
                        className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-[#0b1f3a]"
                      >
                        <LuAward className="h-3.5 w-3.5 text-[#d4af57]" aria-hidden="true" />
                        Badges ({badges.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setBanTarget({ subjectType: "player", subjectId: p.id, name: p.name, banned: p.banned, banId: p.banId, banReason: p.banReason })}
                      className={cx(
                        "inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border text-xs font-bold",
                        p.banned ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-white text-rose-700"
                      )}
                    >
                      {p.banned ? <LuShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> : <LuBan className="h-3.5 w-3.5" aria-hidden="true" />}
                      {p.banned ? "Unban" : "Ban"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead className="border-b border-slate-200 bg-[#0b1f3a] text-[10.5px] font-bold uppercase tracking-wider text-slate-200">
                <tr>
                  <th className="px-4 py-3">Player</th>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-3 py-3 text-right">Mat</th>
                  <th className="px-3 py-3 text-right">Runs</th>
                  <th className="px-3 py-3 text-right">Wkts</th>
                  <th className="px-3 py-3 text-right">Rating</th>
                  <th className="px-3 py-3 text-center">Badges</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((p) => {
                  const wa = formatPhoneHref(p.mobile);
                  const badges = p.badges || [];
                  const hasBadgeState = badges.length > 0 || (p.revokedBadges || []).length > 0;
                  return (
                    <tr key={p.id} className={cx("transition hover:bg-slate-50", p.banned && "bg-rose-50/40")}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <PlayerAvatar name={p.name || ""} photo={p.photo} id={p.id} size={36} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <Link to={`/players/${p.id}`} className="font-bold text-[#0b1f3a] hover:underline">
                                {p.name}
                              </Link>
                              {p.isCaptain && <span className="rounded bg-[#d4af57] px-1 py-0.5 text-[9px] font-extrabold text-[#071529]">C</span>}
                              {p.isViceCaptain && !p.isCaptain && <span className="rounded bg-slate-200 px-1 py-0.5 text-[9px] font-extrabold text-slate-700">VC</span>}
                            </div>
                            {p.banned && (
                              <p className="text-[10.5px] font-bold text-rose-700">
                                Banned{p.bannedUntil ? ` until ${shortDate(p.bannedUntil)}` : ""}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {p.teamId ? (
                          <button type="button" className="text-xs font-bold text-[#0f3460] hover:underline" onClick={() => goTo("all-teams", p.teamId)}>
                            {p.teamName || "—"}
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <div className="flex items-center gap-2">
                          {p.mobile ? (
                            <a href={`tel:${p.mobile}`} className="font-semibold text-slate-700 hover:text-[#0b1f3a] tabular-nums">
                              {p.mobile}
                            </a>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                          {wa && (
                            <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="text-emerald-600 hover:text-emerald-700" title="WhatsApp">
                              <LuMessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                        {p.email && <p className="truncate text-[11px] text-slate-400">{p.email}</p>}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-slate-600">{p.matches}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-slate-700">{p.runs}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-slate-700">{p.wickets}</td>
                      <td className="px-3 py-3 text-right font-extrabold text-[#0b1f3a] tabular-nums">{p.rating ?? "—"}</td>
                      <td className="px-3 py-3 text-center">
                        {hasBadgeState ? (
                          <PlayerBadgeStrip
                            badges={badges}
                            onClick={() => setBadgeSubject({ subjectType: "player", subjectId: p.id, name: p.name, badges, revokedBadges: p.revokedBadges || [] })}
                          />
                        ) : (
                          <span className="text-xs text-slate-300">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setBanTarget({ subjectType: "player", subjectId: p.id, name: p.name, banned: p.banned, banId: p.banId, banReason: p.banReason })}
                          className={cx(
                            "inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition",
                            p.banned
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                              : "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                          )}
                        >
                          {p.banned ? <LuShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> : <LuBan className="h-3.5 w-3.5" aria-hidden="true" />}
                          {p.banned ? "Unban" : "Ban"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {pages > 1 && (
            <div className="flex items-center justify-between">
              <button
                type="button"
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#0b1f3a] transition hover:bg-slate-50 disabled:opacity-40"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                ← Previous
              </button>
              <span className="text-xs font-semibold text-slate-500">Page {page} of {pages}</span>
              <button
                type="button"
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#0b1f3a] transition hover:bg-slate-50 disabled:opacity-40"
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}

      {banTarget && <QuickBanModal target={banTarget} onClose={() => setBanTarget(null)} onDone={reload} />}
      {freshBadgeSubject && (
        <BadgeModerationModal subject={freshBadgeSubject} onClose={() => setBadgeSubject(null)} onChanged={reload} />
      )}
    </div>
  );
};

// Every player grouped under their team with quick Ban/Unban and Badges moderation.
const TeamWise = ({ goTo }) => {
  const [q, setQ] = useState("");
  const [players, setPlayers] = useState(null);
  const [teams, setTeams] = useState([]);
  const [error, setError] = useState("");
  const [openIds, setOpenIds] = useState(() => new Set());
  const [reloadTick, setReloadTick] = useState(0);
  const [banTarget, setBanTarget] = useState(null);
  const [badgeSubject, setBadgeSubject] = useState(null);

  const reload = () => setReloadTick((n) => n + 1);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [t, first] = await Promise.all([associationApi.teams(""), associationApi.players({ page: 1, pageSize: 100 })]);
        let items = first.items;
        const pages = Math.min(Math.ceil(first.total / first.pageSize), 20);
        for (let pg = 2; pg <= pages; pg += 1) {
          items = items.concat((await associationApi.players({ page: pg, pageSize: 100 })).items);
        }
        if (alive) {
          setTeams(t.items);
          setPlayers(items);
        }
      } catch (e) {
        if (alive) setError(e.message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [reloadTick]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!players) return <Spinner label="Loading every squad…" />;

  const text = q.trim().toLowerCase();
  const groups = teams
    .map((t) => ({
      t,
      list: players.filter(
        (p) => p.teamId === t.id && (!text || `${p.name} ${p.mobile} ${t.name}`.toLowerCase().includes(text))
      ),
    }))
    .filter((g) => !text || g.list.length > 0);
  const toggle = (id) =>
    setOpenIds((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const freshBadgeSubject = badgeSubject
    ? (() => {
        const match = players.find((p) => p.id === badgeSubject.subjectId);
        return match
          ? { ...badgeSubject, badges: match.badges || [], revokedBadges: match.revokedBadges || [] }
          : badgeSubject;
      })()
    : null;

  return (
    <div className="space-y-4">
      <div className="relative">
        <LuSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input className={cx(field, "!pl-10")} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a player or team" />
      </div>
      <p className="text-xs font-semibold text-slate-500">{groups.length} teams · {players.length} players</p>

      <div className="space-y-3">
        {groups.map(({ t, list }) => {
          const open = text ? true : openIds.has(t.id);
          return (
            <section key={t.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                <button type="button" onClick={() => toggle(t.id)} aria-expanded={open} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <TeamLogo team={{ id: t.id, name: t.name, logo: t.logo }} size={40} />
                  <span className="min-w-0">
                    <span className="block truncate font-display text-lg font-extrabold uppercase tracking-wide text-[#0b1f3a]">{t.name}</span>
                    <span className="block text-xs font-medium text-slate-500">
                      {t.players} player{t.players === 1 ? "" : "s"}
                      {t.players < 11 ? ` · ${11 - t.players} short` : ""}
                    </span>
                  </span>
                </button>
                {!open && list.length > 0 && (
                  <span className="hidden -space-x-2 sm:flex" aria-hidden="true">
                    {list.slice(0, 8).map((p) => <PlayerAvatar key={p.id} name={p.name || ""} photo={p.photo} id={p.id} size={28} ring />)}
                  </span>
                )}
                {t.banned && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-rose-700 ring-1 ring-inset ring-rose-200">
                    Banned
                  </span>
                )}
                <button type="button" className="text-xs font-bold text-[#0f3460] hover:underline" onClick={() => goTo("all-teams", t.id)}>
                  Team page
                </button>
                <button type="button" onClick={() => toggle(t.id)} aria-label={open ? "Hide players" : "Show players"} className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100">
                  <LuChevronDown className={cx("h-5 w-5 transition", open && "rotate-180")} aria-hidden="true" />
                </button>
              </div>
              {open && (
                <ul className="grid gap-px border-t border-slate-100 bg-slate-100 sm:grid-cols-2 xl:grid-cols-3">
                  {list.length === 0 && (
                    <li className="bg-white px-4 py-3 text-sm text-slate-500 sm:col-span-2 xl:col-span-3">No players yet.</li>
                  )}
                  {list.map((p) => {
                    const badges = p.badges || [];
                    const hasBadgeState = badges.length > 0 || (p.revokedBadges || []).length > 0;
                    return (
                      <li key={p.id} className={cx("flex items-center gap-2.5 bg-white px-4 py-3", p.banned && "bg-rose-50/40")}>
                        <PlayerAvatar name={p.name || ""} photo={p.photo} id={p.id} size={38} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate text-sm font-bold text-[#0b1f3a]">{p.name}</p>
                            {p.isCaptain && <span className="rounded bg-[#d4af57] px-1 py-0.5 text-[9px] font-extrabold text-[#071529]">C</span>}
                            {p.isViceCaptain && !p.isCaptain && <span className="rounded bg-slate-200 px-1 py-0.5 text-[9px] font-extrabold text-slate-700">VC</span>}
                          </div>
                          <p className="truncate text-xs text-slate-500 tabular-nums">
                            {p.mobile || "No phone"}
                            {p.matches ? ` · ${p.runs}R · ${p.wickets}W` : ""}
                          </p>
                        </div>
                        {hasBadgeState && (
                          <button
                            type="button"
                            onClick={() => setBadgeSubject({ subjectType: "player", subjectId: p.id, name: p.name, badges, revokedBadges: p.revokedBadges || [] })}
                            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-1.5 text-[10.5px] font-bold text-[#0b1f3a]"
                            title="Manage badges"
                          >
                            <LuAward className="h-3 w-3 text-[#d4af57]" aria-hidden="true" />
                            {badges.length}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setBanTarget({ subjectType: "player", subjectId: p.id, name: p.name, banned: p.banned, banId: p.banId, banReason: p.banReason })}
                          title={p.banned ? "Lift ban" : "Ban player"}
                          className={cx(
                            "inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border transition",
                            p.banned ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
                          )}
                        >
                          {p.banned ? <LuShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> : <LuBan className="h-3.5 w-3.5" aria-hidden="true" />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {banTarget && <QuickBanModal target={banTarget} onClose={() => setBanTarget(null)} onDone={reload} />}
      {freshBadgeSubject && (
        <BadgeModerationModal subject={freshBadgeSubject} onClose={() => setBadgeSubject(null)} onChanged={reload} />
      )}
    </div>
  );
};

const AssociationPlayers = ({ goTo }) => {
  const [view, setView] = useState("list");
  return (
    <div className="space-y-5">
      {/* Royal Navy & Gold Header */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d2546] via-[#091b33] to-[#050f1e] text-white shadow-md">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#d4af57]">
              Members directory
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold uppercase leading-none tracking-wide sm:text-3xl">
              Players
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Contacts, C/VC roles, ratings, bans, and badge moderation across every registered team.
            </p>
          </div>
          <div className="inline-flex shrink-0 rounded-xl bg-white/10 p-1 ring-1 ring-inset ring-white/15">
            {[
              { id: "list", label: "All players", icon: LuList },
              { id: "teams", label: "Team by team", icon: LuUsersRound },
            ].map((t) => {
              const Icon = t.icon;
              const active = view === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setView(t.id)}
                  className={cx(
                    "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition",
                    active ? "bg-[#d4af57] text-[#071529]" : "text-slate-200 hover:text-white"
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
        <div className="h-[2px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/50 to-transparent" aria-hidden="true" />
      </section>

      {view === "list" ? <PlayersList goTo={goTo} /> : <TeamWise goTo={goTo} />}
    </div>
  );
};

export default AssociationPlayers;
