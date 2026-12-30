// Master Admin: assign & publish Monthly Star special cards
// (Best Batsman, Best Bowler, Best All-Rounder, Best Fielder of the Month).
// Completely separate from Season Awards.
import { useCallback, useEffect, useState } from "react";
import { LuBell, LuCalendarClock, LuCheck, LuExternalLink, LuEye, LuEyeOff, LuLoaderCircle, LuSearch, LuSparkles, LuTrash2, LuX } from "react-icons/lu";
import { associationApi } from "../../api/sparkApi";
import MonthlySpecialCard, { CARD_CATEGORIES, SPECIAL_THEMES } from "../Public/MonthlySpecialCard";
import { useDebounced } from "../Public/ui";
import { Banner, Pill, Spinner } from "../AdminDashboard/Team/common";
import { field, label } from "../ui/classes";

const MONTHS = [
  [1, "January"], [2, "February"], [3, "March"], [4, "April"],
  [5, "May"], [6, "June"], [7, "July"], [8, "August"],
  [9, "September"], [10, "October"], [11, "November"], [12, "December"],
];

function EntityPicker({ isTeam, value, onSelect, onCancel }) {
  const [q, setQ] = useState("");
  const search = useDebounced(q, 250);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (search.trim().length < 2) {
      setItems([]);
      return;
    }
    let alive = true;
    setLoading(true);
    const req = isTeam
      ? associationApi.teams(search.trim())
      : associationApi.players({ q: search.trim(), pageSize: 8 });
    req
      .then((res) => alive && setItems((res && res.items) || []))
      .catch(() => alive && setItems([]))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [search, isTeam]);

  const noun = isTeam ? "team" : "player";

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-700">
          {value ? `Change ${noun}` : `Pick ${noun}`}
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="rounded p-0.5 text-slate-400 hover:text-slate-700"
          aria-label={`Cancel ${noun} selection`}
        >
          <LuX className="h-4 w-4" />
        </button>
      </div>
      <div className="relative">
        <LuSearch className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <input
          type="search"
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={`Search ${noun} name`}
          className={`${field} !h-9 !pl-8 !text-sm`}
        />
      </div>
      {loading && <p className="text-xs text-slate-500">Searching…</p>}
      {!loading && search.trim().length >= 2 && items.length === 0 && (
        <p className="text-xs text-slate-500">No {noun}s found.</p>
      )}
      {items.length > 0 && (
        <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                onClick={() => onSelect(item)}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-orange-50"
              >
                <span className="truncate font-semibold text-slate-900">{item.name}</span>
                {(item.teamName || item.village) && (
                  <span className="shrink-0 truncate text-xs text-slate-500">{item.teamName || item.village}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SlotEditor({ category, season, month, existing, suggestion, busy, onSave, onStatus, onDelete }) {
  const isTeam = category.key === "best_team";
  const theme = SPECIAL_THEMES[category.key];
  const Icon = theme.Icon;
  const [picking, setPicking] = useState(false);
  const [statLine, setStatLine] = useState(existing?.statLine || "");
  const [note, setNote] = useState(existing?.note || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setStatLine(existing?.statLine || "");
    setNote(existing?.note || "");
  }, [existing]);

  const handleAssign = async (targetId, fallbackStat) => {
    setSaving(true);
    try {
      await onSave({
        seasonYear: season,
        month,
        category: category.key,
        playerId: isTeam ? null : targetId,
        teamId: isTeam ? targetId : undefined,
        statLine: fallbackStat ?? statLine,
        note,
        status: existing?.status || "published",
      });
      setPicking(false);
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateMeta = async (e) => {
    e.preventDefault();
    if (!existing) return;
    await handleAssign(isTeam ? existing.teamId : existing.playerId, statLine);
  };

  const isDifferentSuggestion =
    suggestion &&
    (!existing ||
      (isTeam ? existing.teamId !== suggestion.teamId : existing.playerId !== suggestion.playerId));

  return (
    <article
      className={`flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] ${
        isTeam ? "md:col-span-2" : ""
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-orange-600 text-white shadow-sm">
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900">{category.label}</h2>
            <p className="text-[11px] text-slate-500">
              {MONTHS.find(([m]) => m === month)?.[1]} {season}
            </p>
          </div>
        </div>
        {existing ? (
          <Pill tone={existing.status === "published" ? "green" : "amber"}>
            {existing.status === "published" ? "Published" : "Draft"}
          </Pill>
        ) : (
          <Pill tone="slate">Empty</Pill>
        )}
      </div>

      {/* Live Card Preview */}
      {existing && (
        <div className={isTeam ? "mx-auto w-full max-w-[540px]" : "mx-auto w-full max-w-[270px]"}>
          <MonthlySpecialCard card={existing} interactive={false} to={null} />
        </div>
      )}

      {/* Suggestion chip */}
      {isDifferentSuggestion && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Suggested from matches</p>
            <p className="truncate text-xs font-bold text-slate-900">
              {isTeam ? suggestion.teamName : suggestion.playerName}
            </p>
            <p className="truncate text-[11px] text-slate-600">{suggestion.statLine}</p>
          </div>
          <button
            type="button"
            disabled={busy || saving}
            onClick={() => handleAssign(isTeam ? suggestion.teamId : suggestion.playerId, suggestion.statLine)}
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-3 text-xs font-bold text-white hover:bg-orange-600 disabled:opacity-50"
          >
            <LuCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Use
          </button>
        </div>
      )}

      {/* Player / Team picker */}
      {picking ? (
        <EntityPicker
          isTeam={isTeam}
          value={existing}
          onCancel={() => setPicking(false)}
          onSelect={(item) => handleAssign(item.id, "")}
        />
      ) : (
        <button
          type="button"
          disabled={busy || saving}
          onClick={() => setPicking(true)}
          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700 disabled:opacity-50"
        >
          <LuSearch className="h-3.5 w-3.5" aria-hidden="true" />
          {existing ? `Change ${isTeam ? "team" : "player"}` : `Select ${isTeam ? "team" : "player"}`}
        </button>
      )}

      {/* Stat line & note editor */}
      {existing && (
        <form onSubmit={handleUpdateMeta} className="space-y-2.5 border-t border-slate-100 pt-3">
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Stat highlight
            </label>
            <input
              type="text"
              maxLength={140}
              value={statLine}
              onChange={(e) => setStatLine(e.target.value)}
              placeholder="e.g. 214 runs · SR 162.1"
              className={`${field} !h-9 !text-xs`}
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-600">
              Short note <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              type="text"
              maxLength={240}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Match-winning knock in the final"
              className={`${field} !h-9 !text-xs`}
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={busy || saving}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-orange-600 px-3 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-50"
            >
              {saving && <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Save details
            </button>
            <button
              type="button"
              disabled={busy || saving}
              onClick={() => onStatus(existing.id, existing.status === "published" ? "draft" : "published")}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              {existing.status === "published" ? (
                <>
                  <LuEyeOff className="h-3.5 w-3.5" aria-hidden="true" /> Unpublish
                </>
              ) : (
                <>
                  <LuEye className="h-3.5 w-3.5" aria-hidden="true" /> Publish
                </>
              )}
            </button>
            <button
              type="button"
              disabled={busy || saving}
              onClick={() => onDelete(existing.id)}
              aria-label={`Remove ${category.label} card`}
              className="ml-auto inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
            >
              <LuTrash2 className="h-4 w-4" />
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

export default function MonthlyCardsAdmin() {
  const now = new Date();
  const [season, setSeason] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [cards, setCards] = useState(null);
  const [suggestions, setSuggestions] = useState({});
  const [loadingSug, setLoadingSug] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [settings, setSettings] = useState({ announceDay: 3, autoEnabled: true, lastAnnouncedKey: null });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    associationApi
      .monthlyCardSettings()
      .then((s) => s && setSettings(s))
      .catch(() => {});
  }, []);

  const saveSchedule = async () => {
    setSavingSettings(true);
    setError("");
    setDone("");
    try {
      const updated = await associationApi.saveMonthlyCardSettings({
        announceDay: Number(settings.announceDay),
        autoEnabled: !!settings.autoEnabled,
      });
      setSettings(updated);
      setDone(
        updated.autoEnabled
          ? `Auto-announce set to day ${updated.announceDay} of every month.`
          : "Auto-announce turned off."
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const load = useCallback(async () => {
    setError("");
    try {
      const list = await associationApi.monthlyCards({ season, month });
      setCards(list || []);
    } catch (e) {
      setError(e.message);
      setCards([]);
    }
  }, [season, month]);

  useEffect(() => {
    setCards(null);
    setSuggestions({});
    load();
  }, [load]);

  const loadSuggestions = async () => {
    setLoadingSug(true);
    setError("");
    setDone("");
    try {
      const res = await associationApi.monthlyCardSuggestions({ season, month });
      setSuggestions((res && res.suggestions) || {});
      if (!res?.matchesAvailable) {
        setDone("No finished match stats found for this month. Pick players manually.");
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingSug(false);
    }
  };

  const run = async (fn, msg) => {
    setBusy(true);
    setError("");
    setDone("");
    try {
      await fn();
      setDone(msg);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const byCategory = Object.fromEntries((cards || []).map((c) => [c.category, c]));
  const draftCount = (cards || []).filter((c) => c.status === "draft").length;
  const years = [now.getFullYear() + 1, now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-slate-900">
            <LuSparkles className="h-6 w-6 text-orange-600" aria-hidden="true" />
            Monthly Stars
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Award special collectible cards for the month. Winners keep them on their profile all season.
          </p>
        </div>
        <a
          href="/monthly-stars"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-50"
        >
          Open public page
          <LuExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      {error && <Banner tone="error" onClose={() => setError("")}>{error}</Banner>}
      {done && <Banner tone="success" onClose={() => setDone("")}>{done}</Banner>}

      {/* Auto-announce Schedule */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)] sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <LuCalendarClock className="h-4 w-4 text-orange-600" aria-hidden="true" />
            Monthly auto-announcement
          </p>
          <p className="text-xs text-slate-500">
            Automatically picks the previous month&apos;s winners from finished matches, publishes their special cards, and notifies all teams.
            {settings.lastAnnouncedKey ? ` Last announced: ${settings.lastAnnouncedKey}.` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={!!settings.autoEnabled}
              onChange={(e) => setSettings((s) => ({ ...s, autoEnabled: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
            />
            Enabled
          </label>
          <select
            aria-label="Announcement day of month"
            value={settings.announceDay}
            disabled={!settings.autoEnabled}
            onChange={(e) => setSettings((s) => ({ ...s, announceDay: Number(e.target.value) }))}
            className={`${field} !h-9 !w-auto !py-0 !text-xs`}
          >
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => {
              const sfx = d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th";
              return (
                <option key={d} value={d}>
                  {d}{sfx} of month
                </option>
              );
            })}
          </select>
          <button
            type="button"
            disabled={savingSettings}
            onClick={saveSchedule}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {savingSettings && <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
            Save schedule
          </button>
        </div>
      </section>

      {/* Controls */}
      <section className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_3px_rgba(15,23,42,0.04)]">
        <div>
          <label htmlFor="mc-season" className={label}>Season</label>
          <select
            id="mc-season"
            value={season}
            onChange={(e) => setSeason(Number(e.target.value))}
            className={`${field} !h-10 !w-auto`}
          >
            {years.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="mc-month" className={label}>Month</label>
          <select
            id="mc-month"
            value={month}
            onChange={(e) => setMonth(Number(e.target.value))}
            className={`${field} !h-10 !w-auto`}
          >
            {MONTHS.map(([m, name]) => (
              <option key={m} value={m}>{name}</option>
            ))}
          </select>
        </div>

        <button
          type="button"
          disabled={loadingSug || busy}
          onClick={loadSuggestions}
          className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          {loadingSug && <LuLoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          Suggest from matches
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={() =>
            run(async () => {
              const out = await associationApi.announceMonthlyCards({ season, month, overwrite: false });
              const updated = await associationApi.monthlyCardSettings().catch(() => null);
              if (updated) setSettings(updated);
              return out;
            }, "Winners announced, cards published, and all teams notified.")
          }
          className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-50"
        >
          <LuBell className="h-3.5 w-3.5" aria-hidden="true" />
          Announce &amp; notify teams
        </button>

        {draftCount > 0 && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              run(
                () => associationApi.publishMonthlyCards({ season, month }),
                "All draft cards for this month are now published."
              )
            }
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-orange-600 px-4 text-xs font-bold text-white hover:bg-orange-500 disabled:opacity-50"
          >
            Publish month ({draftCount})
          </button>
        )}
      </section>

      {cards === null ? (
        <Spinner />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {CARD_CATEGORIES.map((cat) => (
            <SlotEditor
              key={`${season}-${month}-${cat.key}`}
              category={cat}
              season={season}
              month={month}
              existing={byCategory[cat.key] || null}
              suggestion={suggestions[cat.key] || null}
              busy={busy}
              onSave={(body) =>
                run(() => associationApi.saveMonthlyCard(body), `${cat.label} card saved.`)
              }
              onStatus={(id, status) =>
                run(
                  () => associationApi.setMonthlyCardStatus(id, status),
                  status === "published" ? "Card published." : "Card moved to draft."
                )
              }
              onDelete={(id) =>
                run(() => associationApi.deleteMonthlyCard(id), "Card removed.")
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
