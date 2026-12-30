import React, { useEffect, useMemo, useState } from "react";
import { LuArrowLeft, LuAward, LuCalendarDays, LuMapPin, LuPencilRuler, LuPlay, LuRadio, LuRepeat, LuTv } from "react-icons/lu";
import TournamentList from "./TournamentList";
import TeamsStep from "./TeamsStep";
import GroupsStep from "./GroupsStep";
import ReplaceTeamDialog from "./ReplaceTeamDialog";
import BowlingLimitDialog from "./BowlingLimitDialog";
import PlayerOfMatchModal from "./PlayerOfMatchModal";
import StreamLinksDialog, { findStreamForDate, formatShortDate, toDateInput, todayIso } from "./StreamLinksDialog";
import ScheduleBuilder from "../Schedule/ScheduleBuilder";
import ScheduleView from "../Schedule/ScheduleView";
import Standings from "../Schedule/Standings";
import api from "../../../api/tournamentApi1";
import { Alert, Badge, Button, Spinner, Stepper } from "../../ui/kit";
import { btn } from "../../ui/classes";

const STEPS = [
  { id: 1, label: "Tournaments" },
  { id: 2, label: "Teams" },
  { id: 3, label: "Groups" },
  { id: 4, label: "Schedule" },
  { id: 5, label: "Matches" },
];

const HEADLINES = {
  1: ["Your tournaments", "Pick the tournament you want to run."],
  2: ["Registered teams", "Check who has applied before you make the groups."],
  3: ["Groups", "Divide the teams into groups. Every group plays a mini league that ends with a group final."],
  4: ["Schedule", "Plan the days, set the first-round pairs and let Spark fit the matches in."],
  5: ["Matches", "Start a match to open the scorer. Everything the scorer needs opens in its own tab."],
};

const formatRange = (start, end) => {
  if (!start) return "";
  const opts = { day: "numeric", month: "short" };
  const s = new Date(start).toLocaleDateString("en-IN", opts);
  const e = end ? new Date(end).toLocaleDateString("en-IN", { ...opts, year: "numeric" }) : "";
  return e ? `${s} – ${e}` : s;
};

const messageOf = (err, fallback) => (err && (err.response?.data?.error || err.response?.data?.message || err.error || err.message)) || fallback;

