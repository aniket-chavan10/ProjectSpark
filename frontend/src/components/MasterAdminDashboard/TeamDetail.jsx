import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  LuArrowLeft,
  LuAward,
  LuBan,
  LuCalendarDays,
  LuClipboardList,
  LuCrown,
  LuExternalLink,
  LuMail,
  LuMapPin,
  LuMedal,
  LuMessageCircle,
  LuPhone,
  LuRotateCcw,
  LuSearch,
  LuShieldCheck,
  LuShirt,
  LuTrash2,
  LuTrophy,
  LuUserCog,
} from "react-icons/lu";
import { associationApi, shortDate } from "../../api/sparkApi";
import { Alert, Badge, Button, Card, EmptyState, PlayerAvatar, Spinner, Tabs, TeamLogo, cx } from "../ui/kit";
import { field } from "../ui/classes";
import { ResultCard, useLoad } from "../Public/ui";
import { PlayerAchievementCrest, TeamAchievementCrest } from "../AdminDashboard/AchievementBadge";
import { BadgeModerationModal, QuickBanModal, formatPhoneHref } from "./ModerationModals";

const SQUAD = 11;
const STATUS = {
  pending: ["Being set up", "slate"],
  open: ["Taking entries", "blue"],
  setup_done: ["Ready", "blue"],
  allocated: ["Scheduled", "blue"],
  live: ["Under way", "red"],
  completed: ["Finished", "green"],
  cancelled: ["Cancelled", "slate"],
  rejected: ["Rejected", "slate"],
};
const PLACE = { 1: ["Champion", "amber", LuCrown], 2: ["Runner-up", "slate", LuMedal], 3: ["Third", "spark", LuMedal] };
const BAN_TONE = { active: "red", upcoming: "amber", expired: "slate", revoked: "green" };

const Mini = ({ label, value }) => (
  <div className="rounded-xl bg-slate-50 px-2.5 py-2 text-center ring-1 ring-inset ring-slate-100">
    <p className="font-display text-xl font-extrabold leading-none text-[#0b1f3a] tabular-nums">{value}</p>
    <p className="mt-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
  </div>
);

