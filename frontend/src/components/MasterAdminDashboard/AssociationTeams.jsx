import React, { useMemo, useState } from "react";
import {
  LuAward,
  LuBan,
  LuChevronRight,
  LuInbox,
  LuMapPin,
  LuMessageCircle,
  LuPhone,
  LuSearch,
  LuShieldCheck,
  LuShirt,
  LuTrophy,
  LuUserCog,
  LuUsersRound,
} from "react-icons/lu";
import { associationApi } from "../../api/sparkApi";
import { Alert, Button, Spinner, TeamLogo, cx } from "../ui/kit";
import { field } from "../ui/classes";
import { useDebounced, useLoad } from "../Public/ui";
import { TeamAchievementCrest } from "../AdminDashboard/AchievementBadge";
import { BadgeModerationModal, QuickBanModal, formatPhoneHref } from "./ModerationModals";
import TeamDetail from "./TeamDetail";

const SQUAD = 11;

const FILTERS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "banned", label: "Banned" },
  { id: "short", label: "Short squad" },
  { id: "badged", label: "With badges" },
];

const Figure = ({ label, value }) => (
  <div className="min-w-0 text-center">
    <p className="font-display text-xl font-extrabold leading-none text-[#0b1f3a] tabular-nums">{value}</p>
    <p className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
  </div>
);

