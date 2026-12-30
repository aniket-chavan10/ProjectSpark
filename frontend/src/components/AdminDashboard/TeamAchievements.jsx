import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  LuArrowLeft,
  LuCalendar,
  LuDownload,
  LuInstagram,
  LuLock,
  LuMapPin,
  LuShield,
  LuSparkles,
  LuTrophy,
  LuUsers,
  LuX,
} from "react-icons/lu";
import { shortDate, teamNewsApi } from "../../api/sparkApi";
import { Loading, PlayerPhoto, TeamLogo, useLoad } from "../Public/ui";
import TitlesWonCard from "../Public/TitlesWonCard";
import { Banner } from "./Team/common";
import { PlayerAchievementCrest, TeamAchievementCrest, potmRankOf } from "./AchievementBadge";
import {
  downloadBlob,
  generateAchievementStoryBlob,
  shareOrDownloadStory,
  slugifyFilename,
} from "../../utils/storyShare";

const HALO_COLORS = {
  best_team_month: "bg-amber-400/25",
  title_won: "bg-yellow-400/25",
  first_win: "bg-orange-500/25",
  top_four: "bg-blue-500/25",
};

const POS_PILL = {
  1: "bg-amber-400 text-amber-950",
  2: "bg-slate-200 text-slate-900",
  3: "bg-orange-300 text-orange-950",
  4: "bg-amber-700 text-amber-50",
};

const POS_SHORT = { 1: "1ST", 2: "2ND", 3: "3RD", 4: "4TH" };

const ROLE_LABEL = {
  batsman: "Batsman",
  bowler: "Bowler",
  all_rounder: "All-rounder",
  wicket_keeper: "Wicket-keeper",
};

function buildStoryPayload(selected, team) {
  if (selected.kind === "team") {
    const b = selected.badge;
    const latest = b.items && b.items[0];
    let themeKey = b.key;
    let highlight = b.highlight || "";
    let detail = "";

    if (b.key === "best_team_month" && latest) {
      highlight = latest.monthFull;
      detail = latest.statLine || "Best Team of the Month";
    } else if (b.key === "title_won" && latest) {
      themeKey = `title_won_${b.bestPosition || 1}`;
      highlight = `${latest.positionLabel} · ${latest.positionTitle}`;
      detail = `${latest.tournamentName}${b.count > 1 ? ` · ${b.count} prize finishes` : ""}`;
    } else if (b.key === "first_win" && latest) {
      highlight = `Beat ${latest.opponentName}`;
      detail = [latest.tournamentName, latest.date ? shortDate(latest.date) : null, `Match #${latest.matchNo}`]
        .filter(Boolean)
        .join(" · ");
    } else if (b.key === "top_four" && latest) {
      highlight = latest.reachLabel;
      detail = `${latest.tournamentName}${b.count > 1 ? ` · ${b.count} tournaments reached` : ""}`;
    }

    return {
      themeKey,
      eyebrow: b.key === "best_team_month" ? "Monthly Honour" : b.key === "title_won" ? "Tournament Prize" : b.key === "first_win" ? "Team Milestone" : "Top 4 Entry",
      title: b.key === "title_won" && b.bestPosition ? `${POS_SHORT[b.bestPosition]} · Title Won` : b.title,
      subjectName: team.name,
      subjectSub: "Team Achievement",
      highlight,
      detail,
      avatarUrl: team.logo || null,
      filename: `${slugifyFilename([team.name, b.key, "story"])}.png`,
      shareText: `${team.name} unlocked the "${b.title}" badge on Spark!`,
    };
  }

  const { player, badge } = selected;
  const storyTheme =
    badge.category === "maiden_over" ||
    badge.category === "hat_trick" ||
    badge.category === "three_sixes_row" ||
    badge.category === "three_catches" ||
    badge.category === "five_wickets"
      ? badge.category
      : "player";
  const eyebrow =
    badge.source === "season_award"
      ? "Season Award"
      : badge.source === "milestone"
        ? "Match Milestone"
        : "Monthly Star";

  return {
    themeKey: storyTheme,
    eyebrow,
    title: badge.label,
    subjectName: player.name,
    subjectSub: team.name,
    highlight: badge.period,
    detail: [badge.statLine, badge.note].filter(Boolean).join(" · ") || badge.fullLabel,
    avatarUrl: player.photo || null,
    filename: `${slugifyFilename([player.name, badge.label, badge.period, "story"])}.png`,
    shareText: `${player.name} (${team.name}) earned ${badge.fullLabel} on Spark!`,
  };
}

