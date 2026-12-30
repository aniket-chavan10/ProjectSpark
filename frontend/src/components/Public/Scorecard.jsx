import { Link } from "react-router-dom";
import MonthlyStarBadge from "./MonthlyStarBadge";
import { TeamName } from "./ui";

// Crisp, mobile-friendly cricket scorecard (ESPNcricinfo / Cricbuzz style).
export default function Scorecard({ innings }) {
  if (!innings || !innings.length) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-200 bg-white px-4 py-8 text-center text-sm text-ink-500">
        No scorecard available yet.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {innings.map((inn) => {
        const started =
          (inn.batting && inn.batting.length > 0) ||
          (inn.bowling && inn.bowling.length > 0) ||
          (Number(inn.runs) || 0) > 0 ||
          (Number(inn.wickets) || 0) > 0 ||
          (inn.overs && inn.overs !== "0.0");

        return (
          <section key={inn.inningId} aria-label={`${inn.teamName} innings`} className="overflow-hidden rounded-2xl border border-ink-200 bg-white shadow-card">
            {/* Innings header bar */}
            <div className="flex items-center justify-between gap-3 bg-ink-950 px-4 py-3 text-white sm:px-5">
              <div className="min-w-0">
                <h3 className="truncate font-display text-lg font-extrabold uppercase tracking-wide sm:text-xl">
                  <TeamName name={inn.teamName} />
                </h3>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-300">
                  {inn.inningsNumber === 1 ? "1st Innings" : inn.inningsNumber === 2 ? "2nd Innings" : `Innings ${inn.inningsNumber}`}
                </p>
              </div>
              {started ? (
                <div className="shrink-0 text-right tabular-nums">
                  <span className="font-display text-2xl font-extrabold leading-none sm:text-3xl">
                    {inn.runs}/{inn.wickets}
                  </span>
                  <span className="ml-1.5 text-xs font-semibold text-ink-300 sm:text-sm">({inn.overs} ov)</span>
                </div>
              ) : (
                <span className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-ink-200">
                  Yet to bat
                </span>
              )}
            </div>

            {!started ? (
              <div className="px-4 py-5 text-sm text-ink-500 sm:px-5">
                {inn.didNotBat && inn.didNotBat.length > 0 ? (
                  <>
                    <span className="font-bold text-ink-700">Squad:</span> {inn.didNotBat.map((p) => p.name).join(", ")}
                  </>
                ) : (
                  "Innings has not started yet."
                )}
              </div>
            ) : (
              <div>
                {/* Batting table */}
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-ink-100">
                    <thead className="bg-ink-50 text-[11px] font-bold uppercase tracking-wider text-ink-500">
                      <tr>
                        <th className="whitespace-nowrap px-3.5 py-2.5 text-left sm:px-5">Batter</th>
                        <th className="hidden whitespace-nowrap px-3 py-2.5 text-left sm:table-cell">Dismissal</th>
                        <th className="whitespace-nowrap px-2 py-2.5 text-right sm:px-3">R</th>
                        <th className="whitespace-nowrap px-2 py-2.5 text-right sm:px-3">B</th>
                        <th className="whitespace-nowrap px-2 py-2.5 text-right sm:px-3">4s</th>
                        <th className="whitespace-nowrap px-2 py-2.5 text-right sm:px-3">6s</th>
                        <th className="whitespace-nowrap px-3 py-2.5 text-right sm:px-5">SR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-ink-100 text-xs sm:text-sm">
                      {inn.batting.map((b) => {
                        const notOut = /^not out/i.test(String(b.howOut || ""));
                        return (
                          <tr key={b.playerId} className="hover:bg-ink-50/70">
                            <td className="min-w-[140px] max-w-[190px] px-3.5 py-2.5 sm:max-w-none sm:px-5">
                              <Link
                                to={`/players/${b.playerId}`}
                                className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-bold text-ink-950 hover:text-spark-700 hover:underline"
                              >
                                <span className="truncate">{b.name}</span>
                                <MonthlyStarBadge playerId={b.playerId} compact />
                              </Link>
                              {/* On mobile, show dismissal neatly beneath the batter name so columns never wrap */}
                              {b.howOut && (
                                <span className={`mt-0.5 block truncate text-[11px] sm:hidden ${notOut ? "font-semibold text-emerald-700" : "text-ink-500"}`}>
                                  {b.howOut}
                                </span>
                              )}
                            </td>
                            <td className={`hidden whitespace-nowrap px-3 py-2.5 sm:table-cell ${notOut ? "font-semibold text-emerald-700" : "text-ink-500"}`}>
                              {b.howOut || ""}
                            </td>
                            <td className="whitespace-nowrap px-2 py-2.5 text-right font-bold tabular-nums text-ink-950 sm:px-3">{b.runs}</td>
                            <td className="whitespace-nowrap px-2 py-2.5 text-right tabular-nums text-ink-600 sm:px-3">{b.balls}</td>
                            <td className="whitespace-nowrap px-2 py-2.5 text-right tabular-nums text-ink-600 sm:px-3">{b.fours}</td>
                            <td className="whitespace-nowrap px-2 py-2.5 text-right tabular-nums text-ink-600 sm:px-3">{b.sixes}</td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-ink-600 sm:px-5">{b.strikeRate}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Extras & Did not bat */}
                <div className="space-y-1.5 border-t border-ink-100 bg-ink-50/50 px-3.5 py-3 text-xs text-ink-600 sm:px-5 sm:text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      <span className="font-bold text-ink-800">Extras:</span> {inn.extras.total}{" "}
                      <span className="text-ink-500">
                        (wd {inn.extras.wides}, nb {inn.extras.noBalls}, b {inn.extras.byes}, lb {inn.extras.legByes})
                      </span>
                    </span>
                    <span className="font-bold tabular-nums text-ink-900">
                      Total: {inn.runs}/{inn.wickets} ({inn.overs} ov)
                    </span>
                  </div>
                  {inn.didNotBat && inn.didNotBat.length > 0 && (
                    <p className="leading-relaxed">
                      <span className="font-bold text-ink-800">{inn.status === "completed" ? "Did not bat:" : "Yet to bat:"}</span>{" "}
                      {inn.didNotBat.map((p) => p.name).join(", ")}
                    </p>
                  )}
                </div>

                {/* Bowling table */}
                {inn.bowling && inn.bowling.length > 0 && (
                  <div className="overflow-x-auto border-t border-ink-200">
                    <table className="min-w-full divide-y divide-ink-100">
                      <thead className="bg-ink-50 text-[11px] font-bold uppercase tracking-wider text-ink-500">
                        <tr>
                          <th className="whitespace-nowrap px-3.5 py-2.5 text-left sm:px-5">Bowler</th>
                          <th className="whitespace-nowrap px-2 py-2.5 text-right sm:px-3">O</th>
                          <th className="whitespace-nowrap px-2 py-2.5 text-right sm:px-3">M</th>
                          <th className="whitespace-nowrap px-2 py-2.5 text-right sm:px-3">R</th>
                          <th className="whitespace-nowrap px-2 py-2.5 text-right sm:px-3">W</th>
                          <th className="whitespace-nowrap px-3 py-2.5 text-right sm:px-5">Econ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-ink-100 text-xs sm:text-sm">
                        {inn.bowling.map((b) => (
                          <tr key={b.playerId} className="hover:bg-ink-50/70">
                            <td className="min-w-[140px] max-w-[190px] px-3.5 py-2.5 sm:max-w-none sm:px-5">
                              <Link
                                to={`/players/${b.playerId}`}
                                className="inline-flex min-w-0 max-w-full items-center gap-1.5 font-bold text-ink-950 hover:text-spark-700 hover:underline"
                              >
                                <span className="truncate">{b.name}</span>
                                <MonthlyStarBadge playerId={b.playerId} compact />
                              </Link>
                            </td>
                            <td className="whitespace-nowrap px-2 py-2.5 text-right tabular-nums text-ink-600 sm:px-3">{b.overs}</td>
                            <td className="whitespace-nowrap px-2 py-2.5 text-right tabular-nums text-ink-600 sm:px-3">{b.maidens}</td>
                            <td className="whitespace-nowrap px-2 py-2.5 text-right tabular-nums text-ink-600 sm:px-3">{b.runs}</td>
                            <td className="whitespace-nowrap px-2 py-2.5 text-right font-bold tabular-nums text-ink-950 sm:px-3">{b.wickets}</td>
                            <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums text-ink-600 sm:px-5">{b.economy}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Fall of wickets */}
                {inn.fallOfWickets && inn.fallOfWickets.length > 0 && (
                  <div className="border-t border-ink-100 px-3.5 py-3 text-xs leading-relaxed text-ink-600 sm:px-5 sm:text-sm">
                    <span className="font-bold text-ink-800">Fall of wickets:</span>{" "}
                    {inn.fallOfWickets.map((f) => `${f.wicketNumber}-${f.score} (${f.playerName}, ${f.over} ov)`).join(" · ")}
                  </div>
                )}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
