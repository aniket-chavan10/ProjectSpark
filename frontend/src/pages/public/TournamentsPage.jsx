import { useState } from "react";
import { publicApi } from "../../api/sparkApi";
import { TournamentCard } from "../../components/Public/TournamentCard";
import { Empty, ErrorBox, Loading, PublicLayout, SearchBox, useDebounced, useLoad } from "../../components/Public/ui";

export const STATUS = {
  completed: ["Completed", "bg-emerald-100 text-emerald-800"],
  live: ["Live now", "bg-red-100 text-red-700"],
  in_progress: ["In progress", "bg-brand-100 text-brand-800"],
  upcoming: ["Upcoming", "bg-amber-100 text-amber-800"],
};

export const StatusPill = ({ status }) => {
  const [text, cls] = STATUS[status] || STATUS.upcoming;
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${cls}`}>{text}</span>;
};

/** Every tournament, newest first, with its champion when it is over. */
export default function TournamentsPage() {
  const [q, setQ] = useState("");
  const search = useDebounced(q);
  const { data, error, loading } = useLoad(() => publicApi.tournaments({ q: search }), [search]);

  return (
    <PublicLayout title="Tournaments" subtitle="Seasons, winners and every match played">
      <div className="mb-6">
        <SearchBox value={q} onChange={setQ} placeholder="Search a tournament or ground" />
      </div>
      {loading && <Loading />}
      {error && <ErrorBox>{error}</ErrorBox>}
      {data && data.length === 0 && <Empty>No tournament found.</Empty>}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(data || []).map((t) => (
          <TournamentCard key={t.id} t={t} />
        ))}
      </div>
    </PublicLayout>
  );
}
