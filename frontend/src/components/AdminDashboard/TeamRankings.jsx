import React, { useState } from "react";
import { Link } from "react-router-dom";
import { LuCrown } from "react-icons/lu";
import { shortDate, teamNewsApi } from "../../api/sparkApi";
import { RatingTable, rowThemeOf } from "../Public/Rankings";
import { TeamStarBadge } from "../Public/MonthlyStarBadge";
import { Empty, Loading, TeamLogo, TeamName, useLoad } from "../Public/ui";
import { Banner } from "./Team/common";

const RANK_BADGE = {
  1: "bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-amber-950 shadow-[0_0_16px_rgba(251,191,36,0.45)] ring-1 ring-amber-200",
  2: "bg-gradient-to-br from-slate-200 via-slate-300 to-slate-400 text-slate-900 shadow-sm ring-1 ring-slate-500/25",
  3: "bg-gradient-to-br from-orange-200 via-orange-300 to-orange-500 text-orange-950 shadow-sm ring-1 ring-orange-600/25",
};

function RankPill({ rank }) {
  const medal = RANK_BADGE[rank];
  if (medal) {
    if (rank === 1) {
      return (
        <span
          className={`inline-flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${medal}`}
          title="Rank #1"
        >
          <LuCrown className="h-4 w-4" aria-hidden="true" />
          <span className="mt-0.5 text-[10px] font-black">#1</span>
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-black tabular-nums ${medal}`} title="Rank #2">
          2
        </span>
      );
    }
    return (
      <span className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-black tabular-nums ${medal}`} title="Rank #3">
        3
      </span>
    );
  }
  return <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center text-xs font-bold tabular-nums text-slate-500">{rank}</span>;
}

const Th = ({ children, right }) => (
  <th className={`whitespace-nowrap px-3.5 py-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 ${right ? "text-right" : "text-left"}`}>
    {children}
  </th>
);

