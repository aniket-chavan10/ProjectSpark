// Clean, minimal squad builder:
// - Playing XI: single-line drag-to-reorder rows (only assigned C / VC / WK show a small tag).
// - Team roles: separate Captain, Vice-captain, and Wicket-keeper dropdowns.
// - Reserves & Available players: quiet, fast one-tap selection.
// - Jersey numbers come from each player's profile and are preserved silently on save.
import React, { useMemo, useState } from "react";
import { Reorder, useDragControls } from "framer-motion";
import {
  LuCheck,
  LuChevronDown,
  LuGripVertical,
  LuInfo,
  LuLoaderCircle,
  LuLock,
  LuPlus,
  LuRotateCcw,
  LuSearch,
  LuX,
} from "react-icons/lu";
import { cx } from "../../ui/kit";
import { Avatar, Banner, Pill } from "./common";
import MonthlyStarBadge from "../../Public/MonthlyStarBadge";

const fromPayload = (data) => {
  const playing = data.squad.playing || [];
  const reserves = data.squad.reserves || [];
  return {
    playing: playing.map((p) => p.playerId),
    reserves: reserves.map((p) => p.playerId),
    captainId: (playing.find((p) => p.isCaptain) || {}).playerId || null,
    viceCaptainId: (playing.find((p) => p.isViceCaptain) || {}).playerId || null,
    keeperId: (playing.find((p) => p.isKeeper) || {}).playerId || null,
    jerseys: Object.fromEntries(
      [...playing, ...reserves]
        .filter((p) => p.jersey !== null && p.jersey !== undefined)
        .map((p) => [p.playerId, String(p.jersey)])
    ),
  };
};

const toInput = (s) => ({
  playing: s.playing,
  reserves: s.reserves,
  captainId: s.captainId,
  viceCaptainId: s.viceCaptainId,
  keeperId: s.keeperId,
  jerseys: Object.fromEntries(
    Object.entries(s.jerseys).filter(
      ([id, v]) => v !== "" && (s.playing.includes(Number(id)) || s.reserves.includes(Number(id)))
    )
  ),
});

const same = (a, b) => JSON.stringify(toInput(a)) === JSON.stringify(toInput(b));

const ROLE_LABEL = {
  batsman: "Batter",
  all_rounder: "All-rounder",
  bowler: "Bowler",
  wicket_keeper: "Keeper",
};

const FILTER_TABS = [
  { id: "all", label: "All" },
  { id: "batsman", label: "Bat" },
  { id: "all_rounder", label: "AR" },
  { id: "bowler", label: "Bowl" },
  { id: "wicket_keeper", label: "WK" },
];

const roleKeyOf = (p) => {
  if (!p) return null;
  if (p.role === "wicket_keeper" || p.isKeeperProfile) return "wicket_keeper";
  if (p.role && ROLE_LABEL[p.role]) return p.role;
  return null;
};

const subtitleOf = (p, jerseyVal) => {
  if (!p) return "";
  const parts = [];
  const rk = roleKeyOf(p);
  if (rk) parts.push(ROLE_LABEL[rk]);
  const j = jerseyVal ?? p.defaultJersey;
  if (j !== null && j !== undefined && j !== "") parts.push(`#${j}`);
  return parts.join(" · ");
};

const Tag = ({ tone, children }) => (
  <span
    className={cx(
      "inline-flex shrink-0 items-center rounded px-1.5 py-[1px] text-[10px] font-bold tracking-wide",
      tone === "c" && "bg-orange-100 text-orange-700",
      tone === "vc" && "bg-slate-200/80 text-slate-800",
      tone === "wk" && "bg-emerald-100 text-emerald-700"
    )}
  >
    {children}
  </span>
);

const RoleSelect = ({ id, label, value, placeholder, options, disabled, onChange }) => (
  <div className="min-w-0">
    <label htmlFor={id} className="mb-1 block text-[11px] font-semibold text-slate-500">
      {label}
    </label>
    <div className="relative">
      <select
        id={id}
        value={value || ""}
        disabled={disabled || options.length === 0}
        onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}
        className="h-9 w-full appearance-none truncate rounded-xl border border-slate-200 bg-slate-50/70 pl-3 pr-8 text-sm font-medium text-slate-900 transition-colors hover:border-slate-300 focus:border-orange-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <option value="">{placeholder}</option>
        {options.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      <LuChevronDown
        className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
    </div>
  </div>
);

