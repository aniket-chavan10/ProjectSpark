// My Squad: team admin can build their default team squad (playing XI, reserves, C, VC, WK)
// anytime, plus customize tournament squads and individual match squads before the toss.
import React, { useCallback, useEffect, useState } from "react";
import { LuArrowLeft, LuChevronRight, LuTrophy } from "react-icons/lu";
import teamAdminApi from "../../../api/teamAdminApi";
import { stageName, stageStyle } from "../../ui/classes";
import { cx } from "../../ui/kit";
import { Banner, Empty, Pill, Spinner } from "./common";
import SquadEditor from "./SquadEditor";

const when = (m) =>
  [
    m.date &&
      new Date(`${m.date}T00:00:00`).toLocaleDateString(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
      }),
    m.time,
  ]
    .filter(Boolean)
    .join(" · ");

const formatRange = (start, end) =>
  [start, end]
    .filter(Boolean)
    .map((d) => String(d).slice(0, 10))
    .join(" → ");

const sourceTag = (m) =>
  m.locked ? (
    <Pill tone="slate">Locked</Pill>
  ) : m.squadSource === "match" ? (
    <Pill tone="blue">Match XI</Pill>
  ) : m.squadSource === "tournament" ? (
    <Pill tone="green">Tournament XI</Pill>
  ) : (
    <Pill tone="amber">Not set</Pill>
  );

const useSquad = (load) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const refresh = useCallback(async () => {
    setData(null);
    setError("");
    try {
      setData(await load());
      setVersion((v) => v + 1);
    } catch (err) {
      setError(err.message);
    }
  }, [load]);
  useEffect(() => {
    refresh();
  }, [refresh]);
  const accept = (next, { restart = false } = {}) => {
    setData(next);
    if (restart) setVersion((v) => v + 1);
    return next;
  };
  return { data, error, version, accept };
};

const ScopeNote = ({ tone = "slate", children }) => (
  <p
    className={cx(
      "inline-flex items-center rounded-lg px-2.5 py-1 text-xs font-medium",
      tone === "info" && "bg-sky-50 text-sky-700 ring-1 ring-inset ring-sky-200/70",
      tone === "success" && "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70",
      tone === "warn" && "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200/70",
      tone === "slate" && "bg-slate-100 text-slate-600"
    )}
  >
    {children}
  </p>
);

const TeamSquad = ({ onSaved, onAddPlayer }) => {
  const load = useCallback(() => teamAdminApi.getTeamSquad(), []);
  const { data, error, version, accept } = useSquad(load);
  if (error) return <Banner tone="error">{error}</Banner>;
  if (!data) return <Spinner />;
  return (
    <SquadEditor
      key={version}
      data={data}
      onAddPlayer={onAddPlayer}
      saveLabel="Save squad"
      onSave={async (input) => {
        accept(await teamAdminApi.saveTeamSquad(input));
        onSaved && onSaved();
      }}
    />
  );
};

const TournamentSquad = ({ tournamentId, onSaved, onAddPlayer }) => {
  const load = useCallback(() => teamAdminApi.getTournamentSquad(tournamentId), [tournamentId]);
  const { data, error, version, accept } = useSquad(load);
  if (error) return <Banner tone="error">{error}</Banner>;
  if (!data) return <Spinner />;
  return (
    <div className="space-y-3">
      {data.source === "team" && (
        <ScopeNote tone="info">Pre-filled from your default team squad.</ScopeNote>
      )}
      <SquadEditor
        key={version}
        data={data}
        onAddPlayer={onAddPlayer}
        saveLabel="Save squad"
        onSave={async (input) => {
          accept(await teamAdminApi.saveTournamentSquad(tournamentId, input));
          onSaved && onSaved();
        }}
      />
    </div>
  );
};