const Td = ({ children, right, bold, py = "py-2.5", className = "" }) => {
  const hasColor = /\btext-(slate|amber|white|black|emerald|red|orange|blue|violet|zinc|gray|neutral|ink|spark|volt|rose|sky|indigo|yellow)-|\btext-(white|black|\[)/.test(className);
  return (
    <td className={`whitespace-nowrap px-3.5 ${py} text-sm ${right ? "text-right tabular-nums" : ""} ${bold ? `font-bold${hasColor ? "" : " text-slate-900"}` : hasColor ? "" : "text-slate-600"} ${className}`}>
      {children}
    </td>
  );
};

// "Where do we stand": standing banner, full ranking table (mobile-first), points breakdown, player ratings, hosting dates.
const TeamRankings = ({ teamId }) => {
  const [season, setSeason] = useState("");
  const { data, error, loading } = useLoad(() => teamNewsApi.rankings(season), [season]);

  if (loading && !data) return <Loading />;
  if (error) return <Banner tone="error">{error}</Banner>;
  if (!data) return null;
  const { mine, table } = data;
  const myId = Number(teamId);

  return (
    <div className="space-y-6 pb-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">Your team&apos;s standing, points breakdown and player ratings.</p>
        </div>
        <select
          aria-label="Season"
          value={season}
          onChange={(e) => setSeason(e.target.value)}
          className="h-10 w-full shrink-0 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20 sm:w-44"
        >
          <option value="">All time</option>
          {data.seasons.map((y) => (
            <option key={y} value={y}>
              Season {y}
            </option>
          ))}
        </select>
      </div>

      {/* Standing banner */}
      <section
        aria-label="Your standing"
        className="overflow-hidden rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-5 text-white shadow-sm"
      >
        {mine ? (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-orange-400">Your rank</p>
              <p className="mt-1 flex items-baseline gap-2">
                <span className="text-4xl font-extrabold tabular-nums sm:text-5xl">#{mine.rank}</span>
                <span className="text-sm font-medium text-slate-300">of {data.teamCount} teams</span>
              </p>
            </div>
            <dl className="grid grid-cols-3 gap-2.5 sm:w-[320px] sm:gap-3">
              {[
                ["Points", mine.points],
                ["Titles", mine.titles],
                ["Won", `${mine.won}/${mine.played}`],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-white/[0.08] px-3 py-2.5 text-center ring-1 ring-inset ring-white/15">
                  <dd className="text-xl font-extrabold leading-none tabular-nums text-white sm:text-2xl">{v}</dd>
                  <dt className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-slate-300">{k}</dt>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <p className="text-sm text-slate-200">
            Your team has no points yet. Points are earned for every round you clear in a tournament.
          </p>
        )}
      </section>

      {/* All teams table (mobile stacked rows + desktop table; top 3 highlighted larger inline) */}
      <section aria-label="Team ranking">
        <h2 className="mb-2.5 text-base font-bold text-slate-900 sm:text-lg">All teams</h2>
        {table.length === 0 ? (
          <Empty>No ranking yet.</Empty>
        ) : (
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            {/* Mobile stacked rows: airy minimal layout */}
            <ul className="divide-y divide-slate-100 sm:hidden">
              {table.slice(0, 50).map((r) => {
                const isMe = r.teamId === myId;
                const rt = rowThemeOf(r.rank);
                return (
                  <li
                    key={r.teamId}
                    className={
                      isMe && !rt.isDark
                        ? "border-l-4 border-l-emerald-500 bg-emerald-50/80"
                        : rt.li
                    }
                  >
                    <Link to={`/teams/${r.teamId}`} className={`flex items-center gap-3 px-4 ${rt.mobilePad}`}>
                      <RankPill rank={r.rank} />
                      <span className={`shrink-0 rounded-full ${rt.ring}`}>
                        <TeamLogo team={{ id: r.teamId, name: r.name, logo: r.logo }} size={rt.avatarMobile} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className={`flex items-center gap-1.5 ${rt.mobileNameCls}`}>
                          <TeamName name={r.name} compact className="truncate" />
                          {isMe && (
                            <span className="shrink-0 rounded bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                              You
                            </span>
                          )}
                        </p>
                        <p className={`truncate text-xs tabular-nums ${rt.subCls}`}>
                          {r.won}/{r.played} won{r.titles > 0 ? ` · ${r.titles} ${r.titles === 1 ? "title" : "titles"}` : ""}
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <span className={`block leading-none tabular-nums ${rt.mobileStatCls}`}>{r.points}</span>
                        <span className={`mt-0.5 block text-[9.5px] font-semibold uppercase tracking-wider ${rt.labelCls}`}>pts</span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="min-w-full divide-y divide-slate-100">
                <thead className="bg-slate-50">
                  <tr>
                    <Th>#</Th>
                    <Th>Team</Th>
                    <Th right>Played</Th>
                    <Th right>Won</Th>
                    <Th right>Titles</Th>
                    <Th right>Points</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {table.slice(0, 50).map((r) => {
                    const isMe = r.teamId === myId;
                    const rt = rowThemeOf(r.rank);
                    return (
                      <tr
                        key={r.teamId}
                        className={`transition-all ${
                          isMe && !rt.isDark
                            ? "border-l-[5px] border-l-emerald-500 bg-emerald-50/80 ring-1 ring-inset ring-emerald-200"
                            : rt.tr
                        }`}
                      >
                        <Td py={rt.py}><RankPill rank={r.rank} /></Td>
                        <Td py={rt.py} bold>
                          <Link to={`/teams/${r.teamId}`} className={`flex items-center gap-3.5 ${rt.linkHover}`}>
                            <span className={`shrink-0 rounded-full p-[1px] ${rt.ring}`}>
                              <TeamLogo team={{ id: r.teamId, name: r.name, logo: r.logo }} size={rt.avatarDesktop} />
                            </span>
                            <span className={`flex min-w-0 items-center gap-2 ${rt.nameCls}`}>
                              <TeamName name={r.name} className="truncate" />
                              <TeamStarBadge teamId={r.teamId} size={rt.badgeSize} />
                            </span>
                            {isMe && (
                              <span className="shrink-0 rounded bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                                You
                              </span>
                            )}
                          </Link>
                        </Td>
                        <Td py={rt.py} right className={`font-semibold ${rt.cellCls}`}>{r.played}</Td>
                        <Td py={rt.py} right className={`font-semibold ${rt.cellCls}`}>{r.won}</Td>
                        <Td py={rt.py} right className={`font-semibold ${rt.cellCls}`}>{r.titles}</Td>
                        <Td py={rt.py} right bold className={rt.statCls}>{r.points}</Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Points breakdown */}
      <section aria-label="Where your points came from">
        <h2 className="mb-2.5 text-base font-bold text-slate-900 sm:text-lg">Where your points came from</h2>
        {data.breakdown.length === 0 ? (
          <Empty>Nothing yet.</Empty>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {data.breakdown.map((t) => (
              <div key={t.tournamentId} className="rounded-xl border border-slate-200 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="flex items-baseline justify-between gap-3">
                  <Link to={`/tournaments/${t.tournamentId}`} className="min-w-0 truncate font-bold text-slate-900 hover:text-orange-600 hover:underline">
                    {t.name}
                  </Link>
                  <span className="shrink-0 text-lg font-extrabold tabular-nums text-emerald-700">{t.total}</span>
                </div>
                <ul className="mt-2.5 divide-y divide-slate-100 text-xs sm:text-sm">
                  {t.parts.map((p) => (
                    <li key={p.rule} className="flex items-center justify-between gap-2 py-1.5 text-slate-600">
                      <span className="truncate">{p.label}</span>
                      <span className="shrink-0 font-semibold tabular-nums text-slate-800">+{p.points}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Player ratings */}
      <section aria-label="Your players">
        <h2 className="mb-2.5 text-base font-bold text-slate-900 sm:text-lg">Your players, by rating</h2>
        <RatingTable items={data.players} compact />
        <p className="mt-2 text-xs text-slate-500">
          Rating out of 1000 from every match played. Tap a player to view their full profile.
        </p>
      </section>

      {data.hosting.length > 0 && (
        <section aria-label="Hosting dates">
          <h2 className="mb-2.5 text-base font-bold text-slate-900 sm:text-lg">Dates you are hosting</h2>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            {data.hosting.map((h) => (
              <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span className="font-semibold text-slate-800">
                  {shortDate(h.startDate)} – {shortDate(h.endDate)}
                </span>
                <span className="text-xs font-medium text-slate-500">
                  {h.tournamentId ? "Tournament created" : "Reserved for you"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

export default TeamRankings;
