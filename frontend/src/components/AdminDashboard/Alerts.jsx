import React, { useEffect, useState } from "react";
import { shortDate, teamNewsApi } from "../../api/sparkApi";
import { Banner, Pill, Spinner } from "./Team/common";
import { btn } from "../ui/classes";
import {
  LuBan,
  LuBell,
  LuCalendarDays,
  LuCalendarRange,
  LuCircleCheck,
  LuCrown,
  LuMegaphone,
  LuTrash2,
  LuTrophy,
  LuUsers,
  LuX,
} from "react-icons/lu";

const KIND = {
  match_scheduled: { icon: LuCalendarDays, tone: "blue", name: "Match" },
  season_plan: { icon: LuCalendarRange, tone: "blue", name: "Season" },
  match_result: { icon: LuUsers, tone: "green", name: "Result" },
  tournament_winner: { icon: LuTrophy, tone: "amber", name: "Winner" },
  announcement: { icon: LuMegaphone, tone: "amber", name: "Announcement" },
  captain_changed: { icon: LuCrown, tone: "amber", name: "Captain" },
  ban: { icon: LuBan, tone: "red", name: "Ban" },
  ban_revoked: { icon: LuCircleCheck, tone: "green", name: "Ban lifted" },
};

const when = (d) => {
  const t = new Date(d);
  return Number.isNaN(t.getTime())
    ? ""
    : `${shortDate(t)} ${t.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;
};

// Everything the team should know: matches scheduled, results, winners, announcements, bans.
const Alerts = ({ onOpenMatch, onUnread, goTo }) => {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [clearing, setClearing] = useState(false);

  const load = () =>
    teamNewsApi
      .notifications({ limit: 100 })
      .then((d) => {
        setData(d);
        if (onUnread) onUnread(d.unread);
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const markAll = async () => {
    const r = await teamNewsApi.markRead().catch((e) => setError(e.message));
    if (r) {
      setData((d) => ({ ...d, unread: 0, items: d.items.map((i) => ({ ...i, read: true })) }));
      if (onUnread) onUnread(0);
    }
  };

  const clearAll = async () => {
    if (!data || !data.items.length) return;
    if (!window.confirm("Clear all notifications? This cannot be undone.")) return;
    setClearing(true);
    setError("");
    try {
      const r = await teamNewsApi.clearNotifications();
      setData({ unread: r?.unread ?? 0, items: [] });
      if (onUnread) onUnread(r?.unread ?? 0);
    } catch (e) {
      setError(e.message || "Could not clear notifications.");
    } finally {
      setClearing(false);
    }
  };

  const removeOne = async (e, id) => {
    e.stopPropagation();
    setError("");
    try {
      const r = await teamNewsApi.deleteNotification(id);
      setData((d) => ({
        unread: r?.unread ?? 0,
        items: d.items.filter((i) => i.id !== id),
      }));
      if (onUnread) onUnread(r?.unread ?? 0);
    } catch (err) {
      setError(err.message || "Could not delete notification.");
    }
  };

  const open = async (n) => {
    if (!n.read) {
      const r = await teamNewsApi.markRead([n.id]).catch(() => null);
      if (r) {
        setData((d) => ({
          ...d,
          unread: r.unread,
          items: d.items.map((i) => (i.id === n.id ? { ...i, read: true } : i)),
        }));
        if (onUnread) onUnread(r.unread);
      }
    }
    if (n.link && n.link.startsWith("match:")) onOpenMatch(Number(n.link.split(":")[1]));
    else if (n.link === "announcements") goTo("dashboard");
    else if (n.link && n.link.startsWith("tournament:")) goTo("results");
  };

  if (!data && !error) return <Spinner />;

  const hasItems = data && data.items.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-[#0b1f3a]">
          Notifications{" "}
          {data && data.unread > 0 && (
            <span className="ml-1 text-base font-semibold text-emerald-700">({data.unread} new)</span>
          )}
        </h1>
        {hasItems && (
          <div className="flex flex-wrap items-center gap-2">
            {data.unread > 0 && (
              <button type="button" className={`${btn.secondary} py-2 text-xs`} onClick={markAll}>
                Mark all as read
              </button>
            )}
            <button
              type="button"
              disabled={clearing}
              onClick={clearAll}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-600 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
            >
              <LuTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
              {clearing ? "Clearing…" : "Clear all"}
            </button>
          </div>
        )}
      </div>

      {error && (
        <Banner tone="error" onClose={() => setError("")}>
          {error}
        </Banner>
      )}
      {data && data.items.length === 0 && (
        <Banner>
          Nothing yet. You will be told here when matches are scheduled, results come in, and the association has news.
        </Banner>
      )}

      <ul className="space-y-2">
        {(data ? data.items : []).map((n) => {
          const k = KIND[n.type] || { icon: LuBell, tone: "slate", name: "News" };
          const actionable =
            n.link &&
            (n.link.startsWith("match:") || n.link.startsWith("tournament:") || n.link === "announcements");
          return (
            <li
              key={n.id}
              className={`group flex items-start gap-2 rounded-xl border px-3.5 py-3 transition sm:px-4 ${
                n.read ? "border-slate-200 bg-white" : "border-emerald-300 bg-emerald-50"
              } ${actionable ? "hover:border-slate-300" : ""}`}
            >
              <button
                type="button"
                onClick={() => open(n)}
                className={`flex min-w-0 flex-1 items-start gap-3 text-left focus:outline-none ${
                  actionable ? "cursor-pointer" : "cursor-default"
                }`}
              >
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                  <k.icon className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className={`text-sm ${n.read ? "font-semibold" : "font-bold"} text-slate-900`}>
                      {n.title}
                    </span>
                    <Pill tone={k.tone}>{k.name}</Pill>
                  </span>
                  {n.body && <span className="mt-0.5 block text-sm text-slate-600">{n.body}</span>}
                  <span className="mt-1 block text-xs text-slate-400">{when(n.createdAt)}</span>
                </span>
                {!n.read && (
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-600" aria-label="Unread" />
                )}
              </button>

              <button
                type="button"
                onClick={(e) => removeOne(e, n.id)}
                title="Remove notification"
                aria-label="Remove notification"
                className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-slate-300 transition hover:bg-red-50 hover:text-red-600 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
              >
                <LuX className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default Alerts;
