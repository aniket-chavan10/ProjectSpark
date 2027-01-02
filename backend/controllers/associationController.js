// The association head (the master-admin login): announcements, bans, ranking points, season plan.
const upload = require("../middlewares/uploadMiddleware");
const db = require("../dbconfigure");
const announcements = require("../services/announcementService");
const bans = require("../services/banService");
const points = require("../services/pointsService");
const fixtureNotifier = require("../services/fixtureNotifier");
const postMatchHooks = require("../services/postMatchHooks");
const awards = require("../services/awardService");
const monthlyCards = require("../services/monthlyCardService");
const sponsors = require("../services/sponsorService");
const homeContent = require("../services/homeContentService");
const backupService = require("../services/backupService");
const association = require("../services/associationService");
const insights = require("../services/associationInsightsService");
const achievements = require("../services/achievementService");
const { handle, intParam } = require("../utils/handle");

const who = (req) => (req.masterAdmin && (req.masterAdmin.id || req.masterAdmin.adminId)) || null;

exports.listAnnouncements = handle("Could not load the announcements", 200, () => announcements.listAll());
exports.createAnnouncement = handle("Could not post the announcement", 201, (req) => announcements.create(req.body, who(req)));
exports.updateAnnouncement = handle("Could not update the announcement", 200, (req) => announcements.update(intParam(req, "id"), req.body));
exports.deleteAnnouncement = handle("Could not remove the announcement", 200, (req) => announcements.remove(intParam(req, "id")));

exports.listBans = handle("Could not load the bans", 200, (req) => bans.list({ filter: req.query.filter, type: req.query.type }));
exports.searchBanSubjects = handle("Could not search", 200, (req) => bans.searchSubjects(req.query.q));
exports.createBan = handle("Could not save the ban", 201, (req) => bans.create(req.body, who(req)));
exports.revokeBan = handle("Could not revoke the ban", 200, (req) => bans.revoke(intParam(req, "id"), { by: who(req), reason: req.body && req.body.reason }));

exports.getPointsRules = handle("Could not load the points", 200, () => points.getRules());
exports.updatePointsRules = handle("Could not save the points", 200, (req) => points.updateRules(req.body && req.body.rules));
// re-run every finished match with the current rules (also fills in matches finished before this feature existed)
exports.recalculate = handle("Could not recalculate", 200, () => postMatchHooks.rebuildAll(db));

exports.releaseSeasonPlan = handle("Could not release the season plan", 200, () => fixtureNotifier.seasonPlanReleased());

/* ---------------------------------- awards ---------------------------------- */
exports.awardSeasons = handle("Could not load the seasons", 200, () => awards.seasons());
exports.listAwards = handle("Could not load the awards", 200, (req) => awards.list(req.query.season));
exports.generateAwards = handle("Could not work out the awards", 200, (req) => awards.generate(req.body && req.body.season));
exports.setAwardWinner = handle("Could not change the winner", 200, (req) => awards.setWinner({ ...req.body, awardKey: req.params.key }, who(req)));
exports.confirmAwards = handle("Could not confirm the awards", 200, (req) => awards.confirm(req.body && req.body.season, req.body && req.body.keys));
exports.publishAwards = handle("Could not publish the awards", 200, (req) => awards.publish(req.body && req.body.season));
exports.unpublishAwards = handle("Could not take the awards down", 200, (req) => awards.unpublish(req.body && req.body.season));

/* ------------------------------ monthly cards ------------------------------ */
exports.listMonthlyCards = handle("Could not load monthly cards", 200, (req) =>
  monthlyCards.list({ season: req.query.season, month: req.query.month })
);
exports.monthlyCardSeasons = handle("Could not load seasons", 200, () => monthlyCards.seasons(false));
exports.monthlyCardSuggestions = handle("Could not load suggestions", 200, (req) =>
  monthlyCards.suggestions({ season: req.query.season, month: req.query.month })
);
exports.assignMonthlyCard = handle("Could not save the special card", 200, (req) =>
  monthlyCards.assign(req.body || {}, who(req))
);
exports.publishMonthlyCards = handle("Could not publish this month's cards", 200, (req) =>
  monthlyCards.publishMonth(req.body || {})
);
exports.setMonthlyCardStatus = handle("Could not update card status", 200, (req) =>
  monthlyCards.setStatus(intParam(req, "id"), req.body && req.body.status)
);
exports.deleteMonthlyCard = handle("Could not delete the card", 200, (req) =>
  monthlyCards.remove(intParam(req, "id"))
);
exports.getMonthlyCardSettings = handle("Could not load monthly schedule", 200, () =>
  monthlyCards.getSettings()
);
exports.updateMonthlyCardSettings = handle("Could not save monthly schedule", 200, (req) =>
  monthlyCards.updateSettings(req.body || {}, who(req))
);
exports.announceMonthlyCards = handle("Could not announce monthly winners", 200, (req) =>
  monthlyCards.announceMonth(req.body || {}, who(req))
);

