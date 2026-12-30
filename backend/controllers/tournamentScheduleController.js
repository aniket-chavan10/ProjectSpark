const scheduleService = require("../services/tournamentScheduleService");
const tournamentService = require("../services/tournamentService");
const { ScoringError } = require("../utils/errors");
const tieBreak = require("../services/tieBreakService");
const awardService = require("../services/awardService");
const liveScoreService = require("../services/liveScoreService");
const dbPool = require("../dbconfigure");

const fail = (res, err, fallback) => {
  if (err instanceof ScoringError) {
    return res.status(err.status).json({ success: false, error: err.message, message: err.message, ...(err.details || {}) });
  }
  console.error(fallback, err);
  return res.status(500).json({ success: false, error: fallback, message: fallback });
};

const idOf = (req) => parseInt(req.params.tournamentId, 10);

// GET /tournaments/:tournamentId/schedule-plan
exports.getSchedulePlan = async (req, res) => {
  try {
    res.json(await scheduleService.getSchedulePlan(idOf(req), req.user.id));
  } catch (err) {
    fail(res, err, "Could not load the schedule");
  }
};

// POST /tournaments/:tournamentId/schedule/preview   (auto-fill)
exports.previewSchedule = async (req, res) => {
  try {
    res.json(await scheduleService.previewSchedule(idOf(req), req.user.id, req.body));
  } catch (err) {
    fail(res, err, "Could not build the schedule");
  }
};

// POST /tournaments/:tournamentId/schedule/check      (live check while the host edits)
exports.checkSchedule = async (req, res) => {
  try {
    res.json(await scheduleService.checkSchedule(idOf(req), req.user.id, req.body));
  } catch (err) {
    fail(res, err, "Could not check the schedule");
  }
};

// POST /tournaments/:tournamentId/schedule             (save)
exports.saveSchedule = async (req, res) => {
  try {
    await tournamentService.assertTournamentEditable(idOf(req));
    const result = await scheduleService.saveSchedule(idOf(req), req.user.id, req.body);
    res.status(201).json({ message: "Schedule saved", ...result });
  } catch (err) {
    fail(res, err, "Could not save the schedule");
  }
};

// GET /tournaments/:tournamentId/standings              (public)
exports.getStandings = async (req, res) => {
  try {
    res.json(await scheduleService.getStandings(idOf(req)));
  } catch (err) {
    fail(res, err, "Could not load the standings");
  }
};

// How a tied match is settled in this tournament (host only): GET / PUT /tournaments/:tournamentId/tie-rules
exports.getTieRules = async (req, res) => {
  try {
    await scheduleService.assertOrganizer(idOf(req), req.user.id);
    res.json(await tieBreak.getRules(idOf(req)));
  } catch (err) {
    fail(res, err, "Could not load the tie rules");
  }
};

exports.setTieRules = async (req, res) => {
  try {
    await scheduleService.assertOrganizer(idOf(req), req.user.id);
    await tournamentService.assertTournamentEditable(idOf(req));
    res.json(await tieBreak.setRules(idOf(req), req.body));
  } catch (err) {
    fail(res, err, "Could not save the tie rules");
  }
};

// PUT /tournaments/:tournamentId/matches/:fixtureId/bowling-limit   (per-match override)
exports.updateMatchBowlingLimit = async (req, res) => {
  try {
    await tournamentService.assertTournamentEditable(idOf(req));
    const fixtureId = parseInt(req.params.fixtureId, 10);
    const out = await scheduleService.updateMatchBowlingLimit(idOf(req), fixtureId, req.user.id, req.body);
    // Push updated rule to any open scoring tab if this match is already live
    const io = req.app.get("socketio");
    if (io && out.matchId) {
      const conn = await dbPool.getConnection();
      try {
        io.to(`match_${out.matchId}`).emit("scoreUpdate", await liveScoreService.getLiveScoreboard(conn, out.matchId));
      } catch {
        /* non-fatal */
      } finally {
        conn.release();
      }
    }
    res.json({ message: "Match settings updated", ...out });
  } catch (err) {
    fail(res, err, "Could not update the match settings");
  }
};

// GET /tournaments/pending-awards   (organizer's finished tournaments missing awards)
exports.getPendingAwards = async (req, res) => {
  try {
    res.json({ pending: await awardService.getPendingOrganizerAwards(req.user.id) });
  } catch (err) {
    fail(res, err, "Could not check pending tournament awards");
  }
};

// GET /tournaments/tournaments/:tournamentId/awards   (organizer only)
exports.getTournamentAwards = async (req, res) => {
  try {
    res.json(await awardService.getOrganizerTournamentAwardsState(idOf(req), req.user.id));
  } catch (err) {
    fail(res, err, "Could not load tournament awards");
  }
};

// PUT /tournaments/tournaments/:tournamentId/awards   (organizer picks & publishes awards)
exports.saveTournamentAwards = async (req, res) => {
  try {
    const out = await awardService.saveOrganizerTournamentAwards(idOf(req), req.user.id, req.body || {});
    res.json({ message: "Tournament awards saved and published", ...out });
  } catch (err) {
    fail(res, err, "Could not save tournament awards");
  }
};