/** Modal displaying a badge in detail + live 9:16 Instagram Story preview & share. */
function BadgeModal({ selected, team, onClose }) {
  const [view, setView] = useState("detail"); // "detail" | "story"
  const [storyBlob, setStoryBlob] = useState(null);
  const [storyUrl, setStoryUrl] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [notice, setNotice] = useState("");
  const crestRef = useRef(null);

  const isTeam = selected.kind === "team";
  const unlocked = isTeam ? selected.badge.unlocked : true;
  const payload = useMemo(() => buildStoryPayload(selected, team), [selected, team]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (storyUrl) URL.revokeObjectURL(storyUrl);
    };
  }, [storyUrl]);

  const openStory = async () => {
    setNotice("");
    setView("story");
    if (storyBlob) return;
    setGenerating(true);
    try {
      const blob = await generateAchievementStoryBlob({
        svgEl: crestRef.current,
        themeKey: payload.themeKey,
        eyebrow: payload.eyebrow,
        title: payload.title,
        subjectName: payload.subjectName,
        subjectSub: payload.subjectSub,
        highlight: payload.highlight,
        detail: payload.detail,
        avatarUrl: payload.avatarUrl,
      });
      setStoryBlob(blob);
      setStoryUrl(URL.createObjectURL(blob));
    } catch {
      setNotice("Could not generate the story image. Please try again.");
    } finally {
      setGenerating(false);
    }
  };

  const handleShare = async () => {
    if (!storyBlob) return;
    setNotice("");
    const res = await shareOrDownloadStory({
      blob: storyBlob,
      filename: payload.filename,
      title: payload.title,
      text: payload.shareText,
    });
    if (res.method === "insecure") {
      setNotice("Image saved. Phone share sheet (Instagram/WhatsApp) only works over HTTPS — on your live site it opens directly.");
    } else if (res.method === "downloaded") {
      setNotice("Story image saved! Open Instagram → Your Story → pick it from your gallery.");
    }
  };

  const handleDownload = () => {
    if (!storyBlob) return;
    downloadBlob(storyBlob, payload.filename);
    setNotice("Story image saved (1080 × 1920). Ready to upload to Instagram Stories.");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={isTeam ? selected.badge.title : selected.badge.label}
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-white/10 bg-slate-950 text-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          {view === "story" ? (
            <button
              type="button"
              onClick={() => setView("detail")}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-bold text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <LuArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to badge
            </button>
          ) : (
            <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-amber-400">
              {isTeam ? "Team Badge" : "Player Badge"}
            </span>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <LuX className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Always-mounted crest SVG (used live in Detail view and serialized for Story canvas) */}
        <div className={view === "story" ? "pointer-events-none absolute -left-[9999px] top-0" : "flex flex-col items-center px-6 pb-4 pt-6 text-center"}>
          <div className="relative flex items-center justify-center">
            {unlocked && (
              <div
                className={`pointer-events-none absolute h-36 w-36 rounded-full blur-2xl ${
                  isTeam ? HALO_COLORS[selected.badge.key] || "bg-amber-400/25" : "bg-amber-400/25"
                }`}
              />
            )}
            <div className="relative">
              {isTeam ? (
                <TeamAchievementCrest
                  svgRef={crestRef}
                  badgeKey={selected.badge.key}
                  unlocked={unlocked}
                  bestPosition={selected.badge.bestPosition || 1}
                  size={156}
                />
              ) : (
                <PlayerAchievementCrest
                  svgRef={crestRef}
                  category={selected.badge.category}
                  source={selected.badge.source}
                  rank={selected.badge.rank}
                  count={selected.badge.count || 1}
                  size={selected.badge.source === "season_award" ? 164 : 144}
                />
              )}
            </div>
          </div>

          <h3 className="mt-4 font-display text-2xl font-extrabold uppercase tracking-wide text-white">
            {isTeam ? selected.badge.title : selected.badge.label}
          </h3>
          <p className="mt-1 text-xs text-slate-300">
            {isTeam ? selected.badge.subtitle : `${selected.player.name} · ${selected.badge.period}`}
          </p>
        </div>

        {/* Body content */}
        {view === "detail" ? (
          <div className="flex-1 overflow-y-auto px-6 pb-6">
            {isTeam && selected.badge.key === "title_won" && unlocked && selected.badge.positionCounts && (
              <div className="mb-4 grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((pos) => {
                  const cnt = selected.badge.positionCounts[pos] || 0;
                  return (
                    <div
                      key={pos}
                      className={`rounded-xl px-2 py-2 text-center ring-1 ring-inset ${
                        cnt > 0 ? "bg-white/10 ring-amber-400/35" : "bg-white/[0.03] ring-white/10 opacity-45"
                      }`}
                    >
                      <span className={`inline-block rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${cnt > 0 ? POS_PILL[pos] : "bg-slate-700 text-slate-300"}`}>
                        {POS_SHORT[pos]}
                      </span>
                      <p className="mt-1 text-base font-extrabold tabular-nums">{cnt}</p>
                    </div>
                  );
                })}
              </div>
            )}

            {isTeam ? (
              unlocked && selected.badge.items?.length > 0 ? (
                <ul className="space-y-2">
                  {selected.badge.items.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start justify-between gap-2.5 rounded-xl bg-white/[0.06] px-3.5 py-2.5 text-xs ring-1 ring-inset ring-white/10"
                    >
                      <div className="min-w-0">
                        {selected.badge.key === "best_team_month" && (
                          <>
                            <p className="font-bold text-white">{item.monthFull}</p>
                            {item.statLine && <p className="mt-0.5 text-[11px] text-slate-300">{item.statLine}</p>}
                          </>
                        )}
                        {selected.badge.key === "title_won" && (
                          <>
                            <p className="truncate font-bold text-white">{item.tournamentName}</p>
                            {item.date && (
                              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                                <LuCalendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                                {shortDate(item.date)}
                              </p>
                            )}
                          </>
                        )}
                        {selected.badge.key === "first_win" && (
                          <>
                            <p className="font-bold text-white">Beat {item.opponentName}</p>
                            <p className="mt-0.5 text-[11px] text-slate-300">
                              {item.tournamentName}
                              {item.date ? ` · ${shortDate(item.date)}` : ""}
                            </p>
                            {item.venue && (
                              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                                <LuMapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                                {item.venue}
                              </p>
                            )}
                          </>
                        )}
                        {selected.badge.key === "top_four" && (
                          <>
                            <p className="truncate font-bold text-white">{item.tournamentName}</p>
                            {item.date && (
                              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                                <LuCalendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                                {shortDate(item.date)}
                              </p>
                            )}
                          </>
                        )}
                      </div>
                      {selected.badge.key === "title_won" && (
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-extrabold ${POS_PILL[item.position] || "bg-slate-600 text-white"}`}>
                          {item.positionShort}
                        </span>
                      )}
                      {selected.badge.key === "top_four" && (
                        <span className="shrink-0 rounded-full bg-blue-400/20 px-2 py-0.5 text-[10px] font-bold text-blue-200 ring-1 ring-inset ring-blue-400/35">
                          {item.reachLabel}
                        </span>
                      )}
                      {selected.badge.key === "first_win" && (
                        <span className="shrink-0 rounded-full bg-orange-400/20 px-2 py-0.5 text-[10px] font-bold text-orange-200 ring-1 ring-inset ring-orange-400/35">
                          Match #{item.matchNo}
                        </span>
                      )}
                      {selected.badge.key === "best_team_month" && (
                        <span className="shrink-0 rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200 ring-1 ring-inset ring-amber-400/35">
                          {item.monthLabel}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex items-center justify-center gap-2 rounded-xl bg-white/[0.05] px-4 py-3 text-xs font-medium text-slate-400 ring-1 ring-inset ring-white/10">
                  <LuLock className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  <span>This badge is still locked.</span>
                </div>
              )
            ) : (
              <div className="space-y-2.5">
                <div className="rounded-xl bg-white/[0.06] px-4 py-3 text-center ring-1 ring-inset ring-white/10">
                  <p className="text-xs font-bold text-amber-300">
                    {selected.badge.fullLabel}
                    {selected.badge.count > 1 && <span className="ml-1.5">×{selected.badge.count}</span>}
                  </p>
                  {selected.badge.rank && (
                    <p className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-300">
                      {selected.badge.rank} tier
                    </p>
                  )}
                  {selected.badge.statLine && (!selected.badge.items || selected.badge.items.length <= 1) && (
                    <p className="mt-1 text-xs text-slate-300">{selected.badge.statLine}</p>
                  )}
                  {selected.badge.note && (!selected.badge.items || selected.badge.items.length <= 1) && (
                    <p className="mt-1 text-[11px] italic text-slate-400">{selected.badge.note}</p>
                  )}
                </div>

                {selected.badge.items && selected.badge.items.length > 1 && (
                  <ul className="space-y-1.5">
                    {selected.badge.items.map((it, idx) => (
                      <li
                        key={it.id || idx}
                        className="rounded-xl bg-white/[0.05] px-3.5 py-2 text-xs ring-1 ring-inset ring-white/10"
                      >
                        <p className="font-bold text-white">{it.period}</p>
                        {it.statLine && <p className="mt-0.5 text-[11px] text-slate-300">{it.statLine}</p>}
                        {it.note && <p className="mt-0.5 text-[10.5px] text-slate-400">{it.note}</p>}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {unlocked && (
              <button
                type="button"
                onClick={openStory}
                className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f09433] via-[#dc2743] to-[#bc1888] px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110"
              >
                <LuInstagram className="h-4 w-4" aria-hidden="true" />
                Share to Instagram Story
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center overflow-y-auto px-5 pb-6 pt-4">
            {/* Live 9:16 Story preview */}
            <div className="flex w-full max-w-[235px] items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-slate-900 shadow-2xl aspect-[9/16]">
              {generating ? (
                <p className="px-4 text-center text-xs text-slate-400">Creating story image…</p>
              ) : storyUrl ? (
                <img src={storyUrl} alt="Instagram Story preview" className="h-full w-full object-cover" />
              ) : (
                <p className="px-4 text-center text-xs text-rose-300">Preview unavailable</p>
              )}
            </div>

            {notice && (
              <p className="mt-3 rounded-xl bg-emerald-500/15 px-3 py-2 text-center text-[11px] font-medium text-emerald-200 ring-1 ring-inset ring-emerald-400/30">
                {notice}
              </p>
            )}

            <div className="mt-4 flex w-full gap-2">
              <button
                type="button"
                onClick={handleShare}
                disabled={generating || !storyBlob}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#f09433] via-[#dc2743] to-[#bc1888] px-3 py-2.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:opacity-50"
              >
                <LuInstagram className="h-4 w-4 shrink-0" aria-hidden="true" />
                Share Story
              </button>
              <button
                type="button"
                onClick={handleDownload}
                disabled={generating || !storyBlob}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-3.5 py-2.5 text-sm font-bold text-white ring-1 ring-inset ring-white/15 transition hover:bg-white/20 disabled:opacity-50"
                title="Download 1080×1920 PNG"
              >
                <LuDownload className="h-4 w-4" aria-hidden="true" />
                Save
              </button>
            </div>
            <p className="mt-2.5 text-center text-[11px] text-slate-400">
              On mobile, tap Share Story to open Instagram. On desktop, Save the 9:16 image and upload it to your Story.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/** Floating sporty badge medallion for a Team Achievement (not a boxed card). */
function TeamBadgeItem({ badge, onOpen }) {
  const unlocked = badge.unlocked;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex flex-col items-center rounded-2xl px-3 py-4 text-center transition hover:bg-slate-100/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
    >
      <div className="relative flex h-32 w-32 items-center justify-center sm:h-36 sm:w-36">
        {unlocked && (
          <div
            className={`pointer-events-none absolute h-24 w-24 rounded-full blur-2xl transition-opacity duration-200 group-hover:opacity-100 ${
              HALO_COLORS[badge.key] || "bg-amber-400/25"
            } opacity-75`}
          />
        )}
        <div className={`relative transition-transform duration-200 ${unlocked ? "group-hover:-translate-y-1 group-hover:scale-105" : "opacity-65 grayscale-[35%]"}`}>
          <TeamAchievementCrest
            badgeKey={badge.key}
            unlocked={unlocked}
            bestPosition={badge.bestPosition || 1}
            size={128}
          />
        </div>

        {/* Floating earned badge count / rank chip */}
        {unlocked && badge.key === "title_won" && badge.bestPosition && (
          <span className={`absolute right-1 top-1 rounded-full px-2 py-0.5 text-[10px] font-extrabold shadow-sm ring-2 ring-white ${POS_PILL[badge.bestPosition]}`}>
            {POS_SHORT[badge.bestPosition]}
          </span>
        )}
        {unlocked && badge.key !== "title_won" && badge.count > 1 && (
          <span className="absolute right-1 top-1 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-extrabold text-amber-300 shadow-sm ring-2 ring-white">
            ×{badge.count}
          </span>
        )}
      </div>

      <span className={`mt-2 text-sm font-extrabold leading-tight ${unlocked ? "text-slate-900" : "text-slate-500"}`}>
        {badge.title}
      </span>

      <span className="mt-1 text-[11px] font-medium text-slate-500">
        {unlocked
          ? badge.key === "best_team_month"
            ? badge.highlight
            : badge.key === "title_won"
              ? `${badge.count} ${badge.count === 1 ? "prize finish" : "prize finishes"}`
              : badge.key === "first_win"
                ? badge.highlight
                : badge.highlight
          : "Locked"}
      </span>

      {unlocked && (
        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#f09433]/15 via-[#dc2743]/15 to-[#bc1888]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#c13584] opacity-90 transition group-hover:opacity-100">
          <LuInstagram className="h-3 w-3" aria-hidden="true" />
          Share Story
        </span>
      )}
    </button>
  );
}

const PLAYER_HALOS = {
  maiden_over: "bg-emerald-400/25",
  hat_trick: "bg-rose-500/25",
  three_sixes_row: "bg-orange-500/25",
  three_catches: "bg-blue-400/25",
  five_wickets: "bg-rose-500/25",
};

const SRC_TIER = { season_award: 1, monthly_star: 2, milestone: 3 };

function stackPlayerBadges(badges = []) {
  const out = [];
  const milestoneMap = new Map();
  for (const b of badges) {
    if (b.source !== "milestone") {
      out.push({ ...b, count: 1, tier: SRC_TIER[b.source] || 2 });
      continue;
    }
    const existing = milestoneMap.get(b.category);
    if (existing) {
      existing.count += 1;
      existing.items.push(b);
      existing.period = `${existing.count}× earned`;
      if (b.category === "player_of_match") existing.rank = potmRankOf(existing.count);
    } else {
      const entry = {
        ...b,
        count: 1,
        tier: 3,
        items: [b],
        ...(b.category === "player_of_match" ? { rank: potmRankOf(1) } : {}),
      };
      milestoneMap.set(b.category, entry);
      out.push(entry);
    }
  }
  return out.sort((a, b) => a.tier - b.tier || (b.count || 1) - (a.count || 1));
}

function PlayerAchievementsTab({ playerAchievements, onSelectBadge }) {
  const [filter, setFilter] = useState("all");
  const players = useMemo(
    () => (playerAchievements?.players || []).map((p) => ({ ...p, stackedBadges: stackPlayerBadges(p.badges) })),
    [playerAchievements]
  );

  const hasMilestones = useMemo(
    () => players.some((p) => p.badges.some((b) => b.source === "milestone")),
    [players]
  );
  const hasMonthly = useMemo(
    () => players.some((p) => p.badges.some((b) => b.source === "monthly_star")),
    [players]
  );
  const hasAwards = useMemo(
    () => players.some((p) => p.badges.some((b) => b.source === "season_award")),
    [players]
  );

  const filterOptions = [
    { id: "all", label: "All badges", show: true },
    { id: "milestone", label: "Milestones", show: hasMilestones },
    { id: "monthly_star", label: "Monthly Stars", show: hasMonthly },
    { id: "season_award", label: "Season Awards", show: hasAwards },
  ].filter((f) => f.show);

  const visiblePlayers = useMemo(() => {
    if (filter === "all") return players.map((p) => ({ ...p, displayBadges: p.stackedBadges }));
    return players
      .map((p) => ({ ...p, displayBadges: p.stackedBadges.filter((b) => b.source === filter) }))
      .filter((p) => p.displayBadges.length > 0);
  }, [players, filter]);

  if (players.length === 0) {
    return (
      <div className="py-14 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 ring-1 ring-amber-200">
          <LuSparkles className="h-6 w-6 text-amber-500" aria-hidden="true" />
        </div>
        <h3 className="mt-4 text-base font-bold text-slate-900">No player badges yet</h3>
        <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500">
          Badges for 3 sixes in a row, hat-tricks, maiden overs, 50s, 3+ catches, Monthly Stars, and Season Awards will appear here as your players earn them.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {filterOptions.length > 2 && (
        <div className="flex flex-wrap gap-2">
          {filterOptions.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                filter === f.id
                  ? "bg-slate-900 text-white shadow-sm"
                  : "bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      <div className="divide-y divide-slate-200/80">
        {visiblePlayers.map((player) => (
          <section key={player.playerId} className="py-5 first:pt-1">
            {/* Clean player strip */}
            <div className="flex items-center gap-3">
              <Link to={`/players/${player.playerId}`} className="shrink-0">
                <PlayerPhoto player={{ name: player.name, photo: player.photo }} size={42} />
              </Link>
              <div className="min-w-0 flex-1">
                <Link
                  to={`/players/${player.playerId}`}
                  className="block truncate text-sm font-extrabold text-slate-900 hover:text-orange-600 sm:text-base"
                >
                  {player.name}
                </Link>
                <p className="truncate text-xs text-slate-500">
                  {[
                    ROLE_LABEL[player.playingRole] || player.playingRole,
                    player.jerseyNumber != null ? `#${player.jerseyNumber}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Squad player"}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-inset ring-amber-200">
                {player.displayBadges.length} {player.displayBadges.length === 1 ? "badge" : "badges"}
              </span>
            </div>

            {/* Floating clickable sporty badge medallions (sized by prestige tier, stacked ×N) */}
            <div className="mt-4 flex flex-wrap items-end gap-3 sm:gap-5">
              {player.displayBadges.map((b) => {
                const isTrophy = b.tier === 1;
                const isMonthly = b.tier === 2;
                const crestSize = isTrophy ? 74 : isMonthly ? 64 : 54;
                const haloCls = isTrophy
                  ? "h-16 w-16 bg-amber-400/35 opacity-95"
                  : isMonthly
                    ? `h-12 w-12 opacity-75 ${PLAYER_HALOS[b.category] || "bg-amber-400/20"}`
                    : "h-10 w-10 opacity-45 bg-slate-400/20";
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => onSelectBadge({ kind: "player", player, badge: b })}
                    className={`group flex flex-col items-center rounded-2xl px-2 py-2.5 text-center transition hover:bg-slate-100/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 ${
                      isTrophy ? "w-28 sm:w-32" : "w-24 sm:w-28"
                    }`}
                  >
                    <div className={`relative flex items-center justify-center ${isTrophy ? "h-20 w-20" : "h-16 w-16"}`}>
                      <div className={`pointer-events-none absolute rounded-full blur-xl transition group-hover:opacity-100 ${haloCls}`} />
                      <div className="relative transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:scale-105">
                        <PlayerAchievementCrest
                          category={b.category}
                          source={b.source}
                          rank={b.rank}
                          count={b.count || 1}
                          size={crestSize}
                        />
                      </div>
                      {b.count > 1 && (
                        <span className="absolute -right-0.5 -top-0.5 rounded-full bg-slate-900 px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-amber-300 shadow ring-2 ring-white">
                          ×{b.count}
                        </span>
                      )}
                    </div>
                    <span className={`mt-1.5 line-clamp-2 text-[11px] font-extrabold leading-tight ${isTrophy ? "text-[#0b1f3a]" : "text-slate-900"}`}>
                      {b.label}
                    </span>
                    <span className={`mt-0.5 truncate text-[10px] font-semibold ${isTrophy ? "text-[#b8922f]" : "text-slate-500"}`}>
                      {isTrophy ? "Trophy" : b.period}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export default function TeamAchievements() {
  const [tab, setTab] = useState("team");
  const [selected, setSelected] = useState(null);
  const { data, error, loading } = useLoad(() => teamNewsApi.achievements(), []);

  if (loading && !data) return <Loading />;
  if (error) return <Banner tone="error">{error}</Banner>;
  if (!data) return null;

  const { team, teamSummary, teamBadges, playerAchievements } = data;
  const titleWonBadge = teamBadges.find((b) => b.key === "title_won");
  const titlesWon = (titleWonBadge?.items || []).map((item) => ({
    tournamentId: item.tournamentId,
    tournament: item.tournamentName,
    year: item.date ? Number(String(item.date).slice(0, 4)) : 0,
    position: item.position,
  }));

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-10">
      {/* Compact stadium summary strip */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-5 text-white shadow-sm">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/70 to-transparent" />
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3.5">
            <TeamLogo team={team} size={48} />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400">Trophy Cabinet</p>
              <h2 className="truncate font-display text-2xl font-extrabold uppercase tracking-wide">
                {team.name}
              </h2>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-2 sm:w-[360px] sm:gap-2.5">
            <div className="rounded-xl bg-white/[0.08] px-2 py-2 text-center ring-1 ring-inset ring-white/15 sm:px-3">
              <dd className="text-lg font-extrabold leading-none tabular-nums text-[#d4af57] sm:text-xl">
                {titlesWon.length}
              </dd>
              <dt className="mt-1 whitespace-nowrap text-[9.5px] font-semibold uppercase tracking-wider text-slate-300 sm:text-[10px]">
                Titles
              </dt>
            </div>
            <div className="rounded-xl bg-white/[0.08] px-2 py-2 text-center ring-1 ring-inset ring-white/15 sm:px-3">
              <dd className="text-lg font-extrabold leading-none tabular-nums text-amber-300 sm:text-xl">
                {teamSummary.unlocked}/{teamSummary.total}
              </dd>
              <dt className="mt-1 whitespace-nowrap text-[9.5px] font-semibold uppercase tracking-wider text-slate-300 sm:text-[10px]">
                Team
              </dt>
            </div>
            <div className="rounded-xl bg-white/[0.08] px-2 py-2 text-center ring-1 ring-inset ring-white/15 sm:px-3">
              <dd className="text-lg font-extrabold leading-none tabular-nums text-white sm:text-xl">
                {playerAchievements.totalBadges}
              </dd>
              <dt className="mt-1 whitespace-nowrap text-[9.5px] font-semibold uppercase tracking-wider text-slate-300 sm:text-[10px]">
                Players
              </dt>
            </div>
          </dl>
        </div>
      </section>

      {/* Clean single-row underline tabs */}
      <div className="border-b border-slate-200">
        <nav className="-mb-px flex gap-4 overflow-x-auto [scrollbar-width:none] sm:gap-6 [&::-webkit-scrollbar]:hidden" aria-label="Achievement tabs">
          {[
            { id: "titles", label: "Titles Won", shortLabel: "Titles", icon: LuTrophy, count: titlesWon.length },
            { id: "team", label: "Team Badges", shortLabel: "Team", icon: LuShield, count: `${teamSummary.unlocked}/${teamSummary.total}` },
            { id: "players", label: "Player Badges", shortLabel: "Players", icon: LuUsers, count: playerAchievements.totalBadges },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-1 pb-3 text-xs font-bold transition-colors sm:gap-2 sm:text-sm ${
                  active
                    ? "border-orange-500 text-slate-900"
                    : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-700"
                }`}
              >
                <Icon className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${active ? "text-orange-500" : "text-slate-400"}`} aria-hidden="true" />
                <span className="sm:hidden">{t.shortLabel}</span>
                <span className="hidden sm:inline">{t.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums sm:px-2 sm:text-[11px] ${
                    active ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {t.count}
                </span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Tab content */}
      {tab === "titles" ? (
        <TitlesWonCard honours={titlesWon} />
      ) : tab === "team" ? (
        <div>
          <p className="mb-3 text-xs text-slate-500">Tap any badge to view details and share earned badges to your Instagram Story.</p>
          <div className="grid grid-cols-2 gap-x-2 gap-y-4 sm:gap-4 lg:grid-cols-4">
            {teamBadges.map((badge) => (
              <TeamBadgeItem
                key={badge.key}
                badge={badge}
                onOpen={() => setSelected({ kind: "team", badge })}
              />
            ))}
          </div>
        </div>
      ) : (
        <PlayerAchievementsTab
          playerAchievements={playerAchievements}
          onSelectBadge={(payload) => setSelected(payload)}
        />
      )}

      {selected && <BadgeModal selected={selected} team={team} onClose={() => setSelected(null)} />}
    </div>
  );
}
