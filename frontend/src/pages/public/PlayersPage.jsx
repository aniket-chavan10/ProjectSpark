// Public Players directory: all players alphabetically as game-style shield cards.
// Monthly Star winners render their gleaming Gold / Ember MonthlySpecialCard right inside the grid.
import { useEffect, useState } from "react";
import { publicApi } from "../../api/sparkApi";
import MonthlySpecialCard, { NormalPlayerShieldCard } from "../../components/Public/MonthlySpecialCard";
import { Empty, ErrorBox, Loading, PublicLayout, SearchBox, useDebounced } from "../../components/Public/ui";

const ROLE_TABS = [
  { id: "all", label: "All" },
  { id: "batsman", label: "Batters" },
  { id: "bowler", label: "Bowlers" },
  { id: "all_rounder", label: "All-rounders" },
  { id: "wicket_keeper", label: "Keepers" },
];

const PAGE_SIZE = 40;

export default function PlayersPage() {
  const [q, setQ] = useState("");
  const [role, setRole] = useState("all");
  const search = useDebounced(q, 250);

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [specialByPlayer, setSpecialByPlayer] = useState({});

  // Load published Monthly Star cards once so winners render their gold special shield inline
  useEffect(() => {
    let alive = true;
    publicApi
      .monthlyCards()
      .then((res) => {
        if (!alive) return;
        const map = {};
        ((res && res.cards) || []).forEach((c) => {
          if (c.category !== "best_team" && !c.isTeam && c.playerId && !map[Number(c.playerId)]) {
            map[Number(c.playerId)] = c;
          }
        });
        setSpecialByPlayer(map);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Load page 1 whenever search or role filter changes
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    setPage(1);
    publicApi
      .players({
        q: search || undefined,
        role: role === "all" ? undefined : role,
        page: 1,
        pageSize: PAGE_SIZE,
      })
      .then((res) => {
        if (!alive) return;
        setItems((res && res.items) || []);
        setTotal((res && res.total) || 0);
      })
      .catch((err) => alive && setError(err.message))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [search, role]);

  const loadMore = async () => {
    if (loadingMore) return;
    const next = page + 1;
    setLoadingMore(true);
    try {
      const res = await publicApi.players({
        q: search || undefined,
        role: role === "all" ? undefined : role,
        page: next,
        pageSize: PAGE_SIZE,
      });
      setItems((prev) => [...prev, ...((res && res.items) || [])]);
      setTotal((res && res.total) || total);
      setPage(next);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingMore(false);
    }
  };

  const hasMore = items.length < total;

  return (
    <PublicLayout title="Players" subtitle="All registered players A–Z across the association">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-md">
          <SearchBox value={q} onChange={setQ} placeholder="Search by player name or team" />
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {ROLE_TABS.map((t) => {
            const on = role === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setRole(t.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
                  on
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {!loading && total > 0 && (
        <p className="mb-4 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Showing {items.length} of {total} {total === 1 ? "player" : "players"} · A–Z
        </p>
      )}

      {loading && <Loading />}
      {error && <ErrorBox>{error}</ErrorBox>}
      {!loading && !error && items.length === 0 && <Empty>No players found.</Empty>}

      {!loading && items.length > 0 && (
        <>
          <div className="grid grid-cols-4 items-center gap-2 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-5">
            {items.map((p) => {
              const special = specialByPlayer[Number(p.playerId)];
              if (special) {
                return <MonthlySpecialCard key={p.playerId} card={special} gridCompact />;
              }
              return <NormalPlayerShieldCard key={p.playerId} player={p} />;
            })}
          </div>

          {hasMore && (
            <div className="mt-10 flex justify-center">
              <button
                type="button"
                onClick={loadMore}
                disabled={loadingMore}
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-6 text-sm font-bold text-slate-800 shadow-sm transition hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700 disabled:opacity-50"
              >
                {loadingMore ? "Loading…" : `Load more (${total - items.length} left)`}
              </button>
            </div>
          )}
        </>
      )}
    </PublicLayout>
  );
}