const MatchSquad = ({ fixtureId, onSaved, onAddPlayer }) => {
  const load = useCallback(() => teamAdminApi.getMatchSquad(fixtureId), [fixtureId]);
  const { data, error, version, accept } = useSquad(load);
  if (error) return <Banner tone="error">{error}</Banner>;
  if (!data) return <Spinner />;
  return (
    <div className="space-y-3">
      {!data.locked && (
        <ScopeNote
          tone={
            data.source === "match"
              ? "info"
              : data.source === "tournament" || data.source === "team"
                ? "success"
                : "warn"
          }
        >
          {data.source === "match" && "Match-only override."}
          {data.source === "tournament" && "Using tournament squad."}
          {data.source === "team" && "Pre-filled from default squad."}
          {data.source === "none" && "No squad set yet."}
        </ScopeNote>
      )}
      <SquadEditor
        key={version}
        data={data}
        onAddPlayer={onAddPlayer}
        saveLabel="Save match XI"
        onSave={async (input) => {
          accept(await teamAdminApi.saveMatchSquad(fixtureId, input));
          onSaved && onSaved();
        }}
        onReset={async () => {
          accept(await teamAdminApi.resetMatchSquad(fixtureId), { restart: true });
          onSaved && onSaved();
        }}
      />
    </div>
  );
};

