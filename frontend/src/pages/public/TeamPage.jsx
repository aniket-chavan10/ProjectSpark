import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, useParams } from "react-router-dom";
import { LuArrowLeft, LuArrowRight, LuArrowUp, LuCalendar, LuExternalLink, LuGlobe, LuInstagram, LuMapPin, LuMaximize2, LuPhone, LuShield, LuTrophy, LuUsers, LuX, LuYoutube } from "react-icons/lu";
import { fileUrl, publicApi } from "../../api/sparkApi";
import { LiveMatchCard, useLiveMatches } from "../../components/Public/LiveMatchCard";
import { Empty, ErrorBox, FixtureCard, Loading, PlayerPhoto, PublicLayout, ResultCard, Section, TeamLogo, TeamName, useLoad } from "../../components/Public/ui";
import TitlesWonCard from "../../components/Public/TitlesWonCard";
import MonthlyStarBadge, { TeamStarBadge } from "../../components/Public/MonthlyStarBadge";
import { useTeamBadges } from "../../components/Public/AchievementBadges";
import ShareProfileButton from "../../components/Public/ShareProfileButton";
import {
  BAT_POS_LABEL,
  BAT_STYLE_LABEL,
  ROLE_ACCENT_BAR,
  ROLE_BADGE,
  ROLE_FILTERS,
  formatBowlingStyle,
  formatRole,
  roleKeyOf,
} from "../../utils/playerProfile";

const LEADER_META = {
  gold: {
    bar: "bg-[#c89b3c]",
    pill: "bg-[#c89b3c]/15 text-[#7a5811] ring-1 ring-inset ring-[#c89b3c]/40",
    role: "text-[#8c6718]",
  },
  blue: {
    bar: "bg-[#0b1f3a]",
    pill: "bg-[#0b1f3a]/10 text-[#0b1f3a] ring-1 ring-inset ring-[#0b1f3a]/25",
    role: "text-[#0b1f3a]",
  },
  navy: {
    bar: "bg-slate-500",
    pill: "bg-slate-100 text-slate-700 ring-1 ring-inset ring-slate-200",
    role: "text-slate-500",
  },
};

const leaderInitials = (name = "") =>
  String(name)
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

function LeadershipCard({ role, badge, name, photo, to, accent = "navy" }) {
  const m = LEADER_META[accent] || LEADER_META.navy;
  const imgUrl = fileUrl(photo);

  const badgeOverlay =
    accent === "gold"
      ? "bg-[#c89b3c] text-white"
      : accent === "blue"
        ? "bg-[#0b1f3a] text-white"
        : "bg-slate-800 text-white";

  const body = (
    <div className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-md">
      {/* Crisp editorial portrait frame with top-right role badge */}
      <div className="relative aspect-[4/4.2] w-full overflow-hidden bg-slate-100">
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={name}
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200/70">
            <span className="font-display text-3xl font-extrabold tracking-wider text-slate-400 sm:text-4xl">
              {leaderInitials(name) || "?"}
            </span>
          </div>
        )}
        <span
          className={`absolute right-1.5 top-1.5 rounded-md px-1.5 py-[2px] text-[8.5px] font-extrabold uppercase tracking-wider shadow-sm sm:right-2 sm:top-2 sm:text-[9.5px] ${badgeOverlay}`}
        >
          {badge}
        </span>
      </div>

      {/* Subtle role accent hairline */}
      <span className={`block h-[2.5px] w-full ${m.bar}`} aria-hidden="true" />

      {/* Minimal single-line white nameplate */}
      <div className="px-2 py-2 text-left sm:px-3 sm:py-2.5">
        <p className="truncate text-[11px] font-bold leading-tight text-slate-900 group-hover:text-[#0b1f3a] sm:text-[13.5px]" title={name}>
          {name}
        </p>
        <p className={`mt-0.5 truncate text-[9.5px] font-semibold sm:text-[11px] ${m.role}`}>
          {role}
        </p>
      </div>
    </div>
  );

  return to ? (
    <Link to={to} className="block h-full focus:outline-none">
      {body}
    </Link>
  ) : (
    body
  );
}