function ContactSlot({ label, labelCls, name, phone }) {
  const wa = formatPhoneHref(phone);
  return (
    <div className="min-w-0">
      <div className="flex items-center gap-1.5">
        <span className={cx("text-[9.5px] font-extrabold uppercase tracking-[0.12em]", labelCls)}>
          {label}
        </span>
      </div>
      <p className={cx("mt-0.5 truncate text-[12.5px]", name ? "font-bold text-slate-900" : "text-slate-400")}>
        {name || "—"}
      </p>
      {phone ? (
        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
          <a
            href={`tel:${phone}`}
            onClick={(e) => e.stopPropagation()}
            className="truncate tabular-nums hover:text-[#0b1f3a] hover:underline"
          >
            {phone}
          </a>
          {wa && (
            <a
              href={`https://wa.me/${wa}`}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              title={`WhatsApp ${name || label}`}
              className="inline-flex shrink-0 items-center text-emerald-600 transition hover:text-emerald-700"
            >
              <LuMessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      ) : (
        <p className="mt-0.5 text-[11px] text-slate-300">No phone</p>
      )}
    </div>
  );
}

function TeamCard({ t, onOpen, onBan, onManageBadges }) {
  const short = t.players < SQUAD;
  const activeBadges = t.badges || [];
  const hasAnyBadgeState = activeBadges.length > 0 || (t.revokedBadges || []).length > 0;
  const isFirst = t.rank === 1 && !t.banned;

  return (
    <article
      className={cx(
        "flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border bg-white shadow-sm transition hover:shadow-md",
        t.banned
          ? "border-rose-200 border-l-[4px] border-l-rose-500"
          : isFirst
            ? "border-[#d4af57]/50 border-l-[4px] border-l-[#d4af57]"
            : "border-slate-200 hover:border-[#0b1f3a]/30"
      )}
    >
      {/* Main Header: Identity left, Stats right */}
      <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:p-5">
        <button type="button" onClick={onOpen} className="group flex min-w-0 flex-1 items-center gap-3.5 text-left">
          <div className={cx("shrink-0 rounded-full", isFirst && "ring-2 ring-[#d4af57]")}>
            <TeamLogo team={{ id: t.id, name: t.name, logo: t.logo }} size={50} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate font-display text-xl font-extrabold uppercase leading-tight tracking-wide text-[#0b1f3a] group-hover:text-[#0f3460]">
                {t.name}
              </h3>
              {t.banned && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-rose-700 ring-1 ring-inset ring-rose-200">
                  Banned
                </span>
              )}
              {isFirst && (
                <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-800 ring-1 ring-inset ring-amber-200">
                  <LuTrophy className="h-2.5 w-2.5" aria-hidden="true" />
                  #1
                </span>
              )}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1 truncate">
                <LuMapPin className="h-3 w-3 shrink-0 text-[#d4af57]" aria-hidden="true" />
                {t.village || "Village not set"}
              </span>
              {t.rank && !isFirst && (
                <span className="font-bold text-slate-600 tabular-nums">Rank #{t.rank}</span>
              )}
              {short && (
                <span className="font-semibold text-amber-700 tabular-nums">
                  · {t.players === 0 ? "No players" : `${SQUAD - t.players} short`}
                </span>
              )}
            </div>
          </div>
        </button>

        {/* Clean borderless inline figures */}
        <div className="flex shrink-0 items-center gap-5 border-t border-slate-100 pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
          <Figure label="Players" value={t.players} />
          <Figure label="Points" value={t.points} />
          <Figure label="W / P" value={`${t.won}/${t.played}`} />
        </div>
      </div>

      {/* Leadership Contacts: Admin · C · VC side by side */}
      <div className="grid grid-cols-1 gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3 sm:grid-cols-3 sm:gap-4 sm:px-5">
        <ContactSlot
          label="Admin"
          labelCls="text-[#0b1f3a]"
          name={t.admin?.name}
          phone={t.admin?.phone || t.contactPhone}
        />
        <ContactSlot
          label="Captain (C)"
          labelCls="text-[#9e771b]"
          name={t.captain?.name}
          phone={t.captain?.phone}
        />
        <ContactSlot
          label="Vice-Capt (VC)"
          labelCls="text-slate-500"
          name={t.viceCaptain?.name}
          phone={t.viceCaptain?.phone}
        />
      </div>

      {/* Minimal footer: Badge crests left · Clean actions right */}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-1.5">
          {hasAnyBadgeState ? (
            <button
              type="button"
              onClick={onManageBadges}
              title="View or take down team badges"
              className="group inline-flex items-center gap-1.5 rounded-lg py-0.5 pr-2 transition hover:bg-slate-100"
            >
              <span className="flex items-center -space-x-1">
                {activeBadges.slice(0, 4).map((b) => (
                  <TeamAchievementCrest key={b.key} badgeKey={b.key} unlocked bestPosition={b.bestPosition || 1} size={24} />
                ))}
              </span>
              <span className="text-[11px] font-bold text-[#0b1f3a] group-hover:underline">
                {activeBadges.length} badge{activeBadges.length === 1 ? "" : "s"}
              </span>
            </button>
          ) : (
            <span className="text-[11px] font-medium text-slate-400">No badges yet</span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={onBan}
            className={cx(
              "inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-bold transition",
              t.banned
                ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                : "text-rose-600 hover:bg-rose-50"
            )}
          >
            {t.banned ? <LuShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> : <LuBan className="h-3.5 w-3.5" aria-hidden="true" />}
            {t.banned ? "Unban" : "Ban"}
          </button>
          <button
            type="button"
            onClick={onOpen}
            className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#0b1f3a] px-3.5 text-xs font-bold text-white transition hover:bg-[#13325b]"
          >
            View team
            <LuChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}

const AssociationTeams = ({ goTo, focusTeamId, onFocusChange }) => {
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const [filter, setFilter] = useState("all");
  const [openId, setOpenId] = useState(focusTeamId || null);
  const [banTarget, setBanTarget] = useState(null);
  const [badgeSubject, setBadgeSubject] = useState(null);

  const { data, error, loading, reload } = useLoad(() => associationApi.teams(search), [search]);

  const open = (id) => {
    setOpenId(id);
    if (onFocusChange) onFocusChange(id);
  };

  const counts = useMemo(() => {
    const items = data ? data.items : [];
    return {
      all: items.length,
      active: items.filter((t) => !t.banned).length,
      banned: items.filter((t) => t.banned).length,
      short: items.filter((t) => t.players < SQUAD).length,
      badged: items.filter((t) => (t.badges || []).length > 0).length,
    };
  }, [data]);

  if (openId) return <TeamDetail id={openId} goTo={goTo} onBack={() => { open(null); reload(); }} />;

  const shown = (data ? data.items : []).filter((t) => {
    if (filter === "banned") return t.banned;
    if (filter === "active") return !t.banned;
    if (filter === "short") return t.players < SQUAD;
    if (filter === "badged") return (t.badges || []).length > 0;
    return true;
  });

  // Keep modal data fresh after revoking/restoring a badge
  const freshBadgeSubject = badgeSubject
    ? (() => {
        const match = (data?.items || []).find((x) => x.id === badgeSubject.subjectId);
        return match
          ? { ...badgeSubject, badges: match.badges || [], revokedBadges: match.revokedBadges || [] }
          : badgeSubject;
      })()
    : null;

  return (
    <div className="space-y-5">
      {/* Royal Navy & Gold Header */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d2546] via-[#091b33] to-[#050f1e] text-white shadow-md">
        <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <p className="text-[10.5px] font-extrabold uppercase tracking-[0.2em] text-[#d4af57]">
              Members directory
            </p>
            <h2 className="mt-1 font-display text-2xl font-extrabold uppercase leading-none tracking-wide sm:text-3xl">
              Registered Teams
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Contacts for team admin, captain (C) and vice-captain (VC), squad health, bans, and badge moderation.
            </p>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:shrink-0">
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center ring-1 ring-inset ring-white/10">
              <p className="font-display text-2xl font-extrabold leading-none text-white tabular-nums">{counts.all}</p>
              <p className="mt-1 text-[9.5px] font-bold uppercase tracking-wider text-slate-300">Teams</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center ring-1 ring-inset ring-white/10">
              <p className="font-display text-2xl font-extrabold leading-none text-emerald-300 tabular-nums">{counts.active}</p>
              <p className="mt-1 text-[9.5px] font-bold uppercase tracking-wider text-slate-300">Active</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center ring-1 ring-inset ring-white/10">
              <p className="font-display text-2xl font-extrabold leading-none text-rose-300 tabular-nums">{counts.banned}</p>
              <p className="mt-1 text-[9.5px] font-bold uppercase tracking-wider text-slate-300">Banned</p>
            </div>
            <div className="rounded-xl bg-white/10 px-3 py-2 text-center ring-1 ring-inset ring-white/10">
              <p className="font-display text-2xl font-extrabold leading-none text-[#f0d17a] tabular-nums">{counts.short}</p>
              <p className="mt-1 text-[9.5px] font-bold uppercase tracking-wider text-slate-300">Short</p>
            </div>
          </div>
        </div>
        <div className="h-[2px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/50 to-transparent" aria-hidden="true" />
      </section>

      {data && data.pendingRequests > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-sm text-amber-900">
          <span className="flex items-center gap-2 font-semibold">
            <LuInbox className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            {data.pendingRequests} new team request{data.pendingRequests === 1 ? " is" : "s are"} waiting for approval.
          </span>
          <button
            type="button"
            onClick={() => goTo("teamRequests")}
            className="rounded-lg bg-[#0b1f3a] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#13325b]"
          >
            Review requests
          </button>
        </div>
      )}

      {/* Filter pills + search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                className={cx(
                  "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition",
                  active ? "bg-[#0b1f3a] text-white shadow-sm" : "bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
                )}
              >
                {f.label}
                <span
                  className={cx(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums",
                    active ? "bg-white/20 text-[#f0d17a]" : "bg-slate-100 text-slate-500"
                  )}
                >
                  {counts[f.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:max-w-sm">
          <LuSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            className={cx(field, "!pl-10")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search a team, village or admin"
            aria-label="Search teams"
          />
        </div>
      </div>

      {loading && !data && <Spinner />}
      {error && <Alert tone="error">{error}</Alert>}

      {data && (
        shown.length ? (
          <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
            {shown.map((t) => (
              <TeamCard
                key={t.id}
                t={t}
                onOpen={() => open(t.id)}
                onBan={() =>
                  setBanTarget({
                    subjectType: "team",
                    subjectId: t.id,
                    name: t.name,
                    banned: t.banned,
                    banId: t.banId,
                    banReason: t.banReason,
                  })
                }
                onManageBadges={() =>
                  setBadgeSubject({
                    subjectType: "team",
                    subjectId: t.id,
                    name: t.name,
                    badges: t.badges || [],
                    revokedBadges: t.revokedBadges || [],
                  })
                }
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-14 text-center">
            <LuUsersRound className="h-10 w-10 text-slate-300" aria-hidden="true" />
            <p className="mt-3 text-sm font-bold text-[#0b1f3a]">No team matches</p>
            <p className="mt-1 text-xs text-slate-500">Try another search or filter.</p>
            {(filter !== "all" || q) && (
              <Button variant="secondary" className="mt-4" onClick={() => { setFilter("all"); setQ(""); }}>
                Clear filters
              </Button>
            )}
          </div>
        )
      )}

      {banTarget && (
        <QuickBanModal target={banTarget} onClose={() => setBanTarget(null)} onDone={reload} />
      )}
      {freshBadgeSubject && (
        <BadgeModerationModal subject={freshBadgeSubject} onClose={() => setBadgeSubject(null)} onChanged={reload} />
      )}
    </div>
  );
};

export default AssociationTeams;