export default function OrganizerFlow({ initial = null, onConsumed }) {
  const [step, setStep] = useState(1);
  const [selectedTournamentId, setSelectedTournamentId] = useState(null);

  const [tournaments, setTournaments] = useState([]);
  const [tournamentsLoaded, setTournamentsLoaded] = useState(false);
  const [appliedTeams, setAppliedTeams] = useState([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(null);
  const [scheduledMatches, setScheduledMatches] = useState([]);
  const [error, setError] = useState("");
  const [replacing, setReplacing] = useState(null); // null | { team } : the "replace a team" dialog
  const [bowlingFor, setBowlingFor] = useState(null); // null | match object
  const [potmFor, setPotmFor] = useState(null); // null | completed match object
  const [streams, setStreams] = useState([]);
  const [streamsLoaded, setStreamsLoaded] = useState(false);
  const [showStreams, setShowStreams] = useState(false);
  const [streamPrompt, setStreamPrompt] = useState(null); // null | { date, match }
  const [notice, setNotice] = useState("");

  const selected = useMemo(() => tournaments.find((t) => String(t.tournament_id || t.id) === String(selectedTournamentId)), [tournaments, selectedTournamentId]);
  const started = !!Number(progress?.matches_started);
  const hostLocked = !!selected?.is_locked;

  // Furthest step that makes sense for this tournament
  const reachable = useMemo(() => {
    if (!selectedTournamentId) return 1;
    if (Number(progress?.schedule_created)) return 5;
    if (Number(progress?.groups_created)) return 4;
    if (Number(progress?.teams_created)) return 3;
    return 2;
  }, [selectedTournamentId, progress]);

  /* ------------------------------ data ------------------------------ */

  const fetchProgress = async (tournamentId) => {
    try {
      let result = await api.getTournamentProgress(tournamentId);
      if (Array.isArray(result)) result = result[0] || {};
      setProgress(result);
      if (Number(result?.matches_started) || Number(result?.schedule_created)) setStep(5);
      else if (Number(result?.groups_created)) setStep(3);
      else if (Number(result?.teams_created)) setStep(2);
      else setStep(2);
    } catch {
      setProgress(null);
      setStep(2);
    }
  };

  const updateProgressStep = async (key, value = true) => {
    if (!selectedTournamentId) return;
    try {
      setProgress(await api.updateTournamentProgress(selectedTournamentId, { [key]: value }));
    } catch {
      /* the screen still works; the progress marker just is not saved */
    }
  };

  const fetchTournaments = async () => {
    setLoading(true);
    try {
      const res = await api.getTournamentsByOrganizer();
      setTournaments(Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []);
    } catch {
      setError("Could not load your tournaments.");
    }
    setTournamentsLoaded(true);
    setLoading(false);
  };

  const fetchAppliedTeams = async (tournamentId) => {
    if (!tournamentId) return;
    setLoading(true);
    try {
      const res = await api.getAppliedTeams(tournamentId);
      setAppliedTeams(Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : []);
    } catch {
      setAppliedTeams([]);
      setError("Could not load the registered teams.");
    }
    setLoading(false);
  };

  const fetchScheduledMatches = async () => {
    if (!selectedTournamentId) return;
    setLoading(true);
    try {
      const res = await api.getScheduledMatches(selectedTournamentId);
      setScheduledMatches(Array.isArray(res) ? res : res?.matches || []);
    } catch {
      setScheduledMatches([]);
      setError("Could not load the scheduled matches.");
    }
    setLoading(false);
  };

  const fetchStreams = async (tournamentId) => {
    const id = tournamentId || selectedTournamentId;
    if (!id) return [];
    try {
      const list = await api.getTournamentStreams(id);
      setStreams(Array.isArray(list) ? list : []);
      setStreamsLoaded(true);
      return Array.isArray(list) ? list : [];
    } catch {
      setStreams([]);
      setStreamsLoaded(true);
      return [];
    }
  };

  useEffect(() => {
    fetchTournaments();
  }, []);

  useEffect(() => {
    if (step === 5 && selectedTournamentId) {
      fetchScheduledMatches();
      fetchStreams(selectedTournamentId);
    }
  }, [step, selectedTournamentId]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------------ actions ------------------------------ */

  const open = async (tournamentId) => {
    setError("");
    setSelectedTournamentId(tournamentId);
    await fetchAppliedTeams(tournamentId);
    await fetchProgress(tournamentId);
  };

  // the dashboard can open straight into one tournament (and a step, e.g. the Teams step to replace a team)
  useEffect(() => {
    if (!initial || !tournamentsLoaded) return;
    let alive = true;
    (async () => {
      await open(initial.id);
      if (alive && initial.step) setStep(initial.step);
      if (onConsumed) onConsumed();
    })();
    return () => {
      alive = false;
    };
  }, [initial, tournamentsLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const onTournamentCreated = async (newTournamentId) => {
    if (!newTournamentId) return;
    setSelectedTournamentId(newTournamentId);
    await fetchAppliedTeams(newTournamentId);
    await fetchProgress(newTournamentId);
    setStep(2);
  };

  const goToGroups = async () => {
    await updateProgressStep("teams_created");
    await fetchAppliedTeams(selectedTournamentId);
    setStep(3);
  };

  const saveGroups = async (assignments) => {
    try {
      await api.assignTournamentGroups(selectedTournamentId, assignments);
    } catch (err) {
      throw new Error(messageOf(err, "Could not save the groups."));
    }
    await updateProgressStep("groups_created");
    await fetchAppliedTeams(selectedTournamentId);
    setStep(4);
  };

  const onTeamReplaced = async (result) => {
    setReplacing(null);
    setNotice(`${result.inTeam.name} now plays in place of ${result.outTeam.name}.`);
    await fetchAppliedTeams(selectedTournamentId);
    if (step === 5) await fetchScheduledMatches();
  };

  const onScheduleSaved = async () => {
    await fetchProgress(selectedTournamentId);
    setStep(5);
  };

  // The match opens in its own tab: squads, toss, then the scoring console.
  // Require a YouTube live link for that match's day before allowing the organizer to start it.
  const launchMatchTab = async (match) => {
    window.open(`/match/${match.id}`, "_blank");
    if (match.status === "scheduled") await updateProgressStep("matches_started");
  };

  const openMatch = async (match) => {
    if (match.status === "scheduled") {
      const matchDate = toDateInput(match.match_date_str || match.match_date) || todayIso();
      const currentStreams = streamsLoaded ? streams : await fetchStreams(selectedTournamentId);
      if (!findStreamForDate(currentStreams, matchDate)) {
        setStreamPrompt({ date: matchDate, match });
        setShowStreams(true);
        return;
      }
    }
    await launchMatchTab(match);
  };

  const nextScheduledMissingStream = useMemo(() => {
    if (!streamsLoaded) return null;
    const today = todayIso();
    const upcoming = scheduledMatches.filter((m) => m.status === "scheduled" && m.team1_id && m.team2_id);
    const todayMatch = upcoming.find((m) => toDateInput(m.match_date_str || m.match_date) === today);
    const target = todayMatch || upcoming[0];
    if (!target) return null;
    const d = toDateInput(target.match_date_str || target.match_date) || today;
    return findStreamForDate(streams, d) ? null : { date: d, match: target };
  }, [scheduledMatches, streams, streamsLoaded]);

  const bowlingBtn = (match) => {
    if (hostLocked || match.status === "completed") return null;
    const custom = match.max_overs_per_bowler != null;
    const text = custom
      ? match.max_bowlers_at_max
        ? `${match.max_overs_per_bowler}ov×${match.max_bowlers_at_max}`
        : `Max ${match.max_overs_per_bowler}ov`
      : "Rule";
    return (
      <button
        type="button"
        title={match.status === "scheduled" ? "Set overs and bowling rule for this match" : "Set bowling limit for this match"}
        onClick={() => setBowlingFor(match)}
        className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:border-[#0b1f3a]/35 hover:bg-slate-50 hover:text-[#0b1f3a]"
      >
        {text}
      </button>
    );
  };

  const startAction = (match) =>
    match.status === "scheduled" && match.team1_id && match.team2_id ? (
      <div className="flex items-center gap-1.5">
        {bowlingBtn(match)}
        <button
          type="button"
          onClick={() => openMatch(match)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#0b1f3a] px-3 text-xs font-bold text-white shadow-sm transition hover:bg-[#132f57]"
        >
          <LuPlay className="h-3 w-3 fill-current text-[#f0d17a]" aria-hidden="true" />
          Start
        </button>
      </div>
    ) : match.status === "completed" ? (
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        {match.match_id && !hostLocked && (
          <button
            type="button"
            title={match.potm_name ? `Player of the Match: ${match.potm_name} (click to change)` : "Select Player of the Match"}
            onClick={() => setPotmFor(match)}
            className={`inline-flex h-8 max-w-[140px] items-center gap-1 rounded-lg border px-2.5 text-xs font-bold transition ${
              match.potm_name
                ? "border-[#d4af57]/50 bg-amber-50/70 text-[#7c5c12] hover:bg-amber-100/70"
                : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            <LuAward className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{match.potm_name || "POTM"}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => openMatch(match)}
          title="Open the match"
          className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
        >
          {match.winner_team_name ? `${match.winner_team_name} won` : "Tied"}
        </button>
      </div>
    ) : match.status === "live" ? (
      <div className="flex items-center gap-1.5">
        {bowlingBtn(match)}
        <button
          type="button"
          onClick={() => openMatch(match)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-bold text-white shadow-sm transition hover:bg-red-700"
        >
          <LuRadio className="h-3.5 w-3.5" aria-hidden="true" />
          Live · Score
        </button>
      </div>
    ) : (
      bowlingBtn(match)
    );

  const counts = useMemo(() => {
    const c = { scheduled: 0, live: 0, completed: 0 };
    scheduledMatches.forEach((m) => {
      c[m.status] = (c[m.status] || 0) + 1;
    });
    return c;
  }, [scheduledMatches]);

  /* ------------------------------ render ------------------------------ */

  const [title, subtitle] = HEADLINES[step];

  return (
    <div className="space-y-6">
      {selected && step > 1 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_4px_rgba(11,31,58,0.05)]">
          {/* Sleek royal navy top band */}
          <div className="bg-gradient-to-r from-[#0b1f3a] via-[#10294d] to-[#0b1f3a] px-4 py-4 text-white sm:px-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="mb-1.5 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#f0d17a] transition hover:text-white"
                >
                  <LuArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> All tournaments
                </button>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="truncate font-display text-2xl font-bold uppercase tracking-wide text-white sm:text-[28px]">
                    {selected.name || "Your tournament"}
                  </h2>
                  {hostLocked ? (
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-300 ring-1 ring-white/15">
                      Locked
                    </span>
                  ) : started ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-red-600/90 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                      <span className="h-1.5 w-1.5 rounded-full bg-white" aria-hidden="true" />
                      Matches live
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#d4af57]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#f0d17a] ring-1 ring-[#d4af57]/40">
                      Set-up
                    </span>
                  )}
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <LuCalendarDays className="h-3.5 w-3.5 text-[#f0d17a]" aria-hidden="true" />
                    {formatRange(selected.start_date, selected.end_date)}
                  </span>
                  {selected.venue && (
                    <span className="inline-flex items-center gap-1.5">
                      <LuMapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                      {selected.venue}
                    </span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowStreams(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  <LuTv className="h-3.5 w-3.5 text-[#f0d17a]" aria-hidden="true" />
                  YouTube links
                </button>
                <button
                  type="button"
                  disabled={hostLocked}
                  onClick={() => setReplacing({ team: null })}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <LuRepeat className="h-3.5 w-3.5 text-[#f0d17a]" aria-hidden="true" />
                  Replace team
                </button>
              </div>
            </div>
          </div>

          {/* Crisp light-mode Stepper bar */}
          <div className="overflow-x-auto bg-white px-4 py-2.5 sm:px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Stepper steps={STEPS} current={step} onSelect={(id) => id <= reachable && setStep(id)} />
          </div>
        </section>
      )}

      <div>
        <h1 className="font-display text-2xl font-bold uppercase tracking-wide text-[#0b1f3a] sm:text-3xl">{title}</h1>
        <p className="mt-0.5 max-w-2xl text-sm text-slate-500">{subtitle}</p>
      </div>

      {hostLocked && step > 1 && (
        <Alert tone="warn" title="Read-only tournament">
          This tournament is more than 2 days past its reserved dates, so changes are disabled.
        </Alert>
      )}
      {error && (
        <Alert tone="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert tone="success" onClose={() => setNotice("")}>
          {notice}
        </Alert>
      )}
      {loading && step !== 4 && step !== 1 && <Spinner label="Loading…" className="!py-4" />}

      {step === 1 && <TournamentList loaded={tournamentsLoaded} tournaments={tournaments} onViewTeams={open} onRefresh={fetchTournaments} onTournamentCreated={onTournamentCreated} />}

      {step === 2 && <TeamsStep teams={appliedTeams} onContinue={goToGroups} onReplace={(team) => setReplacing({ team })} />}

      {step === 3 && <GroupsStep teams={appliedTeams} locked={started || hostLocked} onSave={saveGroups} onContinue={() => setStep(4)} />}

      {step === 4 && selectedTournamentId && <ScheduleBuilder tournamentId={selectedTournamentId} onSaved={onScheduleSaved} />}

      {step === 5 && (
        <div className="space-y-5">
          {nextScheduledMissingStream && !hostLocked && (
            <Alert tone="warn" title={`YouTube live link missing for ${formatShortDate(nextScheduledMissingStream.date)}`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>Add this day&apos;s YouTube live link before starting matches so fans can watch live.</span>
                <Button
                  size="sm"
                  icon={LuTv}
                  onClick={() => {
                    setStreamPrompt({ date: nextScheduledMissingStream.date, match: null });
                    setShowStreams(true);
                  }}
                >
                  Add YouTube link
                </Button>
              </div>
            </Alert>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(11,31,58,0.03)]">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="slate">{scheduledMatches.length} matches</Badge>
              {counts.live > 0 && <Badge tone="red" dot="live">{counts.live} live</Badge>}
              <Badge tone="green">{counts.completed} played</Badge>
              <Badge tone="amber">{counts.scheduled} to play</Badge>
            </div>
            <button
              type="button"
              disabled={started || hostLocked}
              title={hostLocked ? "Tournament is locked" : started ? "Matches have started" : undefined}
              onClick={() => setStep(4)}
              className={`${btn.secondary} py-2 text-xs`}
            >
              <LuPencilRuler className="h-3.5 w-3.5" aria-hidden="true" />
              Change schedule
            </button>
          </div>
          <Standings tournamentId={selectedTournamentId} matches={scheduledMatches} />
          <ScheduleView matches={scheduledMatches} renderAction={startAction} />
        </div>
      )}

      {replacing && selectedTournamentId && (
        <ReplaceTeamDialog tournamentId={selectedTournamentId} teams={appliedTeams} outTeam={replacing.team} onClose={() => setReplacing(null)} onDone={onTeamReplaced} />
      )}

      {bowlingFor && selectedTournamentId && (
        <BowlingLimitDialog
          tournamentId={selectedTournamentId}
          match={bowlingFor}
          onClose={() => setBowlingFor(null)}
          onSaved={async (res) => {
            setNotice(
              res?.overs
                ? `Match ${bowlingFor.match_no} updated (${res.overs} overs).`
                : `Match settings updated for Match ${bowlingFor.match_no}.`
            );
            await fetchScheduledMatches();
          }}
        />
      )}

      {potmFor && potmFor.match_id && (
        <PlayerOfMatchModal
          matchId={potmFor.match_id}
          title={`${potmFor.team1_name} vs ${potmFor.team2_name}`}
          onClose={() => setPotmFor(null)}
          onSaved={async (picked) => {
            setNotice(
              picked
                ? `Player of the Match saved: ${picked.name}.`
                : `Player of the Match updated for Match ${potmFor.match_no}.`
            );
            await fetchScheduledMatches();
          }}
        />
      )}

      {showStreams && selected && (
        <StreamLinksDialog
          tournament={selected}
          locked={hostLocked}
          requiredDate={streamPrompt?.date || ""}
          requiredNote={
            streamPrompt?.match
              ? `Add the YouTube live link for ${formatShortDate(streamPrompt.date)} to start ${streamPrompt.match.team1_name} vs ${streamPrompt.match.team2_name}.`
              : ""
          }
          onClose={() => {
            setShowStreams(false);
            setStreamPrompt(null);
          }}
          onSaved={async (saved) => {
            const list = Array.isArray(saved) ? saved : [];
            setStreams(list);
            setStreamsLoaded(true);
            setNotice("YouTube live links updated.");
            const pendingMatch = streamPrompt?.match;
            const pendingDate = streamPrompt?.date;
            setStreamPrompt(null);
            if (pendingMatch && findStreamForDate(list, pendingDate)) {
              await launchMatchTab(pendingMatch);
            }
          }}
        />
      )}
    </div>
  );
}
