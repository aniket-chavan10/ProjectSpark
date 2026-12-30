import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { LuMoon, LuSun, LuTv, LuX } from "react-icons/lu";
import scoringApi from "../../api/scoringApi";
import tournamentApi from "../../api/tournamentApi1";
import { SparkMark } from "../../components/layout/AppShell";
import { Alert, Button, Spinner, Stepper } from "../../components/ui/kit";
import { findStreamForDate, formatShortDate, toDateInput, todayIso } from "../../components/AdminDashboard/Organizer/StreamLinksDialog";
import MatchDetailsStep from "./MatchDetailsStep";
import ScoringDashboard from "./ScoringDashboard";
import TossStep from "./TossStep";

const STEPS = [
  { id: "details", label: "Squads" },
  { id: "toss", label: "Toss" },
  { id: "scoring", label: "Scoring" },
];

/**
 * /match/:fixtureId  (opens in its own tab from the schedule)
 * Squads -> toss -> scoring console. A match that already had its toss goes straight to scoring.
 */
export default function MatchRoom() {
  const { fixtureId } = useParams();
  const navigate = useNavigate();
  const [step, setStep] = useState(null);
  const [details, setDetails] = useState(null);
  const [liveMatchId, setLiveMatchId] = useState(null);
  const [scoreboard, setScoreboard] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [busy, setBusy] = useState(false);
  const [tossError, setTossError] = useState("");
  const [streams, setStreams] = useState([]);
  const [missingStreamDate, setMissingStreamDate] = useState("");
  const [streamUrl, setStreamUrl] = useState("");
  const [streamLabel, setStreamLabel] = useState("");
  const [streamError, setStreamError] = useState("");
  const [savingStream, setSavingStream] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("matchSetupTheme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  const toggleTheme = () => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        localStorage.setItem("matchSetupTheme", next);
      } catch {}
      return next;
    });
  };
  const isDark = theme === "dark";

  const enterScoring = useCallback(async (matchId) => {
    const sb = await scoringApi.getScoreboard(matchId);
    setLiveMatchId(matchId);
    setScoreboard(sb);
    setStep("scoring");
  }, []);

  const load = useCallback(async () => {
    setLoadError("");
    try {
      const d = await scoringApi.getMatchDetails(fixtureId);
      setDetails(d);
      if (d.match.match_id) {
        setMissingStreamDate("");
        await enterScoring(d.match.match_id); // the toss is done: carry on scoring
      } else {
        const matchDate = toDateInput(d.match.match_date_str || d.match.match_date) || todayIso();
        let existing = [];
        try {
          existing = await tournamentApi.getTournamentStreams(d.match.tournament_id);
        } catch {
          existing = [];
        }
        setStreams(existing);
        setMissingStreamDate(findStreamForDate(existing, matchDate) ? "" : matchDate);
        setStep("details");
      }
    } catch (e) {
      setLoadError(e.message);
    }
  }, [fixtureId, enterScoring]);

  const saveRequiredStream = async (e) => {
    e.preventDefault();
    if (!details?.match?.tournament_id || !missingStreamDate) return;
    setStreamError("");
    if (!streamUrl.trim()) {
      setStreamError(`Please enter the YouTube live link for ${formatShortDate(missingStreamDate)}.`);
      return;
    }
    setSavingStream(true);
    try {
      const existing = Array.isArray(streams) ? streams : [];
      const matchIdx = existing.findIndex((s) => toDateInput(s.streamDate) === missingStreamDate);
      let payload;
      if (matchIdx >= 0) {
        payload = existing.map((s, i) =>
          i === matchIdx ? { ...s, youtubeUrl: streamUrl.trim(), label: streamLabel.trim() || s.label || "" } : s
        );
      } else {
        const maxDay = existing.reduce((m, s) => Math.max(m, Number(s.dayNumber) || 0), 0);
        const dayNumber = Math.min(maxDay + 1, 14);
        payload = [
          ...existing,
          { dayNumber, streamDate: missingStreamDate, label: streamLabel.trim() || "", youtubeUrl: streamUrl.trim() },
        ];
      }
      const saved = await tournamentApi.saveTournamentStreams(details.match.tournament_id, payload);
      setStreams(saved);
      setMissingStreamDate("");
      setStreamUrl("");
      setStreamLabel("");
    } catch (err) {
      setStreamError(err.response?.data?.error || err.response?.data?.message || err.message || "Could not save YouTube link.");
    } finally {
      setSavingStream(false);
    }
  };

  useEffect(() => {
    load();
  }, [load]);

  const confirmToss = async (toss) => {
    setBusy(true);
    setTossError("");
    try {
      const res = await scoringApi.setToss(fixtureId, toss);
      await enterScoring(res.matchId);
    } catch (e) {
      setTossError(e.message);
      if (e.status === 409) load(); // already recorded: pick up from where it is
    } finally {
      setBusy(false);
    }
  };

  const exit = () => {
    window.close();
    setTimeout(() => navigate("/admin-dashboard"), 150);
  };

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stadium p-6">
        <div className="w-full max-w-md overflow-hidden rounded-3xl bg-white p-8 text-center shadow-pop">
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-wide text-ink-950">Could not open this match</h1>
          <div className="mt-4 text-left">
            <Alert tone="error">{loadError}</Alert>
          </div>
          <div className="mt-6 flex justify-center gap-3">
            <Button onClick={load}>Try again</Button>
            <Button variant="secondary" onClick={exit}>
              Close
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!step)
    return (
      <div className="flex min-h-screen items-center justify-center bg-stadium text-ink-200">
        <Spinner label="Opening the match…" className="!text-ink-200" />
      </div>
    );

  if (step === "scoring") return <ScoringDashboard matchId={liveMatchId} initial={scoreboard} onExit={exit} />;

  const isSetupStep = step === "details" || step === "toss";
  const useLightShell = isSetupStep && !isDark;

  return (
    <div className={useLightShell ? "min-h-screen bg-slate-50 text-slate-900" : "min-h-screen bg-stadium text-white"}>
      {!useLightShell && (
        <div className="pointer-events-none fixed inset-0 bg-grid-faint [background-size:56px_56px] [mask-image:linear-gradient(to_bottom,black,transparent_70%)]" aria-hidden="true" />
      )}
      <header
        className={
          useLightShell
            ? "sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur"
            : "sticky top-0 z-30 border-b border-white/10 bg-ink-950/85 backdrop-blur-xl"
        }
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-4 sm:gap-4 sm:px-6">
          <SparkMark size={34} />
          <div className="min-w-0 flex-1">
            <p className={`text-[10px] font-extrabold uppercase tracking-[0.22em] ${useLightShell ? "text-orange-600" : "text-spark-400"}`}>
              Match set-up
            </p>
            <p className={`truncate font-display text-lg font-extrabold uppercase tracking-wide sm:text-xl ${useLightShell ? "text-slate-950" : "text-white"}`}>
              {details.team1 && details.team2 ? (
                <>
                  {details.team1.team_name} <span className={useLightShell ? "text-slate-400" : "text-ink-400"}>v</span> {details.team2.team_name}
                </>
              ) : (
                "Match"
              )}
            </p>
          </div>
          <div
            className={
              useLightShell
                ? "hidden rounded-xl bg-slate-900 px-3.5 py-1.5 shadow-sm md:block"
                : "hidden rounded-2xl bg-white/[0.05] px-4 py-2 ring-1 ring-inset ring-white/10 md:block"
            }
          >
            <Stepper steps={STEPS} current={step} />
          </div>
          {isSetupStep && (
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
              title={isDark ? "Light mode" : "Dark mode"}
              className={
                useLightShell
                  ? "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                  : "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-300 ring-1 ring-inset ring-white/15 transition hover:bg-white/15"
              }
            >
              {isDark ? <LuSun className="h-4 w-4" aria-hidden="true" /> : <LuMoon className="h-4 w-4" aria-hidden="true" />}
            </button>
          )}
          <button
            type="button"
            onClick={exit}
            aria-label="Close"
            className={
              useLightShell
                ? "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
                : "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white ring-1 ring-inset ring-white/15 hover:bg-white/15"
            }
          >
            <LuX className="h-5 w-5" />
          </button>
        </div>
      </header>
      <main className="relative w-full px-4 py-6 sm:px-6 xl:px-10">
        {missingStreamDate ? (
          <div className="mx-auto max-w-lg overflow-hidden rounded-3xl bg-white p-6 text-ink-950 shadow-pop sm:p-8">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-600 text-white">
                <LuTv className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-red-600">Step required</p>
                <h1 className="font-display text-2xl font-extrabold uppercase tracking-wide text-ink-950">
                  Add YouTube live link
                </h1>
              </div>
            </div>
            <p className="mt-3 text-sm text-ink-600">
              Before starting this match for <strong>{details?.match?.tournament_name || "the tournament"}</strong> on{" "}
              <strong>{formatShortDate(missingStreamDate)}</strong>, add that day&apos;s YouTube live link so fans can watch.
            </p>
            <form onSubmit={saveRequiredStream} className="mt-5 space-y-4">
              {streamError && <Alert tone="error">{streamError}</Alert>}
              <div>
                <label htmlFor="mr-yt-url" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-600">
                  YouTube link for {formatShortDate(missingStreamDate)}
                </label>
                <input
                  id="mr-yt-url"
                  type="url"
                  required
                  autoFocus
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  placeholder="https://youtube.com/live/..."
                  className="block h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>
              <div>
                <label htmlFor="mr-yt-label" className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-ink-600">
                  Optional label
                </label>
                <input
                  id="mr-yt-label"
                  type="text"
                  maxLength={60}
                  value={streamLabel}
                  onChange={(e) => setStreamLabel(e.target.value)}
                  placeholder="e.g. Day 1 · Group stage"
                  className="block h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/20"
                />
              </div>
              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={exit}>
                  Cancel
                </Button>
                <Button type="submit" busy={savingStream}>
                  Save link &amp; continue
                </Button>
              </div>
            </form>
          </div>
        ) : (
          <div key={step} className="animate-fade-up">
            {step === "details" && <MatchDetailsStep details={details} onNext={() => setStep("toss")} theme={theme} />}
            {step === "toss" && <TossStep details={details} onBack={() => setStep("details")} onConfirm={confirmToss} busy={busy} error={tossError} theme={theme} />}
          </div>
        )}
      </main>
    </div>
  );
}
