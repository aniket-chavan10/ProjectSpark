import React from "react";
import { LuArrowRight, LuRepeat, LuUsersRound } from "react-icons/lu";
import { Badge, Card, CardHeader, EmptyState, TeamLogo } from "../../ui/kit";
import { btn } from "../../ui/classes";
import { TeamName } from "../../Public/ui";

const STATUS = {
  confirmed: ["green", "Confirmed"],
  approved: ["green", "Approved"],
  payment_pending: ["amber", "Payment pending"],
  pending: ["amber", "Pending"],
  cancelled: ["red", "Cancelled"],
};

/** The group sizes a schedule can use: 2 or 4 groups, each with 2, 4, 8 or 16 teams. */
export const validLayouts = (teamCount) => {
  const out = [];
  for (const groups of [2, 4]) for (const size of [2, 4, 8, 16]) if (groups * size === teamCount) out.push({ groups, size });
  return out;
};

// Step 2: who has applied. The host sees every team with its status and moves on once the number works out.
export default function TeamsStep({ teams = [], totalSlots = 32, onContinue, onReplace }) {
  const active = teams.filter((t) => t.status !== "cancelled");
  const layouts = validLayouts(active.length);

  return (
    <div className="space-y-5">
      <Card padded={false}>
        <div className="px-5 pt-5">
          <CardHeader
            icon={LuUsersRound}
            title={`${active.length} team${active.length === 1 ? "" : "s"} registered`}
            subtitle={`${Math.max(totalSlots - active.length, 0)} of ${totalSlots} places still open`}
            actions={
              <button
                type="button"
                disabled={active.length < 4}
                onClick={onContinue}
                className={`${btn.dark} py-2 text-xs`}
              >
                Continue to groups
                <LuArrowRight className="h-3.5 w-3.5 text-[#f0d17a]" aria-hidden="true" />
              </button>
            }
          />
          <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <div className="h-full rounded-full bg-[#0b1f3a] transition-all" style={{ width: `${Math.min(100, (active.length / totalSlots) * 100)}%` }} />
          </div>
        </div>

        {active.length >= 4 && !layouts.length && (
          <p className="mx-5 mt-4 rounded-xl border border-amber-200 bg-amber-50/80 px-3.5 py-2.5 text-xs font-medium text-amber-900">
            {active.length} teams cannot be split into 2 or 4 equal groups of 2, 4, 8 or 16. Plan for 4, 8, 16 or 32 teams.
          </p>
        )}
        {layouts.length > 0 && (
          <p className="mx-5 mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-semibold text-emerald-900">
            Valid formats: {layouts.map((l) => `${l.groups} groups of ${l.size}`).join(" or ")}.
          </p>
        )}

        {active.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={LuUsersRound} title="No teams yet">
              Teams apply from their own dashboard. They show up here as soon as they do.
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
            {teams.map((t, i) => {
              const [tone, text] = STATUS[t.status] || ["slate", t.status || "—"];
              return (
                <li key={t.team_id} className="flex items-center gap-3 px-4 py-3 transition hover:bg-slate-50/60 sm:gap-4 sm:px-5">
                  <span className="tabular w-5 text-xs font-bold text-slate-400">{i + 1}</span>
                  <TeamLogo team={{ id: t.team_id, name: t.team_name, logo: t.logo }} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-[#0b1f3a]">
                      <TeamName name={t.team_name} />
                    </p>
                    {t.group_name && <p className="text-[11px] font-semibold text-slate-500">Group {t.group_name}</p>}
                  </div>
                  <Badge tone={tone}>{text}</Badge>
                  {onReplace && t.status !== "cancelled" && (
                    <button
                      type="button"
                      onClick={() => onReplace(t)}
                      title={`${t.team_name} backed out? Put another team in its place`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                    >
                      <LuRepeat className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="hidden sm:inline">Replace</span>
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
