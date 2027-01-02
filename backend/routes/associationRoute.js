const express = require("express");
const router = express.Router();
const verifyMasterAdminToken = require("../middlewares/masterAdminAuth");
const c = require("../controllers/associationController");
const upload = require("../middlewares/uploadMiddleware");

// a bad or too large logo/image is the user's mistake: say so instead of a server error
const logo = upload.safe("logo");
const slideImage = upload.safe("image");

router.use(verifyMasterAdminToken);

router.get("/announcements", c.listAnnouncements);
router.post("/announcements", c.createAnnouncement);
router.put("/announcements/:id", c.updateAnnouncement);
router.delete("/announcements/:id", c.deleteAnnouncement);

router.get("/bans", c.listBans);
router.get("/bans/search", c.searchBanSubjects);
router.post("/bans", c.createBan);
router.post("/bans/:id/revoke", c.revokeBan);

router.get("/points/rules", c.getPointsRules);
router.put("/points/rules", c.updatePointsRules);
router.post("/points/recalculate", c.recalculate);

router.post("/season-plan/release", c.releaseSeasonPlan);
router.put("/season-plan/:id", c.moveReservation);
router.post("/season-plan/:id/cancel", c.cancelReservation);

router.get("/awards/seasons", c.awardSeasons);
router.get("/awards", c.listAwards);
router.post("/awards/generate", c.generateAwards);
router.post("/awards/confirm", c.confirmAwards);
router.post("/awards/publish", c.publishAwards);
router.post("/awards/unpublish", c.unpublishAwards);
router.put("/awards/:key", c.setAwardWinner);

router.get("/monthly-cards/seasons", c.monthlyCardSeasons);
router.get("/monthly-cards/settings", c.getMonthlyCardSettings);
router.put("/monthly-cards/settings", c.updateMonthlyCardSettings);
router.post("/monthly-cards/announce", c.announceMonthlyCards);
router.get("/monthly-cards/suggestions", c.monthlyCardSuggestions);
router.get("/monthly-cards", c.listMonthlyCards);
router.post("/monthly-cards/publish-month", c.publishMonthlyCards);
router.post("/monthly-cards", c.assignMonthlyCard);
router.patch("/monthly-cards/:id/status", c.setMonthlyCardStatus);
router.delete("/monthly-cards/:id", c.deleteMonthlyCard);

router.get("/sponsors", c.listSponsors);
router.post("/sponsors", logo, c.createSponsor);
router.put("/sponsors/:id", logo, c.updateSponsor);
router.delete("/sponsors/:id", c.removeSponsor);

router.get("/home-slides", c.listHomeSlides);
router.post("/home-slides", slideImage, c.createHomeSlide);
router.put("/home-slides/:id", slideImage, c.updateHomeSlide);
router.delete("/home-slides/:id", c.deleteHomeSlide);
router.get("/notice-ticker", c.getNoticeTicker);
router.put("/notice-ticker", c.saveNoticeTicker);
router.get("/branding", c.getBranding);
router.put("/branding", logo, c.saveBranding);

router.get("/backups", c.listBackups);
router.post("/backups", c.runBackup);
router.get("/backups/:id/sql", c.downloadBackupSql);
router.delete("/backups/:id", c.deleteBackup);

router.get("/bulk-entry/tournaments", c.bulkEntryTournaments);
router.get("/bulk-entry/tournaments/:id/teams", c.bulkEntryTeams);
router.post("/bulk-entry/tournaments/:id/apply", c.bulkApplyTeams);
router.delete("/bulk-entry/tournaments/:id/participants/:teamId", c.bulkRemoveParticipant);

router.post("/badges/revoke", c.revokeBadge);
router.post("/badges/restore", c.restoreBadge);

router.get("/dashboard", c.dashboard);
router.get("/hosts", c.hosts);
router.get("/teams", c.allTeams);
router.get("/teams/:id", c.teamDetail);
router.get("/players", c.allPlayers);
router.get("/schedules", c.allSchedules);

module.exports = router;