const Matches = ({ tournamentId, refreshKey, onOpen }) => {
  const [matches, setMatches] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    setMatches(null);
    teamAdminApi
      .myMatches(tournamentId)
      .then((m) => live && setMatches(m))
      .catch((err) => live && (setError(err.message), setMatches([])));
    return () => {
      live = false;
    };
  }, [tournamentId, refreshKey]);

  if (matches === null) return <Spinner />;
  return (
    <div className="space-y-3">
      {error && <Banner tone="error">{error}</Banner>}
      {!error && matches.length === 0 && (
        <Empty icon="📅" title="No matches yet">
          Your scheduled fixtures will appear here.
        </Empty>
      )}
      {matches.length > 0 && (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
          {matches.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                onClick={() => onOpen(m)}
                className="flex w-full items-center gap-3 p-4 text-left transition-colors hover:bg-slate-50 active:bg-slate-100/80"
              >
                <span className="tabular flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-extrabold text-slate-700">
                  M{m.matchNo}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-bold text-slate-900">
                      vs {m.opponent || "TBD"}
                    </span>
                    <span
                      className={cx(
                        "rounded-full px-2 py-0.5 text-[10.5px] font-semibold",
                        stageStyle[m.stage] || stageStyle.group
                      )}
                    >
                      {stageName[m.stage] || m.stage}
                      {m.group ? ` ${m.group}` : ""}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{when(m) || "Date TBD"}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {sourceTag(m)}
                  <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-orange-600">
                    {m.locked ? "View" : "Edit XI"}
                    <LuChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const UnderlineTabs = ({ items, value, onChange }) => (
  <div className="flex gap-6 overflow-x-auto border-b border-slate-200 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist">
    {items.map(([id, label, count]) => {
      const on = value === id;
      return (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={on}
          onClick={() => onChange(id)}
          className={cx(
            "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap border-b-2 px-0.5 pb-2.5 text-sm font-semibold transition-colors",
            on
              ? "border-orange-600 text-slate-950"
              : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800"
          )}
        >
          <span>{label}</span>
          {count !== undefined && (
            <span
              className={cx(
                "tabular rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none",
                on ? "bg-orange-100 text-orange-700" : "bg-slate-100 text-slate-500"
              )}
            >
              {count}
            </span>
          )}
        </button>
      );
    })}
  </div>
);

const PillLinks = ({ items, value, onChange }) => (
  <div className="flex w-full items-center gap-1.5 sm:w-auto" role="tablist">
    {items.map(([id, label]) => {
      const on = value === id;
      return (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={on}
          onClick={() => onChange(id)}
          className={cx(
            "flex-1 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors sm:flex-none",
            on
              ? "border-slate-900 bg-slate-900 text-white"
              : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
          )}
        >
          {label}
        </button>
      );
    })}
  </div>
);

const SquadScreen = ({ goToPlayers }) => {
  const [tournaments, setTournaments] = useState(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState("team"); // "team" | "tournaments"
  const [tournamentId, setTournamentId] = useState(null);
  const [subTab, setSubTab] = useState("tournament"); // "tournament" | "matches"
  const [match, setMatch] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadTournaments = useCallback(async () => {
    try {
      const list = await teamAdminApi.myTournaments();
      setTournaments(list);
      setTournamentId((current) => current || (list.length === 1 ? list[0].id : null));
    } catch (err) {
      setError(err.message);
      setTournaments([]);
    }
  }, []);

  useEffect(() => {
    loadTournaments();
  }, [loadTournaments]);

  const changed = () => {
    setRefreshKey((k) => k + 1);
    loadTournaments();
  };

  if (tournaments === null) return <Spinner />;
  const tournament = tournaments.find((t) => t.id === tournamentId);

  // one match's squad
  if (mode === "tournaments" && tournament && match) {
    return (
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-4">
        <button
          type="button"
          onClick={() => setMatch(null)}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 hover:text-orange-700"
        >
          <LuArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to matches
        </button>
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900">
            Match {match.matchNo} · vs {match.opponent || "TBD"}
          </h2>
          <p className="text-xs text-slate-500">{when(match) || tournament.name}</p>
        </div>
        <MatchSquad fixtureId={match.id} onSaved={changed} onAddPlayer={goToPlayers} />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-5xl space-y-5">
      {error && (
        <Banner tone="error" onClose={() => setError("")}>
          {error}
        </Banner>
      )}

      {tournaments.length > 0 && (
        <UnderlineTabs
          items={[
            ["team", "Team squad"],
            ["tournaments", "Tournaments", tournaments.length],
          ]}
          value={mode}
          onChange={(v) => {
            setMode(v);
            setMatch(null);
          }}
        />
      )}

      {mode === "team" ? (
        <TeamSquad onSaved={changed} onAddPlayer={goToPlayers} />
      ) : !tournament ? (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_3px_rgba(15,23,42,0.05)]">
          {tournaments.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => {
                  setTournamentId(t.id);
                  setSubTab("tournament");
                }}
                className="flex w-full items-center justify-between gap-3 p-4 text-left transition-colors hover:bg-slate-50"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 ring-1 ring-inset ring-amber-200/70">
                    <LuTrophy className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-slate-900">{t.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{formatRange(t.startDate, t.endDate)}</p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {t.squadSubmitted ? (
                    <Pill tone="green">XI ready · {t.playingCount}</Pill>
                  ) : (
                    <Pill tone="amber">Not saved</Pill>
                  )}
                  <LuChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                </div>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="min-w-0 space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center justify-between gap-3">
              <p className="flex min-w-0 items-center gap-2 text-sm font-bold text-slate-900">
                <LuTrophy className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                <span className="truncate">{tournament.name}</span>
              </p>
              {tournaments.length > 1 && (
                <button
                  type="button"
                  onClick={() => setTournamentId(null)}
                  className="shrink-0 text-xs font-semibold text-orange-600 hover:text-orange-700 sm:hidden"
                >
                  Change
                </button>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <PillLinks
                items={[
                  ["tournament", "Tournament XI"],
                  ["matches", "Matches"],
                ]}
                value={subTab}
                onChange={setSubTab}
              />
              {tournaments.length > 1 && (
                <button
                  type="button"
                  onClick={() => setTournamentId(null)}
                  className="hidden shrink-0 text-xs font-semibold text-orange-600 hover:text-orange-700 sm:inline"
                >
                  Change
                </button>
              )}
            </div>
          </div>

          {subTab === "tournament" ? (
            <TournamentSquad tournamentId={tournament.id} onSaved={changed} onAddPlayer={goToPlayers} />
          ) : (
            <Matches tournamentId={tournament.id} refreshKey={refreshKey} onOpen={setMatch} />
          )}
        </div>
      )}
    </div>
  );
};

export default SquadScreen;
