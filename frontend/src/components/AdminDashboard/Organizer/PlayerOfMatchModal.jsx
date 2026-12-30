// Reusable modal to choose or change the Player of the Match (used in both scoring console & admin dashboard).
import { useEffect, useMemo, useState } from "react";
import { LuAward, LuCheck, LuSearch, LuSparkles } from "react-icons/lu";
import { fileUrl, overlayApi } from "../../../api/sparkApi";
import { Alert, Button, Dialog, Spinner } from "../../ui/kit";
import { field } from "../../ui/classes";

function PlayerAvatar({ photo, name }) {
  const url = fileUrl(photo);
  if (url) {
    return (
      <img
        src={url}
        alt=""
        className="h-9 w-9 shrink-0 rounded-full border border-slate-200 bg-white object-cover object-top"
      />
    );
  }
  const initials = String(name || "P")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0b1f3a] text-[11px] font-bold text-[#f0d17a]">
      {initials}
    </span>
  );
}

/**
 * Loads squads + current/suggested Player of the Match from /api/overlay/:matchId
 * and saves via PUT /api/overlay/:matchId/player-of-match.
 */
export default function PlayerOfMatchModal({ matchId, title, onClose, onSaved }) {
  const [data, setData] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [teamFilter, setTeamFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    overlayApi
      .get(matchId)
      .then((res) => {
        if (!alive) return;
        setData(res);
        setSelectedId(res?.playerOfMatch?.id || null);
      })
      .catch((e) => {
        if (alive) setError(e.message || "Could not load match players.");
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [matchId]);

  const teams = useMemo(() => (data && Array.isArray(data.teams) ? data.teams : []), [data]);
  const teamMap = useMemo(() => Object.fromEntries(teams.map((t) => [Number(t.id), t.name])), [teams]);

  const allPlayers = useMemo(() => {
    if (!data || !data.squads) return [];
    const seen = new Set();
    const out = [];
    for (const [tidStr, squadList] of Object.entries(data.squads)) {
      const tid = Number(tidStr);
      const list = Array.isArray(squadList)
        ? squadList
        : [...((squadList && squadList.playing) || []), ...((squadList && squadList.reserves) || [])];
      for (const p of list) {
        const pid = Number(p.playerId ?? p.player_id ?? p.id);
        if (!pid || seen.has(pid)) continue;
        seen.add(pid);
        out.push({
          id: pid,
          name: p.name || p.players_name || `Player #${pid}`,
          photo: p.photo || p.profile_picture || null,
          teamId: tid || Number(p.teamId ?? p.team_id) || 0,
          teamName: teamMap[tid] || p.teamName || "",
          role: p.playingRole || p.role || "",
        });
      }
    }
    return out;
  }, [data, teamMap]);

  const suggestedId = data?.suggestedPlayerOfMatch?.id ? Number(data.suggestedPlayerOfMatch.id) : null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allPlayers
      .filter((p) => {
        if (teamFilter !== "all" && Number(p.teamId) !== Number(teamFilter)) return false;
        if (q && !String(p.name || "").toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        if (a.id === suggestedId) return -1;
        if (b.id === suggestedId) return 1;
        return a.name.localeCompare(b.name);
      });
  }, [allPlayers, teamFilter, query, suggestedId]);

  const save = async () => {
    if (!selectedId) {
      setError("Please select a player first.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await overlayApi.setPlayerOfMatch(matchId, selectedId);
      const picked = allPlayers.find((p) => p.id === Number(selectedId)) || null;
      if (onSaved) onSaved(picked);
      onClose();
    } catch (e) {
      setError(e.message || "Could not save Player of the Match.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      width="max-w-xl"
      title="Select Player of the Match"
      subtitle={title || (teams.length === 2 ? `${teams[0].name} vs ${teams[1].name}` : "Choose the standout performer from this match.")}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-semibold text-slate-500 hover:text-slate-800"
          >
            Decide later
          </button>
          <Button
            onClick={save}
            disabled={!selectedId || loading || saving}
            busy={saving}
            icon={LuAward}
          >
            Save Player of the Match
          </Button>
        </div>
      }
    >
      {loading ? (
        <Spinner label="Loading match squads…" />
      ) : (
        <div className="space-y-3.5">
          {error && <Alert tone="error">{error}</Alert>}

          {/* Suggested highlight */}
          {data?.suggestedPlayerOfMatch && (
            <button
              type="button"
              onClick={() => setSelectedId(Number(data.suggestedPlayerOfMatch.id))}
              className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                Number(selectedId) === Number(data.suggestedPlayerOfMatch.id)
                  ? "border-[#d4af57] bg-amber-50/70 ring-1 ring-[#d4af57]/50"
                  : "border-slate-200 bg-slate-50/70 hover:border-[#d4af57]/60"
              }`}
            >
              <PlayerAvatar photo={data.suggestedPlayerOfMatch.photo} name={data.suggestedPlayerOfMatch.name} />
              <div className="min-w-0 flex-1">
                <p className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#8a6a18]">
                  <LuSparkles className="h-3 w-3" aria-hidden="true" />
                  Suggested by match stats
                </p>
                <p className="truncate text-sm font-bold text-[#0b1f3a]">
                  {data.suggestedPlayerOfMatch.name}
                </p>
              </div>
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                  Number(selectedId) === Number(data.suggestedPlayerOfMatch.id)
                    ? "border-[#0b1f3a] bg-[#0b1f3a] text-[#f0d17a]"
                    : "border-slate-300 bg-white"
                }`}
              >
                {Number(selectedId) === Number(data.suggestedPlayerOfMatch.id) && (
                  <LuCheck className="h-3 w-3" strokeWidth={3} />
                )}
              </span>
            </button>
          )}

          {/* Filter pills + search */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setTeamFilter("all")}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
                  teamFilter === "all" ? "bg-[#0b1f3a] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                All ({allPlayers.length})
              </button>
              {teams.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTeamFilter(String(t.id))}
                  className={`shrink-0 truncate max-w-[140px] rounded-full px-3 py-1 text-xs font-bold transition ${
                    String(teamFilter) === String(t.id)
                      ? "bg-[#0b1f3a] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {t.name}
                </button>
              ))}
            </div>
            <div className="relative sm:w-48">
              <LuSearch className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search player"
                className={`${field} py-1.5 pl-8 text-xs`}
              />
            </div>
          </div>

          {/* Players list */}
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">No players found.</p>
          ) : (
            <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
              {filtered.map((p) => {
                const picked = Number(selectedId) === p.id;
                const isSuggested = p.id === suggestedId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedId(p.id)}
                    className={`flex w-full items-center gap-3 px-3 py-2.5 text-left transition ${
                      picked ? "bg-blue-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <PlayerAvatar photo={p.photo} name={p.name} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-[#0b1f3a]">
                        <span className="truncate">{p.name}</span>
                        {isSuggested && (
                          <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide text-amber-800">
                            Suggested
                          </span>
                        )}
                      </p>
                      <p className="truncate text-[11px] text-slate-500">{p.teamName}</p>
                    </div>
                    <span
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                        picked ? "border-[#0b1f3a] bg-[#0b1f3a] text-[#f0d17a]" : "border-slate-300 bg-white"
                      }`}
                    >
                      {picked && <LuCheck className="h-3 w-3" strokeWidth={3} />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}