function ContactCard({ role, tagCls, person, fallbackPhone, icon: Icon }) {
  const name = person?.name || null;
  const phone = person?.phone || fallbackPhone || null;
  const email = person?.email || null;
  const wa = formatPhoneHref(phone);

  return (
    <div className="flex min-w-0 flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-3">
        {person?.photo ? (
          <PlayerAvatar name={name || ""} photo={person.photo} id={person.id} size={44} />
        ) : (
          <span className={cx("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", tagCls)}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <span className={cx("inline-flex rounded px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider", tagCls)}>
            {role}
          </span>
          <p className={cx("mt-1 truncate text-sm font-bold", name ? "text-[#0b1f3a]" : "italic text-slate-400")}>
            {name || "Not assigned"}
          </p>
        </div>
      </div>

      <div className="space-y-1.5 border-t border-slate-100 pt-2.5 text-xs">
        {phone ? (
          <div className="flex items-center justify-between gap-2">
            <a href={`tel:${phone}`} className="inline-flex min-w-0 items-center gap-1.5 truncate font-semibold text-slate-700 hover:text-[#0b1f3a]">
              <LuPhone className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate tabular-nums">{phone}</span>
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
        ) : (
          <p className="text-slate-400">No phone number saved</p>
        )}
        {email && (
          <a href={`mailto:${email}`} className="flex items-center gap-1.5 truncate text-slate-500 hover:text-[#0b1f3a]">
            <LuMail className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <span className="truncate">{email}</span>
          </a>
        )}
      </div>
    </div>
  );
}

function PlayerCard({ p, onBan, onManageBadges }) {
  const wa = formatPhoneHref(p.mobile);
  const badges = p.badges || [];
  const hasBadgeState = badges.length > 0 || (p.revokedBadges || []).length > 0;

  return (
    <li
      className={cx(
        "flex min-w-0 flex-col rounded-2xl border bg-white p-4 shadow-sm",
        p.banned ? "border-rose-200 bg-rose-50/30" : "border-slate-200"
      )}
    >
      <div className="flex items-center gap-3">
        <PlayerAvatar name={p.name || ""} photo={p.photo} id={p.id} size={48} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link to={`/players/${p.id}`} className="truncate text-sm font-bold text-[#0b1f3a] hover:underline">
              {p.name || "Unnamed player"}
            </Link>
            {p.isCaptain && (
              <span className="rounded bg-[#d4af57] px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-[#071529]">C</span>
            )}
            {p.isViceCaptain && !p.isCaptain && (
              <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-slate-700">VC</span>
            )}
          </div>
          {p.mobile && (
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
              <a href={`tel:${p.mobile}`} className="inline-flex items-center gap-1 hover:text-[#0b1f3a] tabular-nums">
                <LuPhone className="h-3 w-3 shrink-0" aria-hidden="true" />
                {p.mobile}
              </a>
              {wa && (
                <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" className="text-emerald-600 hover:text-emerald-700" title="WhatsApp">
                  <LuMessageCircle className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </div>
        {p.banned && (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-extrabold uppercase text-rose-700 ring-1 ring-inset ring-rose-200">
            <LuBan className="h-2.5 w-2.5" aria-hidden="true" />
            Ban
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-4 gap-2">
        <Mini label="Mat" value={p.matches} />
        <Mini label="Runs" value={p.runs} />
        <Mini label="Wkts" value={p.wickets} />
        <Mini label="Rate" value={p.rating ?? "—"} />
      </div>

      {/* Player badges strip */}
      {badges.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1">
          {badges.slice(0, 4).map((b) => (
            <span
              key={b.key}
              title={b.count > 1 ? `${b.label} (×${b.count})` : b.label}
              className="inline-flex items-center gap-1 rounded-full bg-slate-50 py-0.5 pl-0.5 pr-2 text-[10px] font-bold text-slate-700 ring-1 ring-inset ring-slate-200"
            >
              <PlayerAchievementCrest category={b.key} source={b.source || "milestone"} size={16} />
              <span className="max-w-[76px] truncate">{b.label}</span>
            </span>
          ))}
          {badges.length > 4 && (
            <span className="text-[10px] font-bold text-slate-400">+{badges.length - 4}</span>
          )}
        </div>
      )}

      {p.banned && p.bannedUntil && (
        <p className="mt-2 text-[11px] font-semibold text-rose-700">Banned until {shortDate(p.bannedUntil)}</p>
      )}

      <div className="mt-auto flex items-center gap-1.5 pt-3">
        {hasBadgeState && (
          <button
            type="button"
            onClick={onManageBadges}
            className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2 text-xs font-bold text-[#0b1f3a] transition hover:bg-slate-50"
          >
            <LuAward className="h-3.5 w-3.5 text-[#d4af57]" aria-hidden="true" />
            Badges ({badges.length})
          </button>
        )}
        <button
          type="button"
          onClick={onBan}
          className={cx(
            "inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-lg border px-2 text-xs font-bold transition",
            p.banned
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
              : "border-rose-200 bg-white text-rose-700 hover:bg-rose-50"
          )}
        >
          {p.banned ? <LuShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> : <LuBan className="h-3.5 w-3.5" aria-hidden="true" />}
          {p.banned ? "Unban" : "Ban"}
        </button>
      </div>
    </li>
  );
}

export default function TeamDetail({ id, onBack, goTo }) {
  const { data: t, error, loading, reload } = useLoad(() => associationApi.team(id), [id]);
  const [tab, setTab] = useState("players");
  const [q, setQ] = useState("");
  const [banTarget, setBanTarget] = useState(null);
  const [badgeSubject, setBadgeSubject] = useState(null);
  const [badgeBusyKey, setBadgeBusyKey] = useState(null);

  const roster = useMemo(
    () =>
      t
        ? t.roster.filter(
            (p) => !q.trim() || `${p.name} ${p.mobile} ${p.email}`.toLowerCase().includes(q.trim().toLowerCase())
          )
        : [],
    [t, q]
  );

  const back = (
    <Button variant="secondary" size="sm" icon={LuArrowLeft} onClick={onBack}>
      All teams
    </Button>
  );

  if (loading) return <div className="space-y-4">{back}<Spinner /></div>;
  if (error) return <div className="space-y-4">{back}<Alert tone="error">{error}</Alert></div>;

  const bannedPlayers = t.roster.filter((p) => p.banned).length;
  const activeBadges = t.badges || [];
  const revokedBadges = t.revokedBadges || [];

  const handleTeamBadgeRevoke = async (b) => {
    setBadgeBusyKey(b.key);
    try {
      await associationApi.revokeBadge({
        subjectType: "team",
        subjectId: t.id,
        badgeKey: b.key,
        reason: "Taken down by association admin",
      });
      reload();
    } finally {
      setBadgeBusyKey(null);
    }
  };

  const handleTeamBadgeRestore = async (r) => {
    setBadgeBusyKey(r.key);
    try {
      await associationApi.restoreBadge({
        subjectType: "team",
        subjectId: t.id,
        badgeKey: r.key,
      });
      reload();
    } finally {
      setBadgeBusyKey(null);
    }
  };

  // Sync player badge modal state after reload
  const freshBadgeSubject = badgeSubject
    ? (() => {
        if (badgeSubject.subjectType === "team") {
          return { ...badgeSubject, badges: t.badges || [], revokedBadges: t.revokedBadges || [] };
        }
        const match = t.roster.find((p) => p.id === badgeSubject.subjectId);
        return match ? { ...badgeSubject, badges: match.badges || [], revokedBadges: match.revokedBadges || [] } : badgeSubject;
      })()
    : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {back}
        <Link
          to={`/teams/${t.id}`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-[#0b1f3a] transition hover:bg-slate-50"
        >
          Public page
          <LuExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>

      {/* Royal Navy & Gold Hero */}
      <section className="overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d2546] via-[#091b33] to-[#050f1e] text-white shadow-md">
        <div className="flex flex-col gap-5 p-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <div className={cx("shrink-0 rounded-full", t.standing.rank === 1 && "ring-2 ring-[#d4af57]")}>
              <TeamLogo team={{ id: t.id, name: t.name, logo: t.logo }} size={72} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-3xl font-extrabold uppercase leading-none tracking-wide text-white sm:text-4xl">
                  {t.name}
                </h2>
                {t.banned ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase text-rose-200 ring-1 ring-inset ring-rose-400/40">
                    <LuBan className="h-3 w-3" aria-hidden="true" />
                    Banned
                  </span>
                ) : (
                  <span className="inline-flex items-center rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase text-emerald-200 ring-1 ring-inset ring-emerald-400/30">
                    Active
                  </span>
                )}
                {t.roster.length < SQUAD && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase text-amber-200 ring-1 ring-inset ring-amber-400/30">
                    Short squad
                  </span>
                )}
              </div>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1">
                  <LuMapPin className="h-3.5 w-3.5 text-[#d4af57]" aria-hidden="true" />
                  {t.village || "Village not set"}
                </span>
                <span>· Joined {shortDate(t.since)}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 xl:shrink-0">
            <button
              type="button"
              onClick={() =>
                setBanTarget({
                  subjectType: "team",
                  subjectId: t.id,
                  name: t.name,
                  banned: t.banned,
                  banId: t.activeBanId,
                  banReason: (t.bans.find((b) => b.status === "active") || {}).reason,
                })
              }
              className={cx(
                "inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-extrabold transition",
                t.banned
                  ? "bg-emerald-500 text-white hover:bg-emerald-600"
                  : "bg-rose-600 text-white hover:bg-rose-700"
              )}
            >
              {t.banned ? <LuShieldCheck className="h-4 w-4" aria-hidden="true" /> : <LuBan className="h-4 w-4" aria-hidden="true" />}
              {t.banned ? "Lift team ban" : "Ban team"}
            </button>
          </div>
        </div>

        {/* Bottom KPI strip */}
        <div className="grid grid-cols-5 divide-x divide-white/10 border-t border-white/10 bg-black/20 text-center">
          {[
            ["Rank", t.standing.rank ? `#${t.standing.rank}` : "—"],
            ["Points", t.standing.points],
            ["Won", `${t.standing.won}/${t.standing.played}`],
            ["Titles", t.standing.titles],
            ["Hosted", t.hosted],
          ].map(([label, val]) => (
            <div key={label} className="px-2 py-3">
              <p className="font-display text-xl font-extrabold leading-none text-white tabular-nums sm:text-2xl">{val}</p>
              <p className="mt-1 text-[9.5px] font-bold uppercase tracking-wider text-slate-300/80">{label}</p>
            </div>
          ))}
        </div>
        <div className="h-[2px] bg-gradient-to-r from-[#d4af57] via-[#d4af57]/50 to-transparent" aria-hidden="true" />
      </section>

      {t.banned && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <span>
            <strong>This team is banned.</strong> {(t.bans.find((b) => b.status === "active") || {}).reason}
          </span>
          <Button size="sm" variant="secondary" onClick={() => goTo("bans")}>
            Ban history
          </Button>
        </div>
      )}

      {/* Key Contacts: Team Admin, Captain (C) & Vice-Captain (VC) */}
      <section aria-label="Team leadership contacts" className="space-y-2.5">
        <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#0b1f3a]">
          Team contacts (Admin · C · VC)
        </p>
        <div className="grid min-w-0 grid-cols-1 gap-3.5 md:grid-cols-3">
          <ContactCard
            role="Team Admin"
            tagCls="bg-[#0b1f3a] text-[#f0d17a]"
            person={t.admin}
            fallbackPhone={t.contactPhone}
            icon={LuUserCog}
          />
          <ContactCard
            role="Captain (C)"
            tagCls="bg-[#d4af57] text-[#071529]"
            person={t.captain}
            icon={LuCrown}
          />
          <ContactCard
            role="Vice-Captain (VC)"
            tagCls="bg-slate-200 text-slate-800"
            person={t.viceCaptain}
            icon={LuMedal}
          />
        </div>
      </section>

      {/* Tabs */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "players", label: "Players", icon: LuShirt, count: t.roster.length },
            { id: "badges", label: "Badges", icon: LuAward, count: activeBadges.length },
            { id: "tournaments", label: "Tournaments", icon: LuCalendarDays, count: t.tournaments.length },
            { id: "results", label: "Results", icon: LuTrophy, count: t.recentResults.length },
            { id: "bans", label: "Bans", icon: LuBan, count: t.bans.length },
          ]}
        />
        {tab === "players" && t.roster.length > 0 && (
          <div className="relative w-full lg:max-w-xs">
            <LuSearch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <input className={cx(field, "!pl-10")} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a player" aria-label="Find a player" />
          </div>
        )}
      </div>

      {/* Players tab */}
      {tab === "players" &&
        (t.roster.length ? (
          <>
            <p className="text-xs font-semibold text-slate-500">
              {t.roster.length} player{t.roster.length === 1 ? "" : "s"}
              {bannedPlayers ? ` · ${bannedPlayers} banned` : ""}
              {t.roster.length < SQUAD ? ` · needs ${SQUAD - t.roster.length} more for a full squad` : ""}
            </p>
            {roster.length ? (
              <ul className="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                {roster.map((p) => (
                  <PlayerCard
                    key={p.id}
                    p={p}
                    onBan={() =>
                      setBanTarget({
                        subjectType: "player",
                        subjectId: p.id,
                        name: p.name,
                        banned: p.banned,
                        banId: p.banId,
                        banReason: p.banReason,
                      })
                    }
                    onManageBadges={() =>
                      setBadgeSubject({
                        subjectType: "player",
                        subjectId: p.id,
                        name: p.name,
                        badges: p.badges || [],
                        revokedBadges: p.revokedBadges || [],
                      })
                    }
                  />
                ))}
              </ul>
            ) : (
              <EmptyState icon={LuSearch} title="No player matches">Try another name.</EmptyState>
            )}
          </>
        ) : (
          <EmptyState icon={LuShirt} title="No players yet">The team admin has not added any players.</EmptyState>
        ))}

      {/* Team Badges Moderation Tab */}
      {tab === "badges" && (
        <div className="space-y-4">
          {activeBadges.length ? (
            <div className="grid min-w-0 grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {activeBadges.map((b) => (
                <div key={b.key} className="flex items-center gap-3.5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                  <TeamAchievementCrest badgeKey={b.key} unlocked bestPosition={b.bestPosition || 1} size={52} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#0b1f3a]">
                      {b.label}
                      {b.count > 1 && <span className="ml-1.5 text-xs text-slate-400 tabular-nums">×{b.count}</span>}
                    </p>
                    {b.detail && <p className="truncate text-xs text-slate-500">{b.detail}</p>}
                  </div>
                  <button
                    type="button"
                    disabled={badgeBusyKey === b.key}
                    onClick={() => handleTeamBadgeRevoke(b)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                  >
                    <LuTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Take down
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={LuAward} title="No active team badges">Badges earned by this team will appear here.</EmptyState>
          )}

          {revokedBadges.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-4">
              <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-rose-800">
                Taken down badges ({revokedBadges.length})
              </p>
              <ul className="divide-y divide-rose-100">
                {revokedBadges.map((r) => (
                  <li key={r.key} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-rose-900">{r.key.replace(/_/g, " ")}</p>
                      <p className="text-xs text-rose-700/80">
                        {r.reason || "Removed by admin"}
                        {r.revokedAt ? ` · ${shortDate(r.revokedAt)}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={badgeBusyKey === r.key}
                      onClick={() => handleTeamBadgeRestore(r)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-50"
                    >
                      <LuRotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      Restore
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* Tournaments tab */}
      {tab === "tournaments" &&
        (t.tournaments.length ? (
          <Card padded={false}>
            <ul className="divide-y divide-slate-100">
              {t.tournaments.map((x) => {
                const [name, tone] = STATUS[x.status] || [x.status, "slate"];
                const place = PLACE[x.position];
                return (
                  <li key={x.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-[#0b1f3a]">{x.name || "Tournament"}</p>
                      <p className="text-xs text-slate-500">
                        {shortDate(x.startDate)}
                        {x.group ? ` · Group ${x.group}` : ""}
                      </p>
                    </div>
                    {place && <Badge tone={place[1]} icon={place[2]}>{place[0]}</Badge>}
                    {x.entry === "cancelled" && <Badge tone="slate">Withdrew</Badge>}
                    <Badge tone={tone}>{name}</Badge>
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : (
          <EmptyState icon={LuCalendarDays} title="No tournaments yet">This team has not entered a tournament.</EmptyState>
        ))}

      {/* Results tab */}
      {tab === "results" &&
        (t.recentResults.length ? (
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {t.recentResults.map((m) => (
              <ResultCard key={m.matchId} m={m} />
            ))}
          </div>
        ) : (
          <EmptyState icon={LuTrophy} title="No finished matches">Results appear after a match is completed.</EmptyState>
        ))}

      {/* Bans tab */}
      {tab === "bans" &&
        (t.bans.length ? (
          <Card padded={false}>
            <ul className="divide-y divide-slate-100">
              {t.bans.map((b) => (
                <li key={b.id} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={BAN_TONE[b.status]}>{b.status}</Badge>
                    <span className="text-sm font-semibold text-slate-900">{b.reason}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {shortDate(b.startsOn)} to {b.endsOn ? shortDate(b.endsOn) : "until lifted"}
                    {b.revokedAt ? ` · lifted ${shortDate(b.revokedAt)}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </Card>
        ) : (
          <EmptyState icon={LuClipboardList} title="Never banned">This team has a clean record.</EmptyState>
        ))}

      {banTarget && <QuickBanModal target={banTarget} onClose={() => setBanTarget(null)} onDone={reload} />}
      {freshBadgeSubject && (
        <BadgeModerationModal subject={freshBadgeSubject} onClose={() => setBadgeSubject(null)} onChanged={reload} />
      )}
    </div>
  );
}
