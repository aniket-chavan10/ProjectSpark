import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { LuTrophy } from "react-icons/lu";
import { publicApi } from "../../api/sparkApi";
import { Empty, ErrorBox, Loading, PublicLayout, SearchBox, TeamLogo, useDebounced, useLoad } from "../../components/Public/ui";
import { TeamStarBadge } from "../../components/Public/MonthlyStarBadge";
import { SPECIAL_THEMES, parseMonthlyStats } from "../../components/Public/MonthlySpecialCard";

// Wide horizontal notched crest shield matching the Best Player of the Month shape
const SHIELD_CLIP =
  "polygon(50% 0%, 73% 4%, 94% 6%, 99% 14%, 99% 80%, 91% 90%, 68% 95.5%, 50% 100%, 32% 95.5%, 9% 90%, 1% 80%, 1% 14%, 6% 6%, 27% 4%)";

/** Special Best-Team-of-the-Month card on /teams: horizontal obsidian & gold notched shield showing both standing & monthly stats cleanly (no flip). */
function SpecialTeamGridCard({ team, award }) {
  const theme = SPECIAL_THEMES.best_team;
  const stats = parseMonthlyStats(award.statLine);
  const shortYear = String(award.seasonYear || "").slice(-2);
  const monthCode = String(award.monthShort || award.monthLabel || "").slice(0, 3).toUpperCase();

  return (
    <Link
      to={`/teams/${team.id}`}
      aria-label={`${team.name} — Best Team of ${award.monthLabel}`}
      className="group block h-full min-h-[252px] w-full focus:outline-none focus-visible:scale-[1.01]"
    >
      <div
        className="h-full w-full transition-transform duration-200 group-hover:-translate-y-0.5"
        style={{ filter: "drop-shadow(0 14px 22px rgba(217, 119, 6, 0.42))" }}
      >
        <div
          style={{ clipPath: SHIELD_CLIP, background: theme.rim }}
          className="h-full w-full p-[3.5px]"
        >
          <div style={{ clipPath: SHIELD_CLIP, background: theme.inlay }} className="h-full w-full p-[2px]">
            <div
              style={{
                clipPath: SHIELD_CLIP,
                background: "radial-gradient(ellipse at 50% 24%, #5a2c08 0%, #241205 55%, #0d0804 100%)",
              }}
              className="relative flex h-full w-full flex-col items-center justify-between overflow-hidden px-4 pb-6 pt-5 text-center text-white"
            >
              {/* Subtle top sunburst */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-10 left-1/2 h-[80%] w-[150%] -translate-x-1/2 opacity-55"
                style={{
                  background:
                    "repeating-conic-gradient(from 0deg at 50% 42%, rgba(253,230,138,0.22) 0deg 7deg, transparent 7deg 20deg)",
                  maskImage: "radial-gradient(ellipse at 50% 42%, black 10%, transparent 68%)",
                  WebkitMaskImage: "radial-gradient(ellipse at 50% 42%, black 10%, transparent 68%)",
                }}
              />

              <span className="relative z-10 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-300 via-amber-400 to-orange-500 px-2.5 py-[2px] text-[9px] font-extrabold uppercase tracking-[0.14em] text-amber-950 shadow-sm">
                <LuTrophy className="h-2.5 w-2.5" aria-hidden="true" />
                Best Team · {monthCode} &apos;{shortYear}
              </span>

              <div className="relative z-10 flex flex-col items-center">
                <div
                  className="rounded-full p-[3px] shadow-[0_6px_22px_rgba(245,158,11,0.45)]"
                  style={{ background: theme.rim }}
                >
                  <div className="rounded-full bg-[#1a0d04] p-[2px]">
                    <TeamLogo team={team} size={64} />
                  </div>
                </div>

                <p className="mt-2.5 flex w-full items-center justify-center gap-1.5 font-display text-lg font-extrabold uppercase leading-tight tracking-wide text-amber-50">
                  <span>{team.name}</span>
                  <TeamStarBadge teamId={team.id} />
                </p>
                {team.village && (
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-amber-200/75">
                    {team.village}
                  </p>
                )}
              </div>

              <div className="relative z-10 w-full space-y-1.5">
                {stats.length > 0 && (
                  <div
                    className="grid items-center divide-x divide-[#fde68a]/25 rounded-xl bg-amber-500/15 py-1.5 text-center ring-1 ring-inset ring-[#fde68a]/35"
                    style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}
                  >
                    {stats.map((s, idx) => (
                      <span key={idx} className="px-1">
                        <strong className="block font-display text-base font-extrabold leading-none tabular-nums text-amber-100">
                          {s.val}
                        </strong>
                        {s.label && (
                          <span className="mt-0.5 block text-[8px] font-bold uppercase tracking-wider text-amber-300/90">
                            {s.label}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                )}

                <p className="flex items-center justify-center gap-2 text-[9.5px] font-bold uppercase tracking-wider text-amber-100/70">
                  <span>{team.rank ? `#${team.rank} Rank` : "Unranked"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{team.points} Pts</span>
                  <span aria-hidden="true">·</span>
                  <span>{team.titles} Titles</span>
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}

/** Every team of the association; the latest Best Team of the Month gets a gold flip card right inside the grid. */
export default function TeamsPage() {
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const { data, error, loading } = useLoad(() => publicApi.teams(search), [search]);
  const monthly = useLoad(() => publicApi.monthlyCards(), []);

  const bestTeamById = useMemo(() => {
    const map = {};
    const cards = (monthly.data && monthly.data.cards) || [];
    cards.forEach((c) => {
      if ((c.category === "best_team" || c.isTeam) && c.teamId && !map[Number(c.teamId)]) {
        map[Number(c.teamId)] = c;
      }
    });
    return map;
  }, [monthly.data]);

  return (
    <PublicLayout title="Teams" subtitle="The teams that play under the association">
      <div className="mb-6">
        <SearchBox value={q} onChange={setQ} placeholder="Search a team or village" />
      </div>
      {loading && <Loading />}
      {error && <ErrorBox>{error}</ErrorBox>}
      {data && data.length === 0 && <Empty>No team found.</Empty>}
      <div className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {(data || []).map((t) => {
          const award = bestTeamById[Number(t.id)];
          if (award) {
            return <SpecialTeamGridCard key={t.id} team={t} award={award} />;
          }
          return (
            <Link
              key={t.id}
              to={`/teams/${t.id}`}
              className="flex min-h-[248px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-5 text-center shadow-sm transition hover:border-emerald-400 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500"
            >
              <TeamLogo team={t} size={72} />
              <p className="mt-3 w-full truncate text-base font-bold text-slate-900">
                {t.name}
              </p>
              {t.village && <p className="text-xs text-slate-500">{t.village}</p>}
              <div className="mt-1.5 flex justify-center">
                <TeamStarBadge teamId={t.id} size="md" maxVisible={4} />
              </div>
              <div className="mt-3 flex w-full justify-around border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span>
                  <strong className="block text-base text-slate-900">{t.rank ? `#${t.rank}` : "—"}</strong>Rank
                </span>
                <span>
                  <strong className="block text-base text-slate-900">{t.points}</strong>Points
                </span>
                <span>
                  <strong className="block text-base text-slate-900">{t.titles}</strong>Titles
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </PublicLayout>
  );
}
