const express = require("express");
const router = express.Router();
const requireTeamAdmin = require("../middlewares/teamAdminAuth");
const upload = require("../middlewares/uploadMiddleware");
const controller = require("../controllers/teamAdminController");

// a bad or too large photo is the user's mistake: say so instead of a server error
const photo = upload.safe("profile_picture");

router.use(requireTeamAdmin);

// the team's own players
router.get("/players", controller.listPlayers);
router.post("/players", photo, controller.createPlayer);
router.put("/players/:playerId", photo, controller.updatePlayer);
router.delete("/players/:playerId", controller.removePlayer);

// the team's own default squad (always editable, even before joining a tournament)
router.get("/squad", controller.getTeamSquad);
router.put("/squad", controller.saveTeamSquad);

// tournaments the team is in, and its squad (playing XI + reserves) for each
router.get("/tournaments", controller.myTournaments);
router.get("/tournaments/:tournamentId/matches", controller.myMatches);
router.get("/tournaments/:tournamentId/squad", controller.getTournamentSquad);
router.put("/tournaments/:tournamentId/squad", controller.saveTournamentSquad);

// the squad for one match (changeable until the toss)
router.get("/matches/:fixtureId/squad", controller.getMatchSquad);
router.put("/matches/:fixtureId/squad", controller.saveMatchSquad);
router.delete("/matches/:fixtureId/squad", controller.resetMatchSquad);

// news for the team: notifications (match scheduled, results, winners ...), the association's announcements, its standing
router.get("/notifications", controller.listNotifications);
router.post("/notifications/read", controller.markNotificationsRead);
router.delete("/notifications", controller.clearNotifications);
router.delete("/notifications/:id", controller.deleteNotification);
router.get("/announcements", controller.listAnnouncements);
router.get("/monthly-spotlight", controller.monthlySpotlight);
router.get("/achievements", controller.achievements);
router.get("/overview", controller.overview);
router.put("/profile", controller.updateProfile);
router.put("/password", controller.updatePassword);
router.get("/rankings", controller.rankings);
router.get("/season-schedule", controller.seasonSchedule);

module.exports = router;
