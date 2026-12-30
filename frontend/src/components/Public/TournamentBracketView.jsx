// Modern digital knockout bracket poster (inspired by classic Marathi/village tournament charts).
// Renders Group A/B/C/D trees (Round 1 -> Round 2 -> Group Final) and Knockouts (Semis -> 3rd Place -> Final)
// with crisp connecting elbow lines, match start times, winners, and "my team" highlighting.
import { useMemo, useState } from "react";
import { LuCalendar, LuDownload, LuLoaderCircle, LuMapPin, LuTrophy } from "react-icons/lu";
import { shortDate } from "../../api/sparkApi";
import { downloadBracketImage } from "../../utils/bracketImage";
import { TeamLogo, TeamName } from "../Public/ui";

const clock12 = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
  if (!m) return t || "TBD";
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "am" : "pm"}`;
};

const shortDay = (iso) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(String(iso))) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

/** One crisp match node inside the bracket tree. */
function MatchNode({ match, byId, myTeamName, isFinal = false }) {
  const me = String(myTeamName || "").trim().toLowerCase();
  const isLive = match.status === "live";
  const isDone = match.status === "completed";

  const slotInfo = (side) => {
    const team = side === 1 ? match.team1 : match.team2;
    if (team && team.name) {
      const won = isDone && Number(match.winnerTeamId) === Number(team.id);
      const lost = isDone && match.winnerTeamId && Number(match.winnerTeamId) !== Number(team.id);
      const mine = Boolean(me && team.name.toLowerCase() === me);
      return { team, label: team.name, known: true, won, lost, mine };
    }
    const depId = side === 1 ? match.dep1Id : match.dep2Id;
    const depType = side === 1 ? match.dep1Type : match.dep2Type;
    const dep = depId ? byId[depId] : null;
    if (dep) {
      return {
        team: null,
        label: `${depType === "loser" ? "Loser" : "Winner"} of M${dep.matchNo}`,
        known: false,
        won: false,
        lost: false,
        mine: false,
      };
    }
    return { team: null, label: "TBD", known: false, won: false, lost: false, mine: false };
  };

  const s1 = slotInfo(1);
  const s2 = slotInfo(2);
  const hasMine = s1.mine || s2.mine;

  return (
    <div
      className={`relative w-[228px] shrink-0 overflow-hidden rounded-xl border bg-white shadow-[0_1px_4px_rgba(11,31,58,0.06)] ${
        isLive
          ? "border-red-400 ring-1 ring-red-200"
          : isFinal
            ? "border-[#d4af57] ring-1 ring-[#d4af57]/35"
            : hasMine
              ? "border-[#0b1f3a] ring-1 ring-[#d4af57]/50"
              : "border-slate-200"
      }`}
    >
      {/* Top match meta bar */}
      <div
        className={`flex items-center justify-between gap-2 px-2.5 py-1 text-[10px] font-bold ${
          isFinal
            ? "bg-gradient-to-r from-[#0b1f3a] to-[#132f57] text-[#f0d17a]"
            : isLive
              ? "bg-red-600 text-white"
              : "border-b border-slate-100 bg-slate-50 text-slate-600"
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          {isLive && <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />}
          M{match.matchNo}
          {match.overs ? <span className="opacity-75">· {match.overs} ov</span> : null}
        </span>
        <span className="tabular-nums">
          {match.date ? `${shortDay(match.date)} · ` : ""}
          {clock12(match.time)}
        </span>
      </div>

      {/* Team rows */}
      <div className="divide-y divide-slate-100">
        {[s1, s2].map((s, idx) => (
          <div
            key={idx}
            className={`flex items-center gap-2 px-2.5 py-2 ${
              s.won ? "bg-emerald-50/70" : s.mine ? "bg-amber-50/55" : ""
            }`}
          >
            {s.team ? (
              <TeamLogo team={s.team} size={22} />
            ) : (
              <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-slate-100 text-[9px] font-bold text-slate-400">
                ?
              </span>
            )}
            <span
              className={`min-w-0 flex-1 truncate text-xs ${
                s.won
                  ? "font-extrabold text-[#0b1f3a]"
                  : s.lost
                    ? "font-medium text-slate-400"
                    : s.known
                      ? "font-semibold text-[#0b1f3a]"
                      : "italic text-slate-400"
              }`}
              title={s.label}
            >
              {s.known ? <TeamName name={s.label} compact /> : s.label}
            </span>
            {s.won && (
              <span className="shrink-0 rounded bg-emerald-600 px-1 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wider text-white">
                W
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Recursively build ordered round columns with crisp connecting elbow brackets. */
function GroupBracketChart({ tournament, groupName, fixtures, byId, myTeamName }) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadBracketImage({
        tournament,
        title: `Group ${groupName} Schedule`,
        badge: `GROUP ${groupName}`,
        fixtures,
        byId,
        isKnockout: false,
      });
    } catch (err) {
      console.error("Bracket image download failed:", err);
      window.alert(err?.message || "Could not download the bracket image.");
    } finally {
      setDownloading(false);
    }
  };

  const roundsMap = new Map();
  for (const f of fixtures) {
    const r = Number(f.round) || 1;
    if (!roundsMap.has(r)) roundsMap.set(r, []);
    roundsMap.get(r).push(f);
  }
  const roundNums = [...roundsMap.keys()].sort((a, b) => a - b);
  const maxRound = roundNums[roundNums.length - 1] || 1;

  // Order each round so feeder pairs stack right beside the match they feed into
  const orderedByRound = {};
  orderedByRound[maxRound] = (roundsMap.get(maxRound) || []).sort((a, b) => a.matchNo - b.matchNo);
  for (let idx = roundNums.length - 2; idx >= 0; idx -= 1) {
    const r = roundNums[idx];
    const nextList = orderedByRound[roundNums[idx + 1]] || [];
    const currentList = roundsMap.get(r) || [];
    const placed = [];
    const used = new Set();
    for (const nm of nextList) {
      for (const depId of [nm.dep1Id, nm.dep2Id]) {
        const found = currentList.find((c) => Number(c.fixtureId) === Number(depId));
        if (found && !used.has(found.fixtureId)) {
          placed.push(found);
          used.add(found.fixtureId);
        }
      }
    }
    for (const c of currentList.sort((a, b) => a.matchNo - b.matchNo)) {
      if (!used.has(c.fixtureId)) placed.push(c);
    }
    orderedByRound[r] = placed;
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_4px_rgba(11,31,58,0.05)]">
      {/* Group label header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-gradient-to-r from-[#0b1f3a] to-[#132f57] px-4 py-2.5 text-white">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#f0d17a] to-[#b8922f] font-display text-sm font-extrabold text-[#071529]">
            {groupName}
          </span>
          <h3 className="font-display text-lg font-bold uppercase tracking-wider text-white">
            Group {groupName}
          </h3>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="hidden text-[11px] font-semibold text-slate-300 sm:inline">
            {fixtures.length} {fixtures.length === 1 ? "match" : "matches"}
          </span>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            title={`Download Group ${groupName} chart as PNG`}
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-[11px] font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
          >
            {downloading ? (
              <LuLoaderCircle className="h-3 w-3 animate-spin" aria-hidden="true" />
            ) : (
              <LuDownload className="h-3 w-3 text-[#f0d17a]" aria-hidden="true" />
            )}
            <span>Download</span>
          </button>
        </div>
      </div>

      {/* Horizontal connecting bracket tree */}
      <div className="overflow-x-auto bg-gradient-to-br from-slate-50/70 via-white to-slate-50/40 p-4 sm:p-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex min-w-max items-stretch gap-8">
          {roundNums.map((r, rIdx) => {
            const list = orderedByRound[r] || [];
            const isGroupFinal = r === maxRound;
            const roundLabel = isGroupFinal
              ? `Group ${groupName} Final`
              : `Round ${r}`;
            const hasNext = rIdx < roundNums.length - 1;

            return (
              <div key={r} className="flex flex-col">
                <p className="mb-3 text-center text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                  {roundLabel}
                </p>

                <div className="flex flex-1 flex-col justify-around gap-4">
                  {list.map((m, idx) => {
                    const isTopOfPair = idx % 2 === 0;
                    const hasPairPartner = hasNext && list.length >= 2 && (isTopOfPair ? idx + 1 < list.length : true);
                    return (
                      <div key={m.fixtureId} className="relative flex flex-1 items-center">
                        <MatchNode
                          match={m}
                          byId={byId}
                          myTeamName={myTeamName}
                          isFinal={isGroupFinal}
                        />
                        {/* Clean elbow connector lines joining pair -> next round */}
                        {hasNext && (
                          <div className="pointer-events-none relative -mr-8 h-full w-8" aria-hidden="true">
                            {/* Horizontal stub out of node */}
                            <span className="absolute left-0 top-1/2 h-[2px] w-4 -translate-y-1/2 bg-slate-300" />
                            {/* Vertical arm connecting pair top & bottom (spans half of gap-4 seamlessly) */}
                            {hasPairPartner && (
                              <span
                                className={`absolute left-4 w-[2px] bg-slate-300 ${
                                  isTopOfPair ? "top-1/2 -bottom-2" : "-top-2 bottom-1/2"
                                }`}
                              />
                            )}
                            {/* Horizontal stem from exact pair midpoint to next round */}
                            {isTopOfPair && (
                              <span className="absolute left-4 top-[calc(100%+7px)] h-[2px] w-4 bg-slate-300" />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/** Knockout bracket: Semi-finals -> Third Place & Final. */
function KnockoutBracket({ tournament, fixtures, byId, myTeamName }) {
  const [downloading, setDownloading] = useState(false);
  const semis = fixtures.filter((f) => f.stage === "semi").sort((a, b) => a.matchNo - b.matchNo);
  const thirds = fixtures.filter((f) => f.stage === "third_place").sort((a, b) => a.matchNo - b.matchNo);
  const finals = fixtures.filter((f) => f.stage === "final").sort((a, b) => a.matchNo - b.matchNo);
  if (!semis.length && !thirds.length && !finals.length) return null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadBracketImage({
        tournament,
        title: "Knockouts & Grand Final",
        badge: "KNOCKOUTS",
        fixtures,
        byId,
        isKnockout: true,
      });
    } catch (err) {
      console.error("Bracket image download failed:", err);
      window.alert(err?.message || "Could not download the bracket image.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <section className="overflow-hidden rounded-2xl border border-[#d4af57]/60 bg-white shadow-[0_2px_8px_rgba(11,31,58,0.06)]">
      <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#0b1f3a] via-[#132f57] to-[#0b1f3a] px-4 py-2.5 text-white">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-[#f0d17a] to-[#b8922f] text-[#071529]">
            <LuTrophy className="h-4 w-4" aria-hidden="true" />
          </span>
          <h3 className="font-display text-lg font-bold uppercase tracking-wider text-white">
            Knockouts & Final
          </h3>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="hidden text-[11px] font-semibold text-[#f0d17a] sm:inline">Championship Stage</span>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            title="Download Knockouts & Final chart as PNG"
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 text-[11px] font-bold text-white transition hover:bg-white/20 disabled:opacity-60"
          >
            {downloading ? (
              <LuLoaderCircle className="h-3 w-3 animate-spin" aria-hidden="true" />
            ) : (
              <LuDownload className="h-3 w-3 text-[#f0d17a]" aria-hidden="true" />
            )}
            <span>Download</span>
          </button>
        </div>
      </div>

      <div className="overflow-x-auto bg-gradient-to-br from-amber-50/35 via-white to-slate-50/50 p-4 sm:p-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex min-w-max items-stretch gap-8">
          {semis.length > 0 && (
            <div className="flex flex-col">
              <p className="mb-3 text-center text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                Semi-finals
              </p>
              <div className="flex flex-1 flex-col justify-around gap-5">
                {semis.map((m, idx) => (
                  <div key={m.fixtureId} className="relative flex flex-1 items-center">
                    <MatchNode match={m} byId={byId} myTeamName={myTeamName} />
                    {finals.length > 0 && (
                      <div className="pointer-events-none relative -mr-8 h-full w-8" aria-hidden="true">
                        <span className="absolute left-0 top-1/2 h-[2px] w-4 -translate-y-1/2 bg-[#d4af57]/80" />
                        {semis.length >= 2 && (
                          <span
                            className={`absolute left-4 w-[2px] bg-[#d4af57]/80 ${
                              idx % 2 === 0 ? "top-1/2 -bottom-2.5" : "-top-2.5 bottom-1/2"
                            }`}
                          />
                        )}
                        {idx % 2 === 0 && (
                          <span className="absolute left-4 top-[calc(100%+9px)] h-[2px] w-4 bg-[#d4af57]/80" />
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {(finals.length > 0 || thirds.length > 0) && (
            <div className="flex flex-col justify-center gap-6">
              {finals.length > 0 && (
                <div>
                  <p className="mb-3 text-center text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#9a690a]">
                    Grand Final
                  </p>
                  <div className="space-y-3">
                    {finals.map((m) => (
                      <MatchNode key={m.fixtureId} match={m} byId={byId} myTeamName={myTeamName} isFinal />
                    ))}
                  </div>
                </div>
              )}
              {thirds.length > 0 && (
                <div>
                  <p className="mb-2 text-center text-[10px] font-extrabold uppercase tracking-[0.16em] text-slate-400">
                    3rd Place Match
                  </p>
                  <div className="space-y-3">
                    {thirds.map((m) => (
                      <MatchNode key={m.fixtureId} match={m} byId={byId} myTeamName={myTeamName} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** Full digital bracket view for any tournament. */
export default function TournamentBracketView({ tournament, myTeamName = "" }) {
  const [filter, setFilter] = useState("all");

  const fixtures = useMemo(() => (tournament && Array.isArray(tournament.fixtures) ? tournament.fixtures : []), [tournament]);
  const byId = useMemo(() => Object.fromEntries(fixtures.map((f) => [Number(f.fixtureId), f])), [fixtures]);

  const groups = useMemo(() => {
    const map = new Map();
    for (const f of fixtures) {
      if (f.stage !== "group" || !f.group) continue;
      if (!map.has(f.group)) map.set(f.group, []);
      map.get(f.group).push(f);
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [fixtures]);

  const hasKnockouts = fixtures.some((f) => f.stage !== "group");

  if (!tournament) return null;
  if (fixtures.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
        <p className="text-sm font-bold text-[#0b1f3a]">Schedule not published yet</p>
        <p className="mt-1 text-xs text-slate-500">Once the host saves the tournament schedule, the group chart will appear here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Compact poster header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-[0_1px_2px_rgba(11,31,58,0.03)] sm:px-5">
        <div className="min-w-0">
          <h2 className="truncate font-display text-xl font-bold uppercase tracking-wide text-[#0b1f3a] sm:text-2xl">
            {tournament.name}
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-medium text-slate-500">
            {tournament.startDate && (
              <span className="inline-flex items-center gap-1">
                <LuCalendar className="h-3.5 w-3.5 text-[#b8922f]" aria-hidden="true" />
                {shortDate(tournament.startDate)}
                {tournament.endDate && tournament.endDate !== tournament.startDate ? ` – ${shortDate(tournament.endDate)}` : ""}
              </span>
            )}
            {tournament.venue && (
              <span className="inline-flex items-center gap-1">
                <LuMapPin className="h-3.5 w-3.5 text-[#b8922f]" aria-hidden="true" />
                {tournament.venue}
              </span>
            )}
          </p>
        </div>

        {/* Group filter tabs */}
        <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${
              filter === "all" ? "bg-[#0b1f3a] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            All
          </button>
          {groups.map(([g]) => (
            <button
              key={g}
              type="button"
              onClick={() => setFilter(g)}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                filter === g ? "bg-[#0b1f3a] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Group {g}
            </button>
          ))}
          {hasKnockouts && (
            <button
              type="button"
              onClick={() => setFilter("ko")}
              className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold transition ${
                filter === "ko" ? "bg-[#0b1f3a] text-[#f0d17a]" : "bg-amber-50 text-amber-800 hover:bg-amber-100"
              }`}
            >
              Knockouts
            </button>
          )}
        </div>
      </div>

      {/* Group Charts */}
      <div className="space-y-5">
        {groups
          .filter(([g]) => filter === "all" || filter === g)
          .map(([g, list]) => (
            <GroupBracketChart
              key={g}
              tournament={tournament}
              groupName={g}
              fixtures={list}
              byId={byId}
              myTeamName={myTeamName}
            />
          ))}

        {hasKnockouts && (filter === "all" || filter === "ko") && (
          <KnockoutBracket tournament={tournament} fixtures={fixtures} byId={byId} myTeamName={myTeamName} />
        )}
      </div>
    </div>
  );
}
