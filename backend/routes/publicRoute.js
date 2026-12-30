const express = require("express");
const router = express.Router();
const c = require("../controllers/publicController");

router.get("/overview", c.overview);
router.get("/home-content", c.homeContent);
router.get("/live", c.live);
router.get("/announcements", c.announcements);
router.get("/teams", c.teams);
router.get("/teams/:id", c.team);
router.get("/tournaments", c.tournaments);
router.get("/tournaments/:id", c.tournament);
router.get("/matches", c.matches);
router.get("/matches/:id", c.match);
router.get("/fixtures", c.upcoming);
router.get("/rankings/teams", c.teamRankings);
router.get("/rankings/players", c.playerRankings);
router.get("/players", c.players);
router.get("/players/:id", c.player);
router.get("/rankings/ratings", c.playerRatings);
router.get("/awards", c.awards);
router.get("/monthly-cards", c.monthlyCards);
router.get("/achievements/summary", c.achievementsSummary);
router.get("/sponsors", c.sponsors);

module.exports = router;