function PlayerCard({ p }) {
  const rKey = roleKeyOf(p);
  const roleText = formatRole(p.playingRole, p.stats?.derivedRole);
  const bowlText = formatBowlingStyle(p.bowlingArm, p.bowlingStyle);
  const batText = BAT_STYLE_LABEL[p.battingStyle] || null;
  const showWkPill = p.isWicketKeeper && p.playingRole !== "wicket_keeper";

  const stats = p.stats || {};
  const hasPlayed = (stats.matches || 0) > 0;
  const styleLine = [batText, bowlText, p.city].filter(Boolean).join(" · ");

  const fourthLabel = rKey === "bowler" ? "Econ" : "SR";
  const fourthValue = rKey === "bowler" ? (stats.economy ?? "—") : (stats.strikeRate ?? "—");

  return (
    <Link
      to={`/players/${p.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-[#0b1f3a]/30 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b1f3a]"
    >
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-3.5">
          <div className="relative shrink-0">
            <PlayerPhoto player={p} size={52} />
            {p.jerseyNumber != null && (
              <span className="absolute -bottom-1 -right-1 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-[#0b1f3a] px-1 text-[9.5px] font-bold tabular-nums text-white ring-2 ring-white">
                {p.jerseyNumber}
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h3 className="flex items-center gap-1.5 text-[15px] font-bold leading-tight text-[#0b1f3a] transition group-hover:text-[#1d4ed8]">
              <span className="truncate">{p.name}</span>
              <MonthlyStarBadge playerId={p.id} compact />
            </h3>

            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {p.isCaptain && (
                <span className="rounded bg-[#d4af57] px-1.5 py-0.5 text-[10px] font-extrabold text-[#071529]">
                  C
                </span>
              )}
              {p.isViceCaptain && (
                <span className="rounded bg-[#0b1f3a] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                  VC
                </span>
              )}
              {roleText && (
                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700">
                  {roleText}
                </span>
              )}
              {showWkPill && (
                <span className="rounded bg-[#0b1f3a]/5 px-1.5 py-0.5 text-[10px] font-bold text-[#0b1f3a]">
                  WK
                </span>
              )}
            </div>

            {styleLine && (
              <p className="mt-1 truncate text-[11.5px] text-slate-500">{styleLine}</p>
            )}
          </div>
        </div>

        <div className="flex-1" />

        {hasPlayed ? (
          <dl className="mt-3.5 grid grid-cols-4 divide-x divide-slate-100 border-t border-slate-100 pt-3 text-center">
            {[
              ["M", stats.matches],
              ["Runs", stats.runs],
              ["Wkts", stats.wickets],
              [fourthLabel, fourthValue],
            ].map(([label, val]) => (
              <div key={label} className="px-1">
                <dd className="text-sm font-bold leading-none tabular-nums text-[#0b1f3a]">{val}</dd>
                <dt className="mt-1 text-[9.5px] font-semibold uppercase tracking-wider text-slate-400">{label}</dt>
              </div>
            ))}
          </dl>
        ) : (
          <div className="mt-3.5 border-t border-slate-100 pt-2.5 text-center text-[11px] font-medium text-slate-400">
            No completed matches yet
          </div>
        )}
      </div>

      {/* Minimal footer link */}
      <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-4 py-2 text-[11px] font-semibold text-slate-600 transition group-hover:bg-[#0b1f3a] group-hover:text-white">
        <span>View profile</span>
        <LuArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </div>
    </Link>
  );
}

/** One team: standing, live/upcoming/recent matches, honours, and detailed squad cards. */
export default function TeamPage() {
  const { id } = useParams();
  const { data: t, error, loading, reload } = useLoad(() => publicApi.team(id), [id]);
  const results = useLoad(() => publicApi.matches({ teamId: id, pageSize: 6 }), [id]);
  const [roleFilter, setRoleFilter] = useState("all");
  const [coverOpen, setCoverOpen] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const heroRef = useRef(null);
  const teamBadges = useTeamBadges(Number(id));
  const isTeamOfMonth = teamBadges.some((b) => b.key === "best_team_month");

  useEffect(() => {
    const el = heroRef.current;
    if (!el || !t) {
      setShowStickyBar(false);
      return undefined;
    }
    const obs = new IntersectionObserver(
      ([entry]) => setShowStickyBar(!entry.isIntersecting),
      { threshold: 0, rootMargin: "-64px 0px 0px 0px" }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [t]);

  useEffect(() => {
    if (!coverOpen) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => {
      if (e.key === "Escape") setCoverOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [coverOpen]);

  const refreshAll = () => {
    reload();
    results.reload();
  };
  const liveMatches = useLiveMatches(t && t.live, refreshAll);

  const players = (t && t.players) || [];
  const roleCounts = useMemo(() => {
    const counts = { all: players.length, batsman: 0, bowler: 0, all_rounder: 0, wicket_keeper: 0 };
    players.forEach((p) => {
      const k = roleKeyOf(p);
      if (k && counts[k] !== undefined) counts[k] += 1;
      if (p.isWicketKeeper && k !== "wicket_keeper") counts.wicket_keeper += 1;
    });
    return counts;
  }, [players]);

  const captain = players.find((p) => p.isCaptain) || null;
  const viceCaptain = players.find((p) => p.isViceCaptain && (!captain || p.id !== captain.id)) || null;
  const teamAdmin = t && t.admin ? t.admin : null;
  const leadershipIds = new Set([captain?.id, viceCaptain?.id].filter(Boolean));
  const hasLeadership = Boolean(captain || viceCaptain || teamAdmin);

  const filteredPlayers = useMemo(() => {
    if (roleFilter === "all") {
      return hasLeadership ? players.filter((p) => !leadershipIds.has(p.id)) : players;
    }
    return players.filter((p) => {
      const k = roleKeyOf(p);
      if (roleFilter === "wicket_keeper") return k === "wicket_keeper" || p.isWicketKeeper;
      return k === roleFilter;
    });
  }, [players, roleFilter, hasLeadership]); // eslint-disable-line react-hooks/exhaustive-deps

  const hero = t ? (
    /* Clean profile page header: light top breadcrumb separates navbar from cover photo */
    <div className="bg-[#f4f6f9]">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2 sm:px-6 lg:px-10">
        <Link
          to="/teams"
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 transition hover:text-[#0b1f3a]"
        >
          <LuArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          All teams
        </Link>
        <ShareProfileButton
          title={t.name}
          text={`${t.name}${t.village ? ` · ${t.village}` : ""} — View squad, stats & titles on Spark Cricket Association`}
        />
      </div>

      {/* Modern sporty club banner: simple for regular teams, exclusive gold seam + ring for Team of the Month */}
      <section
        ref={heroRef}
        className={`relative w-full text-white ${
          isTeamOfMonth
            ? "bg-[radial-gradient(ellipse_at_top_left,#182b4d_0%,#0b1f3a_55%,#061326_100%)]"
            : "bg-[#0b1f3a]"
        }`}
      >
        {/* Exact 2:1 cover photo (size untouched — subtle sporty broadcast framing added over it) */}
        {t.coverImage ? (
          <div className="relative w-full overflow-hidden bg-[#061326]">
            {/* Subtle blurred ambient wings on ultra-wide desktops (> 1160px) */}
            <img
              src={fileUrl(t.coverImage)}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 hidden h-full w-full scale-110 object-cover object-center opacity-25 blur-3xl brightness-75 xl:block"
            />

            <button
              type="button"
              onClick={() => setCoverOpen(true)}
              aria-label={`View ${t.name} cover photo full screen`}
              className="group relative mx-auto block aspect-[2/1] w-full max-w-[1160px] cursor-zoom-in overflow-hidden bg-[#061326] shadow-[0_0_50px_rgba(0,0,0,0.45)] focus:outline-none"
            >
              <img
                src={fileUrl(t.coverImage)}
                alt={`${t.name} cover`}
                className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.01]"
              />
              {/* Soft edge vignette keeps players bright in the center */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 shadow-[inset_0_0_56px_rgba(6,19,38,0.42)]"
              />
              {/* Gentle top & bottom blends into the page and navy club deck */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-[#061326]/35 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#061326]/60 via-[#061326]/18 to-transparent sm:h-20"
              />
              {/* Subtle expand cue */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-2.5 right-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/45 text-white/90 backdrop-blur-sm transition group-hover:bg-black/65 group-hover:text-white sm:bottom-3.5 sm:right-3.5 sm:h-8 sm:w-8 sm:opacity-75 sm:group-hover:opacity-100"
              >
                <LuMaximize2 className="h-3.5 w-3.5" />
              </span>
            </button>
          </div>
        ) : (
          <div className="h-16 w-full bg-gradient-to-br from-[#061326] via-[#0e284c] to-[#153560] sm:h-28" aria-hidden="true" />
        )}

        {/* Seam: static tapered gold-to-navy strip ONLY for Team of the Month */}
        {isTeamOfMonth ? (
          <div
            className="h-[2px] w-full bg-gradient-to-r from-[#d4af57] via-[#f0cf78]/60 to-[#1a3357]/40"
            aria-hidden="true"
          />
        ) : (
          <div className="h-px w-full bg-white/10" aria-hidden="true" />
        )}

        {/* Club Identity Deck (no overflow-hidden so overlapping crest is never clipped!) */}
        <div className="relative">
          <div className="relative mx-auto max-w-[1600px] px-4 pb-4 pt-3 sm:px-6 sm:pb-6 sm:pt-5 lg:px-10 lg:py-6">
            {isTeamOfMonth && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 right-0 hidden w-2/5 overflow-hidden bg-[linear-gradient(125deg,transparent_25%,rgba(212,175,87,0.06)_55%,transparent_85%)] lg:block"
              />
            )}
            <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between lg:gap-8">
              {/* Left: Overlapping crest gives authentic sports-profile feel on both phone & PC */}
              <div className="flex flex-col items-start gap-2.5 sm:flex-row sm:items-center sm:gap-5">
                <div
                  className={`relative z-10 shrink-0 rounded-full transition ${
                    isTeamOfMonth
                      ? "team-logo-shine bg-gradient-to-br from-[#f3d478] via-[#c99b2e] to-[#0b1f3a] p-[2.5px] shadow-[0_12px_28px_rgba(0,0,0,0.55)] ring-[3px] ring-[#071529]"
                      : "bg-white/20 p-[1.5px] ring-2 ring-[#071529]"
                  } ${t.coverImage ? "-mt-10 sm:-mt-16" : ""}`}
                >
                  <div className="rounded-full bg-[#071529] p-[2px]">
                    <span className="sm:hidden">
                      <TeamLogo team={t} size={62} />
                    </span>
                    <span className="hidden sm:inline-flex">
                      <TeamLogo team={t} size={86} />
                    </span>
                  </div>
                </div>

                <div className="w-full min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h1 className="break-words font-display text-[23px] font-extrabold uppercase leading-[1.06] tracking-wide text-white sm:text-4xl lg:text-[42px] lg:leading-[1]">
                      {t.name}
                    </h1>
                    <TeamStarBadge teamId={t.id} size="lg" maxVisible={4} />
                  </div>

                  {t.tagline && (
                    <p
                      className={`mt-1 text-xs font-medium italic sm:text-sm ${
                        isTeamOfMonth ? "text-[#e5c15d]/90" : "text-slate-300"
                      }`}
                    >
                      {t.tagline}
                    </p>
                  )}

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11.5px] font-medium text-slate-300 sm:mt-2 sm:gap-x-3.5 sm:text-[13px]">
                    {t.village && (
                      <span className="inline-flex items-center gap-1">
                        <LuMapPin className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${isTeamOfMonth ? "text-[#d4af57]" : "text-slate-400"}`} aria-hidden="true" />
                        {t.village}
                      </span>
                    )}
                    {t.homeGround && (
                      <span className="inline-flex items-center gap-1 text-slate-300/90">
                        <span className="text-slate-500" aria-hidden="true">·</span>
                        {t.homeGround}
                      </span>
                    )}
                    {t.foundedYear && (
                      <span className="inline-flex items-center gap-1 text-slate-300/90">
                        <span className="text-slate-500" aria-hidden="true">·</span>
                        <LuCalendar className="h-3 w-3 text-slate-400 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                        Est. {t.foundedYear}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-slate-300/90">
                      <span className="text-slate-500" aria-hidden="true">·</span>
                      <LuUsers className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${isTeamOfMonth ? "text-[#d4af57]" : "text-slate-400"}`} aria-hidden="true" />
                      {players.length} {players.length === 1 ? "player" : "players"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Right (Desktop): Broadcast scoreboard stat rail */}
              <dl className="hidden shrink-0 grid-cols-4 divide-x divide-white/10 lg:grid lg:border-l lg:border-white/10 lg:pl-7">
                {[
                  ["Rank", t.rank ? `#${t.rank}` : "—", isTeamOfMonth],
                  ["Points", t.points, false],
                  ["Titles", Math.max(t.titles ?? 0, (t.honours || []).filter((h) => Number(h.position) === 1).length), false],
                  ["Won", `${t.won}/${t.played}`, false],
                ].map(([label, val, highlight]) => (
                  <div key={label} className="px-5 text-center first:pl-0 last:pr-0">
                    <dd
                      className={`font-display text-[38px] font-black leading-none tracking-tight tabular-nums ${
                        highlight ? "text-[#f3d478]" : "text-white"
                      }`}
                    >
                      {val}
                    </dd>
                    <dt className="mt-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                      {label}
                    </dt>
                  </div>
                ))}
              </dl>
            </div>

            {/* Social / contact links row */}
            {(t.instagramUrl || t.youtubeUrl || t.facebookUrl || t.contactPhone) && (
              <div className="mt-3 flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none] sm:mt-3.5 sm:flex-wrap lg:ml-[106px] lg:mt-2.5 [&::-webkit-scrollbar]:hidden">
                {t.instagramUrl && (
                  <a
                    href={t.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold text-slate-100 transition hover:border-white/35 hover:bg-white/15"
                  >
                    <LuInstagram className={`h-3 w-3 ${isTeamOfMonth ? "text-[#d4af57]" : "text-slate-300"}`} aria-hidden="true" /> Instagram
                    <LuExternalLink className="h-2.5 w-2.5 opacity-60" aria-hidden="true" />
                  </a>
                )}
                {t.youtubeUrl && (
                  <a
                    href={t.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold text-slate-100 transition hover:border-white/35 hover:bg-white/15"
                  >
                    <LuYoutube className={`h-3 w-3 ${isTeamOfMonth ? "text-[#d4af57]" : "text-slate-300"}`} aria-hidden="true" /> YouTube
                    <LuExternalLink className="h-2.5 w-2.5 opacity-60" aria-hidden="true" />
                  </a>
                )}
                {t.facebookUrl && (
                  <a
                    href={t.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold text-slate-100 transition hover:border-white/35 hover:bg-white/15"
                  >
                    <LuGlobe className={`h-3 w-3 ${isTeamOfMonth ? "text-[#d4af57]" : "text-slate-300"}`} aria-hidden="true" /> Facebook
                    <LuExternalLink className="h-2.5 w-2.5 opacity-60" aria-hidden="true" />
                  </a>
                )}
                {t.contactPhone && (
                  <a
                    href={`tel:${t.contactPhone.replace(/[^\d+]/g, "")}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-semibold text-slate-100 transition hover:border-white/35 hover:bg-white/15"
                  >
                    <LuPhone className={`h-3 w-3 ${isTeamOfMonth ? "text-[#d4af57]" : "text-slate-300"}`} aria-hidden="true" /> {t.contactPhone}
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Phone/Tablet: sleek flush full-width athletic stat band */}
        <dl
          className={`grid grid-cols-4 divide-x border-t lg:hidden ${
            isTeamOfMonth
              ? "divide-[#d4af57]/20 border-[#d4af57]/30 bg-[#050e1c]"
              : "divide-white/10 border-white/10 bg-[#071529]"
          }`}
        >
          {[
            ["Rank", t.rank ? `#${t.rank}` : "—", isTeamOfMonth],
            ["Points", t.points, false],
            ["Titles", Math.max(t.titles ?? 0, (t.honours || []).filter((h) => Number(h.position) === 1).length), false],
            ["Won", `${t.won}/${t.played}`, false],
          ].map(([label, val, highlight]) => (
            <div key={label} className="px-2 py-3 text-center">
              <dd
                className={`font-display text-2xl font-black leading-none tracking-tight tabular-nums ${
                  highlight ? "text-[#f3d478]" : "text-white"
                }`}
              >
                {val}
              </dd>
              <dt className="mt-1 text-[9px] font-bold uppercase tracking-[0.2em] text-slate-400">
                {label}
              </dt>
            </div>
          ))}
        </dl>

        {/* Bottom tapered gold accent strip ONLY for Team of the Month winners */}
        {isTeamOfMonth && (
          <div
            className="h-[2px] w-full bg-gradient-to-r from-[#d4af57] via-[#f0cf78]/55 to-[#1a3357]/35"
            aria-hidden="true"
          />
        )}
      </section>
    </div>
  ) : null;

  return (
    <PublicLayout hero={hero} fullBleed>
      {/* Slim sticky mini header — glides in right under the navbar once the hero scrolls out of view */}
      {t && (
        <div
          aria-hidden={!showStickyBar}
          className={`fixed inset-x-0 top-14 z-30 border-b bg-[#0b1f3a]/95 text-white shadow-md backdrop-blur-md transition-all duration-200 sm:top-16 ${
            isTeamOfMonth ? "border-[#d4af57]/45" : "border-white/10"
          } ${
            showStickyBar
              ? "translate-y-0 opacity-100"
              : "pointer-events-none -translate-y-full opacity-0"
          }`}
        >
          <div className="mx-auto flex h-12 max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
            <div className="flex min-w-0 items-center gap-2.5">
              <TeamLogo team={t} size={28} />
              <TeamName
                name={t.name}
                className="min-w-0 truncate font-display text-base font-extrabold uppercase tracking-wide text-white sm:text-lg"
              />
              {t.rank && (
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                    isTeamOfMonth
                      ? "bg-[#d4af57]/20 text-[#f3d478] ring-1 ring-inset ring-[#d4af57]/45"
                      : "bg-white/10 text-slate-200"
                  }`}
                >
                  #{t.rank}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <a
                href="#team-squad"
                className="rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-200 transition hover:bg-white/10 hover:text-white"
              >
                Squad
              </a>
              <a
                href="#team-results"
                className="hidden rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-200 transition hover:bg-white/10 hover:text-white sm:inline-flex"
              >
                Results
              </a>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                aria-label="Scroll to top"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-white/15 bg-white/5 text-slate-200 transition hover:bg-white/15 hover:text-white"
              >
                <LuArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        {loading && <Loading />}
        {error && <ErrorBox>{error}</ErrorBox>}
        {t && (
          <>

          {t.bio && (
            <section className="mb-8 rounded-xl border border-slate-200 border-l-4 border-l-[#d4af57] bg-white px-5 py-4 shadow-[0_1px_2px_rgba(11,31,58,0.04)]">
              <h2 className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#0b1f3a]">About the team</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-[15px]">{t.bio}</p>
            </section>
          )}

          {/* Titles Won right near the top (same floating laurel emblems as Admin Profile) */}
          {t.honours && t.honours.length > 0 && (
            <TitlesWonCard honours={t.honours} className="mb-8" />
          )}

          {liveMatches.length > 0 && (
            <Section title="Live now">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {liveMatches.map((m) => (
                  <LiveMatchCard key={m.matchId} m={m} />
                ))}
              </div>
            </Section>
          )}

          {t.upcoming.length > 0 && (
            <Section title="Upcoming matches">
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {t.upcoming.map((f) => (
                  <FixtureCard key={f.fixtureId} f={f} />
                ))}
              </div>
            </Section>
          )}

          {/* Leadership (Captain, Vice-Captain & Team Admin) shown first */}
          {hasLeadership && (
            <Section title="Team Leadership">
              <div className="grid grid-cols-3 gap-2.5 sm:max-w-2xl sm:gap-4">
                {captain && (
                  <LeadershipCard
                    role="Captain"
                    badge="C"
                    name={captain.name}
                    photo={captain.photo}
                    to={`/players/${captain.id}`}
                    accent="gold"
                  />
                )}
                {viceCaptain && (
                  <LeadershipCard
                    role="Vice-Captain"
                    badge="VC"
                    name={viceCaptain.name}
                    photo={viceCaptain.photo}
                    to={`/players/${viceCaptain.id}`}
                    accent="blue"
                  />
                )}
                {teamAdmin && (
                  <LeadershipCard
                    role="Team Admin"
                    badge="Admin"
                    name={teamAdmin.name}
                    photo={teamAdmin.photo}
                    accent="navy"
                  />
                )}
              </div>
            </Section>
          )}

          {/* Squad / Detailed Players */}
          <div id="team-squad" className="scroll-mt-32">
            <Section title={`Squad (${players.length})`}>
            {players.length === 0 ? (
              <Empty>No players listed yet.</Empty>
            ) : (
              <>
                <div role="tablist" aria-label="Filter players by role" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
                  {ROLE_FILTERS.map((f) => {
                    const count = roleCounts[f.id] || 0;
                    const active = roleFilter === f.id;
                    if (f.id !== "all" && count === 0) return null;
                    return (
                      <button
                        key={f.id}
                        role="tab"
                        type="button"
                        aria-selected={active}
                        onClick={() => setRoleFilter(f.id)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b1f3a] ${
                          active ? "bg-[#0b1f3a] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        {f.label}
                        <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${active ? "bg-white/20 text-white" : "bg-ink-100 text-ink-500"}`}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {filteredPlayers.length === 0 ? (
                  <Empty>No players found in this role.</Empty>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {filteredPlayers.map((p) => (
                      <PlayerCard key={p.id} p={p} />
                    ))}
                  </div>
                )}
              </>
            )}
          </Section>
          </div>

          <div id="team-results" className="scroll-mt-32">
            <Section title="Recent results" link={{ to: "/results", label: "All results" }}>
              {results.data && results.data.items.length === 0 && <Empty>No finished matches yet.</Empty>}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {(results.data ? results.data.items : []).map((m) => (
                  <ResultCard key={m.matchId} m={m} />
                ))}
              </div>
            </Section>
          </div>
          </>
        )}
      </div>

      {coverOpen &&
        t?.coverImage &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${t.name} cover photo`}
            onClick={() => setCoverOpen(false)}
            className="fixed inset-0 z-[9995] flex items-center justify-center bg-[#040a14]/90 p-3 backdrop-blur-sm animate-fade-in sm:p-6"
          >
            <button
              type="button"
              onClick={() => setCoverOpen(false)}
              aria-label="Close photo"
              className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 sm:right-5 sm:top-5"
            >
              <LuX className="h-5 w-5" aria-hidden="true" />
            </button>
            <img
              src={fileUrl(t.coverImage)}
              alt={`${t.name} cover`}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[88vh] max-w-[96vw] rounded-lg object-contain shadow-2xl"
            />
          </div>,
          document.body
        )}
    </PublicLayout>
  );
}