const SectionHeader = ({ id, title, count, max, full, hint, action }) => (
  <div className="flex items-center justify-between gap-2 px-0.5">
    <div className="flex items-baseline gap-2">
      <h2 id={id} className="text-xs font-bold uppercase tracking-wider text-slate-500">
        {title}
      </h2>
      {count !== undefined && (
        <span
          className={cx(
            "tabular text-xs font-semibold",
            full ? "text-emerald-600" : "text-slate-400"
          )}
        >
          {max !== undefined ? `${count}/${max}` : count}
        </span>
      )}
    </div>
    {action || (hint ? <span className="text-[11px] text-slate-400">{hint}</span> : null)}
  </div>
);

const PlayingRow = ({ id, index, player, sub, readOnly, isCaptain, isViceCaptain, isKeeper, onDrop }) => {
  const controls = useDragControls();
  return (
    <Reorder.Item
      value={id}
      dragListener={false}
      dragControls={controls}
      whileDrag={{
        zIndex: 20,
        boxShadow: "0 12px 28px -6px rgba(15, 23, 42, 0.16)",
      }}
      transition={{ duration: 0.15 }}
      className="relative flex min-w-0 items-center gap-2.5 border-b border-slate-100 bg-white px-3 py-2.5 first:rounded-t-2xl last:rounded-b-2xl last:border-b-0"
    >
      {!readOnly && (
        <button
          type="button"
          onPointerDown={(e) => controls.start(e)}
          aria-label={`Drag to reorder ${player.name}`}
          title="Drag to reorder"
          className="-ml-1 flex h-8 w-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing active:text-orange-600"
        >
          <LuGripVertical className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
      <span className="tabular w-5 shrink-0 text-center text-xs font-semibold text-slate-400">
        {index + 1}
      </span>
      <Avatar name={player.name} photo={player.photo} id={player.id} size={34} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate text-sm font-semibold text-slate-900">{player.name}</p>
          <MonthlyStarBadge playerId={player.id} compact />
          {isCaptain && <Tag tone="c">C</Tag>}
          {isViceCaptain && <Tag tone="vc">VC</Tag>}
          {isKeeper && <Tag tone="wk">WK</Tag>}
        </div>
        {sub && <p className="truncate text-xs text-slate-500">{sub}</p>}
      </div>
      {!readOnly && (
        <button
          type="button"
          onClick={onDrop}
          aria-label={`Remove ${player.name} from squad`}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
        >
          <LuX className="h-4 w-4" />
        </button>
      )}
    </Reorder.Item>
  );
};

const SquadEditor = ({ data, onSave, onReset, onAddPlayer, saveLabel = "Save squad" }) => {
  const { limits, players, locked } = data;
  const initial = useMemo(() => fromPayload(data), [data]);
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [mobileView, setMobileView] = useState("squad"); // "squad" | "pool"

  const byId = useMemo(() => Object.fromEntries(players.map((p) => [p.id, p])), [players]);
  const dirty = !same(state, initial);
  const readOnly = !!locked;

  const set = (patch) => {
    setSaved(false);
    setState((s) => ({ ...s, ...patch }));
  };

  const xiFull = state.playing.length >= limits.playingMax;
  const benchFull = state.reserves.length >= limits.reservesMax;
  const playingPlayers = useMemo(
    () => state.playing.map((id) => byId[id]).filter(Boolean),
    [state.playing, byId]
  );
  const free = useMemo(
    () => players.filter((p) => !state.playing.includes(p.id) && !state.reserves.includes(p.id)),
    [players, state.playing, state.reserves]
  );

  // Silently carry over player's profile jersey when adding if it isn't already taken
  const withDefaultJersey = (id, jerseys) => {
    if (jerseys[id] !== undefined && jerseys[id] !== "") return jerseys;
    const p = byId[id];
    if (!p || p.defaultJersey === null || p.defaultJersey === undefined) return jerseys;
    const def = String(p.defaultJersey);
    const taken = [...state.playing, ...state.reserves].some((pid) => jerseys[pid] === def);
    return taken ? jerseys : { ...jerseys, [id]: def };
  };

  const addPlaying = (id) => {
    if (xiFull) return;
    set({ playing: [...state.playing, id], jerseys: withDefaultJersey(id, state.jerseys) });
  };

  const addReserve = (id) => {
    if (benchFull) return;
    set({ reserves: [...state.reserves, id], jerseys: withDefaultJersey(id, state.jerseys) });
  };

  const drop = (id) =>
    set({
      playing: state.playing.filter((x) => x !== id),
      reserves: state.reserves.filter((x) => x !== id),
      captainId: state.captainId === id ? null : state.captainId,
      viceCaptainId: state.viceCaptainId === id ? null : state.viceCaptainId,
      keeperId: state.keeperId === id ? null : state.keeperId,
    });

  const toPlaying = (id) =>
    !xiFull &&
    set({
      reserves: state.reserves.filter((x) => x !== id),
      playing: [...state.playing, id],
    });

  const setCaptain = (id) =>
    set({
      captainId: id,
      viceCaptainId: id && state.viceCaptainId === id ? null : state.viceCaptainId,
    });

  const setViceCaptain = (id) =>
    set({
      viceCaptainId: id,
      captainId: id && state.captainId === id ? null : state.captainId,
    });

  const setKeeper = (id) => set({ keeperId: id });

  const hasRoleData = useMemo(() => players.some((p) => !!roleKeyOf(p)), [players]);

  const filteredFree = useMemo(() => {
    const q = query.trim().toLowerCase();
    return free.filter((p) => {
      if (roleFilter !== "all" && roleKeyOf(p) !== roleFilter) return false;
      if (q && !p.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [free, query, roleFilter]);

  const captainChanged = state.captainId && state.captainId !== initial.captainId;
  const problem =
    state.playing.length < limits.playingMin
      ? `Select ${limits.playingMin} players for XI (${state.playing.length}/${limits.playingMin})`
      : "";
  const nameOf = (id) => (id && byId[id] ? byId[id].name : "");

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await onSave(toInput(state));
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-w-0 space-y-5 pb-[calc(9.5rem+env(safe-area-inset-bottom))] md:pb-24">
      {locked && (
        <Banner tone="warn">
          <span className="inline-flex items-center gap-1.5">
            <LuLock className="h-4 w-4 shrink-0" aria-hidden="true" />
            {locked}
          </span>
        </Banner>
      )}
      {error && (
        <Banner tone="error" onClose={() => setError("")}>
          {error}
        </Banner>
      )}

      {players.length === 0 && (
        <Banner tone="warn">No players yet. Add players first, then pick your squad here.</Banner>
      )}

      {/* Mobile view toggle (visually distinct from top underline tabs) */}
      {!readOnly && (
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 text-xs font-semibold lg:hidden">
          <button
            type="button"
            onClick={() => setMobileView("squad")}
            className={cx(
              "rounded-lg py-2 transition-colors",
              mobileView === "squad"
                ? "bg-white text-slate-950 shadow-sm ring-1 ring-slate-200/70"
                : "text-slate-500 hover:text-slate-800"
            )}
          >
            Selected ({state.playing.length + state.reserves.length})
          </button>
          <button
            type="button"
            onClick={() => setMobileView("pool")}
            className={cx(
              "rounded-lg py-2 transition-colors",
              mobileView === "pool"
                ? "bg-white text-slate-950 shadow-sm ring-1 ring-slate-200/70"
                : "text-slate-500 hover:text-slate-800"
            )}
          >
            Available ({free.length})
          </button>
        </div>
      )}

      <div className="grid min-w-0 gap-6 overflow-x-clip lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:items-start">
        {/* Left: Playing XI, Team roles, Reserves */}
        <div className={cx("min-w-0 space-y-6", mobileView !== "squad" && !readOnly && "hidden lg:block")}>
          {/* Playing XI */}
          <section aria-labelledby="xi-h" className="space-y-2.5">
            <SectionHeader
              id="xi-h"
              title="Playing XI"
              count={state.playing.length}
              max={limits.playingMax}
              full={xiFull}
              hint={state.playing.length > 1 && !readOnly ? "Drag to reorder" : ""}
            />

            {state.playing.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-12 text-center">
                <p className="text-sm font-medium text-slate-600">No players selected</p>
                <p className="mt-1 text-xs text-slate-400">
                  Add players from the list to build your playing XI.
                </p>
                {!readOnly && free.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setMobileView("pool")}
                    className="mt-3 text-xs font-semibold text-orange-600 hover:underline lg:hidden"
                  >
                    Add players
                  </button>
                )}
              </div>
            ) : (
              <Reorder.Group
                as="ol"
                axis="y"
                values={state.playing}
                onReorder={(next) => !readOnly && set({ playing: next })}
                className="rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
              >
                {state.playing.map((id, i) => {
                  const p = byId[id];
                  if (!p) return null;
                  return (
                    <PlayingRow
                      key={id}
                      id={id}
                      index={i}
                      player={p}
                      sub={subtitleOf(p, state.jerseys[id])}
                      readOnly={readOnly}
                      isCaptain={state.captainId === id}
                      isViceCaptain={state.viceCaptainId === id}
                      isKeeper={state.keeperId === id}
                      onDrop={() => drop(id)}
                    />
                  );
                })}
              </Reorder.Group>
            )}
          </section>

          {/* Separate Team Roles selector */}
          {playingPlayers.length > 0 && (
            <section aria-labelledby="roles-h" className="space-y-2.5">
              <SectionHeader id="roles-h" title="Team roles" />
              <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <RoleSelect
                    id="squad-captain"
                    label="Captain"
                    value={state.captainId}
                    placeholder="Select"
                    options={playingPlayers}
                    disabled={readOnly}
                    onChange={setCaptain}
                  />
                  <RoleSelect
                    id="squad-vc"
                    label="Vice-captain"
                    value={state.viceCaptainId}
                    placeholder="Select"
                    options={playingPlayers}
                    disabled={readOnly}
                    onChange={setViceCaptain}
                  />
                  <RoleSelect
                    id="squad-keeper"
                    label="Wicket-keeper"
                    value={state.keeperId}
                    placeholder="Select"
                    options={playingPlayers}
                    disabled={readOnly}
                    onChange={setKeeper}
                  />
                </div>
                {captainChanged && !readOnly && (
                  <p className="mt-3 flex items-center gap-2 rounded-xl bg-orange-50 px-3 py-2 text-xs text-orange-800">
                    <LuInfo className="h-3.5 w-3.5 shrink-0 text-orange-600" aria-hidden="true" />
                    Saving will announce {nameOf(state.captainId)} as captain in team News.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Reserves */}
          <section aria-labelledby="res-h" className="space-y-2.5">
            <SectionHeader
              id="res-h"
              title="Reserves"
              count={state.reserves.length}
              max={limits.reservesMax}
              full={benchFull}
            />

            {state.reserves.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-6 text-center text-xs text-slate-400">
                No reserves selected
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                {state.reserves.map((id) => {
                  const p = byId[id];
                  if (!p) return null;
                  const sub = subtitleOf(p, state.jerseys[id]);
                  return (
                    <li key={id} className="flex items-center gap-2.5 px-3 py-2.5">
                      <Avatar name={p.name} photo={p.photo} id={p.id} size={34} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                          <span className="truncate">{p.name}</span>
                          <MonthlyStarBadge playerId={p.id} compact />
                        </p>
                        {sub && <p className="truncate text-xs text-slate-500">{sub}</p>}
                      </div>
                      {!readOnly && (
                        <>
                          <button
                            type="button"
                            onClick={() => toPlaying(id)}
                            disabled={xiFull}
                            className="inline-flex h-7 shrink-0 items-center rounded-lg px-2 text-xs font-semibold text-orange-600 transition-colors hover:bg-orange-50 disabled:opacity-30"
                          >
                            + XI
                          </button>
                          <button
                            type="button"
                            onClick={() => drop(id)}
                            aria-label={`Remove ${p.name} from reserves`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
                          >
                            <LuX className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right: Available Players Pool */}
        <section
          aria-labelledby="free-h"
          className={cx(
            "min-w-0 space-y-2.5 lg:sticky lg:top-20",
            mobileView !== "pool" && "hidden lg:block",
            readOnly && "hidden"
          )}
        >
          <SectionHeader
            id="free-h"
            title="Available"
            count={free.length}
            action={
              onAddPlayer ? (
                <button
                  type="button"
                  onClick={onAddPlayer}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:underline"
                >
                  <LuPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  New player
                </button>
              ) : null
            }
          />

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
            {free.length > 0 && (
              <div className="space-y-2.5 border-b border-slate-100 p-3">
                <div className="relative">
                  <LuSearch
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search players"
                    aria-label="Search available players"
                    className="h-9 w-full rounded-xl bg-slate-50 pl-8 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                  {query && (
                    <button
                      type="button"
                      onClick={() => setQuery("")}
                      aria-label="Clear search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                    >
                      <LuX className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {hasRoleData && (
                  <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {FILTER_TABS.map((t) => {
                      const on = roleFilter === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setRoleFilter(t.id)}
                          className={cx(
                            "shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors",
                            on
                              ? "bg-slate-900 text-white"
                              : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          )}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {free.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-slate-400">All players are selected.</p>
            ) : filteredFree.length === 0 ? (
              <div className="px-4 py-10 text-center">
                <p className="text-xs text-slate-500">No players match your filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setRoleFilter("all");
                  }}
                  className="mt-1.5 text-xs font-semibold text-orange-600 hover:underline"
                >
                  Clear
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 lg:max-h-[calc(100vh-19rem)] lg:overflow-y-auto">
                {filteredFree.map((p) => {
                  const sub = subtitleOf(p, null);
                  return (
                    <li
                      key={p.id}
                      className={cx(
                        "flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-slate-50/70",
                        p.banned && "opacity-60"
                      )}
                    >
                      <Avatar name={p.name} photo={p.photo} id={p.id} size={34} />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 text-sm font-medium text-slate-900">
                          <span className="truncate">{p.name}</span>
                          <MonthlyStarBadge playerId={p.id} compact />
                        </p>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500">
                          {sub && <span className="truncate">{sub}</span>}
                          {p.banned && <Pill tone="red">Banned</Pill>}
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={p.banned || xiFull}
                          onClick={() => addPlaying(p.id)}
                          className="inline-flex h-7 items-center rounded-lg bg-slate-900 px-2.5 text-xs font-semibold text-white transition-colors hover:bg-orange-600 disabled:bg-slate-100 disabled:text-slate-400"
                        >
                          XI
                        </button>
                        <button
                          type="button"
                          disabled={p.banned || benchFull}
                          onClick={() => addReserve(p.id)}
                          className="inline-flex h-7 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 disabled:opacity-35"
                        >
                          Res
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Minimal sticky save bar */}
      <div className="fixed inset-x-0 bottom-[calc(60px+env(safe-area-inset-bottom))] z-10 border-t border-slate-200/80 bg-white/95 px-4 py-2.5 backdrop-blur-md md:bottom-0 md:left-64">
        <div className="mx-auto flex max-w-5xl items-center gap-2.5">
          {onReset && (
            <button
              type="button"
              disabled={readOnly || busy || data.source !== "match"}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await onReset();
                } catch (err) {
                  setError(err.message);
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <LuRotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset
            </button>
          )}
          <div className="min-w-0 flex-1 truncate text-right text-xs font-medium">
            {problem ? (
              <span className="text-rose-600">{problem}</span>
            ) : dirty ? (
              <span className="text-amber-600">Unsaved changes</span>
            ) : saved ? (
              <span className="inline-flex items-center gap-1 text-emerald-600">
                <LuCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Saved
              </span>
            ) : null}
          </div>
          <button
            type="button"
            disabled={readOnly || busy || !dirty || !!problem}
            onClick={save}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-orange-600 px-5 text-xs font-bold text-white transition-colors hover:bg-orange-500 disabled:bg-slate-200 disabled:text-slate-400"
          >
            {busy && <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            {busy ? "Saving…" : saveLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SquadEditor;