/* --------------------------------- sponsors --------------------------------- */
const logoOf = (req) => upload.storedPath(req.file);
exports.listSponsors = handle("Could not load the sponsors", 200, () => sponsors.listAll());
exports.createSponsor = handle("Could not add the sponsor", 201, (req) => sponsors.create(req.body, logoOf(req)));
exports.updateSponsor = handle("Could not update the sponsor", 200, (req) => sponsors.update(intParam(req, "id"), req.body, logoOf(req)));
exports.removeSponsor = handle("Could not remove the sponsor", 200, (req) => sponsors.remove(intParam(req, "id")));

/* -------------------------- home carousel & ticker -------------------------- */
const slideImgOf = (req) => upload.storedPath(req.file);
exports.listHomeSlides = handle("Could not load home slides", 200, () => homeContent.listSlides());
exports.createHomeSlide = handle("Could not add slide", 201, (req) => homeContent.createSlide(req.body, slideImgOf(req)));
exports.updateHomeSlide = handle("Could not update slide", 200, (req) => homeContent.updateSlide(intParam(req, "id"), req.body, slideImgOf(req)));
exports.deleteHomeSlide = handle("Could not delete slide", 200, (req) => homeContent.deleteSlide(intParam(req, "id")));
exports.getNoticeTicker = handle("Could not load notice ticker", 200, () => homeContent.getTicker());
exports.saveNoticeTicker = handle("Could not save notice ticker", 200, (req) => homeContent.saveTicker(req.body || {}));
exports.getBranding = handle("Could not load association branding", 200, () => homeContent.getBranding());
exports.saveBranding = handle("Could not save association branding", 200, (req) => homeContent.saveBranding(req.body || {}, logoOf(req)));

/* --------------------------------- backups --------------------------------- */
exports.listBackups = handle("Could not load backups", 200, () => backupService.listBackups());
exports.runBackup = handle("Could not create backup", 201, () => backupService.createBackup({ trigger: "manual" }));
exports.deleteBackup = handle("Could not delete backup", 200, (req) => backupService.deleteBackup(req.params.id));
exports.downloadBackupSql = (req, res) => {
  try {
    const { sqlPath, filename } = backupService.getSqlPath(req.params.id);
    return res.download(sqlPath, filename);
  } catch (err) {
    return res.status(err.status || 500).json({ message: err.message || "Could not download backup" });
  }
};

/* ------------------------- everything the association sees ------------------------- */
exports.allTeams = handle("Could not load the teams", 200, (req) => association.teams({ q: req.query.q }));
exports.allPlayers = handle("Could not load the players", 200, (req) => association.players(req.query));
exports.allSchedules = handle("Could not load the schedules", 200, (req) => association.schedules(req.query));
exports.moveReservation = handle("Could not move the dates", 200, (req) => association.moveReservation(intParam(req, "id"), req.body || {}));
exports.cancelReservation = handle("Could not cancel the dates", 200, (req) => association.cancelReservation(intParam(req, "id"), req.body && req.body.reason));
exports.teamDetail = handle("Could not load the team", 200, (req) => insights.teamDetail(intParam(req, "id")));
exports.hosts = handle("Could not load the hosts", 200, () => insights.hosts());
exports.dashboard = handle("Could not load the dashboard", 200, () => insights.dashboard());

/* ------------------------- bulk team registration ------------------------- */
exports.bulkEntryTournaments = handle("Could not load tournaments", 200, () => association.bulkEntryTournaments());
exports.bulkEntryTeams = handle("Could not load teams for this tournament", 200, (req) => association.bulkEntryTeams(intParam(req, "id")));
exports.bulkApplyTeams = handle("Could not register selected teams", 200, (req) => association.bulkApplyTeams(intParam(req, "id"), req.body || {}));
exports.bulkRemoveParticipant = handle("Could not remove team from tournament", 200, (req) => association.bulkRemoveParticipant(intParam(req, "id"), intParam(req, "teamId")));

/* ------------------------- badge moderation ------------------------- */
exports.revokeBadge = handle("Could not take down badge", 200, (req) => achievements.revokeBadge(req.body || {}));
exports.restoreBadge = handle("Could not restore badge", 200, (req) => achievements.restoreBadge(req.body || {}));
