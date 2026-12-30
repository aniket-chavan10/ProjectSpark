const express = require("express");
const router = express.Router();
const tournamentController = require("../controllers/tournamentController");
const scheduleController = require("../controllers/tournamentScheduleController");
const replacementController = require("../controllers/replacementController");
const verifyAdminToken = require("../middlewares/authMiddleware"); // Auth middleware
const upload = require("../middlewares/uploadMiddleware"); // saves the banner image to /uploads

router.post(
  "/",
  verifyAdminToken,
  upload.safe("banner_image"),
  tournamentController.createTournamentFromSchedule
);

router.get(
  "/",
  verifyAdminToken,
  tournamentController.getTournamentsByOrganizer
);

router.get(
  "/admin/tournament",
  verifyAdminToken,
  tournamentController.getOpenTournaments
);

// Organizer's finished tournaments waiting for award winners (must sit BEFORE /:tournamentId)
router.get(
  "/pending-awards",
  verifyAdminToken,
  scheduleController.getPendingAwards
);

router.get(
  "/:tournamentId",
  verifyAdminToken,
  tournamentController.getTournamentById
);

router.put(
  "/:tournamentId",
  verifyAdminToken,
  upload.safe("banner_image"),
  tournamentController.updateTournament
);

router.delete(
  "/:tournamentId",
  verifyAdminToken,
  tournamentController.deleteTournament
);

router.get(
  "/tournaments/:tournament_id/applied-teams",
  verifyAdminToken,
  tournamentController.getAppliedTeams
);

// Auto-assign groups
router.post(
  "/tournaments/:tournamentId/group",
  verifyAdminToken,
  tournamentController.assignTournamentGroups
);

// Match scheduling: host only, except the standings which anyone can read
router.get("/tournaments/:tournamentId/schedule-plan", verifyAdminToken, scheduleController.getSchedulePlan);
router.post("/tournaments/:tournamentId/schedule/preview", verifyAdminToken, scheduleController.previewSchedule);
router.post("/tournaments/:tournamentId/schedule/check", verifyAdminToken, scheduleController.checkSchedule);
router.post("/tournaments/:tournamentId/schedule", verifyAdminToken, scheduleController.saveSchedule);
router.get("/tournaments/:tournamentId/standings", scheduleController.getStandings);
router.get("/tournaments/:tournamentId/tie-rules", verifyAdminToken, scheduleController.getTieRules);
router.put("/tournaments/:tournamentId/tie-rules", verifyAdminToken, scheduleController.setTieRules);
router.put("/tournaments/:tournamentId/matches/:fixtureId/bowling-limit", verifyAdminToken, scheduleController.updateMatchBowlingLimit);

// A team backs out: the host puts another team in its place (same group, same unplayed matches)
router.get("/tournaments/:tournamentId/replacements", verifyAdminToken, replacementController.history);
router.get("/tournaments/:tournamentId/replacement-candidates", verifyAdminToken, replacementController.candidates);
router.get("/tournaments/:tournamentId/teams/:teamId/replacement-preview", verifyAdminToken, replacementController.preview);
router.post("/tournaments/:tournamentId/replace-team", verifyAdminToken, replacementController.replace);

router.get(
  "/tournaments/:tournamentId/scheduled-matches",
   // ensure authorized access
  tournamentController.getScheduledMatches
);

router.get(
  "/:tournament_id/groups-with-teams",verifyAdminToken, tournamentController.getGroupsWithTeams
);


router.get("/tournaments/:tournamentId/progress", verifyAdminToken, tournamentController.getTournamentProgress);
router.post("/tournaments/:tournamentId/progress", verifyAdminToken, tournamentController.updateTournamentProgress);

// Day-wise YouTube livestream links for the tournament (host or master admin)
router.get("/tournaments/:tournamentId/streams", verifyAdminToken, tournamentController.getTournamentStreams);
router.put("/tournaments/:tournamentId/streams", verifyAdminToken, tournamentController.saveTournamentStreams);

// Organizer decides tournament awards (Player of Tournament, Best Batter, Best Bowler, Best Fielder)
router.get("/tournaments/:tournamentId/awards", verifyAdminToken, scheduleController.getTournamentAwards);
router.put("/tournaments/:tournamentId/awards", verifyAdminToken, scheduleController.saveTournamentAwards);

// Tournament prizes & sponsors (1st–4th cash + trophy, special awards, custom prizes — editable anytime)
router.get("/tournaments/:tournamentId/prizes", verifyAdminToken, tournamentController.getTournamentPrizes);
router.put("/tournaments/:tournamentId/prizes", verifyAdminToken, tournamentController.saveTournamentPrizes);
router.post(
  "/tournaments/:tournamentId/prizes/upload-photo",
  verifyAdminToken,
  upload.safe("photo"),
  tournamentController.uploadPrizeSponsorPhoto
);

module.exports = router;
