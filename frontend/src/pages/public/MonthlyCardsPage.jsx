// Public showcase for Monthly Stars (Best Batsman, Bowler, All-Rounder, Fielder & Team).
import { useMemo, useState } from "react";
import { publicApi } from "../../api/sparkApi";
import MonthlySpecialCard from "../../components/Public/MonthlySpecialCard";
import { Empty, ErrorBox, Loading, PublicLayout, useLoad } from "../../components/Public/ui";

const MONTH_SHORT = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function MonthlyCardsPage() {
  const [season, setSeason] = useState("");
  const [month, setMonth] = useState("");
  const { data, error, loading } = useLoad(
    () => publicApi.monthlyCards({ season: season || undefined, month: month || undefined }),
    [season, month]
  );

  const groups = useMemo(() => {
    const list = (data && data.cards) || [];
    const map = new Map();
    list.forEach((c) => {
      const k = `${c.seasonYear}-${c.month}`;
      if (!map.has(k)) map.set(k, { key: k, label: c.monthFull || c.monthLabel, cards: [] });
      map.get(k).cards.push(c);
    });
    return [...map.values()];
  }, [data]);

  return (
    <PublicLayout title="Monthly Stars" subtitle="Best players and team of each month">
      {loading && <Loading />}
      {error && <ErrorBox>{error}</ErrorBox>}

      {data && (
        <div className="space-y-8">
          {/* Season & Month filters */}
          {data.seasons.length > 0 && (
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [&::-webkit-scrollbar]:hidden">
                <button
                  type="button"
                  onClick={() => setMonth("")}
                  className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold transition-colors sm:text-sm ${
                    month === ""
                      ? "bg-[#0b1f3a] text-white"
                      : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  All months
                </button>
                {data.months.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMonth(String(m))}
                    className={`shrink-0 whitespace-nowrap rounded-full px-4 py-1.5 text-xs font-bold transition-colors sm:text-sm ${
                      String(month) === String(m)
                        ? "bg-[#0b1f3a] text-white"
                        : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {MONTH_SHORT[m]}
                  </button>
                ))}
              </div>

              {data.seasons.length > 1 && (
                <select
                  aria-label="Season"
                  value={season || data.season || ""}
                  onChange={(e) => {
                    setSeason(e.target.value);
                    setMonth("");
                  }}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-[#0b1f3a] focus:border-[#0b1f3a] focus:outline-none focus:ring-2 focus:ring-[#0b1f3a]/15"
                >
                  {data.seasons.map((y) => (
                    <option key={y} value={y}>
                      Season {y}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {groups.length === 0 ? (
            <Empty>No monthly stars published yet.</Empty>
          ) : (
            groups.map((g) => {
              const teamCard = g.cards.find((c) => c.category === "best_team" || c.isTeam);
              const playerCards = g.cards.filter((c) => c.category !== "best_team" && !c.isTeam);
              return (
                <section key={g.key} className="space-y-6">
                  <div className="flex items-center gap-3">
                    <span className="h-5 w-1 shrink-0 rounded-full bg-[#d4af57]" aria-hidden="true" />
                    <h2 className="font-display text-xl font-bold uppercase tracking-wide text-[#0b1f3a] sm:text-2xl">
                      {g.label}
                    </h2>
                    <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                    <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-400">
                      {g.cards.length} {g.cards.length === 1 ? "award" : "awards"}
                    </span>
                  </div>

                  {teamCard && (
                    <div className="mx-auto w-full max-w-[560px]">
                      <MonthlySpecialCard card={teamCard} />
                    </div>
                  )}

                  {playerCards.length > 0 && (
                    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                      {playerCards.map((c) => (
                        <MonthlySpecialCard key={c.id} card={c} />
                      ))}
                    </div>
                  )}
                </section>
              );
            })
          )}
        </div>
      )}
    </PublicLayout>
  );
}
