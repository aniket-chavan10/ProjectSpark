import { useSearchParams } from "react-router-dom";
import { publicApi } from "../../api/sparkApi";
import { CATEGORIES, PlayerRankingTable, RATING_CATEGORIES, RatingTable, TeamRankingTable } from "../../components/Public/Rankings";
import { ErrorBox, Loading, PublicLayout, useLoad } from "../../components/Public/ui";

const TABS = [{ id: "teams", name: "Teams" }, { id: "ratings", name: "Ratings" }, ...CATEGORIES];

/** Team ranking by points, player ratings, and best players by role. */
export default function RankingsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get("tab")) ? params.get("tab") : "teams";
  const season = params.get("season") || "";
  const by = params.get("by") || "overall";
  const set = (patch) => setParams({ tab, ...(season ? { season } : {}), ...patch });

  const teams = useLoad(() => (tab === "teams" ? publicApi.teamRankings(season) : Promise.resolve(null)), [tab, season]);
  const players = useLoad(() => (tab !== "teams" && tab !== "ratings" ? publicApi.playerRankings(tab, season) : Promise.resolve(null)), [tab, season]);
  const rated = useLoad(() => (tab === "ratings" ? publicApi.ratings(by, season) : Promise.resolve(null)), [tab, season, by]);
  const seasons = useLoad(() => publicApi.teamRankings(), []);

  const state = tab === "teams" ? teams : tab === "ratings" ? rated : players;
  const years = seasons.data ? seasons.data.seasons : [];

  const subtitle =
    tab === "teams"
      ? "Points earned for every round cleared in tournaments"
      : tab === "ratings"
        ? "Rating out of 1000 based on performance, strike rate, economy, form and opposition"
        : "Top performers across the association";

  return (
    <PublicLayout title="Rankings" subtitle={subtitle}>
      {/* Controls: horizontally scrollable tabs on phone, clean row on desktop */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          role="tablist"
          aria-label="Ranking category"
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
        >
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => set({ tab: t.id })}
                className={`shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 sm:text-sm ${
                  active
                    ? "bg-slate-900 text-white"
                    : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {t.name}
              </button>
            );
          })}
        </div>

        <select
          aria-label="Season"
          value={season}
          onChange={(e) => {
            const next = { tab };
            if (e.target.value) next.season = e.target.value;
            if (tab === "ratings" && by !== "overall") next.by = by;
            setParams(next);
          }}
          className="h-10 w-full shrink-0 rounded-xl border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20 sm:w-44"
        >
          <option value="">All time</option>
          {years.map((y) => (
            <option key={y} value={y}>
              Season {y}
            </option>
          ))}
        </select>
      </div>

      {/* Sub-tabs for Player Ratings */}
      {tab === "ratings" && (
        <div
          role="tablist"
          aria-label="Rating type"
          className="-mx-4 mb-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
        >
          {RATING_CATEGORIES.map((c) => {
            const active = by === c.id;
            return (
              <button
                key={c.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setParams({ tab, by: c.id, ...(season ? { season } : {}) })}
                className={`shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-orange-600 text-white"
                    : "bg-white text-slate-600 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
                }`}
              >
                {c.name}
              </button>
            );
          })}
        </div>
      )}

      {state.loading && <Loading />}
      {state.error && <ErrorBox>{state.error}</ErrorBox>}
      {state.data && tab === "teams" && <TeamRankingTable items={state.data.items} />}
      {state.data && tab === "ratings" && <RatingTable items={state.data.items} />}
      {state.data && tab !== "teams" && tab !== "ratings" && <PlayerRankingTable category={tab} items={state.data.items} />}
    </PublicLayout>
  );
}
