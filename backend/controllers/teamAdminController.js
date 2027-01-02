const upload = require("../middlewares/uploadMiddleware");
const dateOnly = require("../utils/dateOnly");
const playerService = require("../services/playerService");
const squadService = require("../services/squadService");
const { sendScoringError } = require("../utils/errors");
const notificationService = require("../services/notificationService");
const announcementService = require("../services/announcementService");
const publicService = require("../services/publicService");
const banService = require("../services/banService");
const db = require("../dbconfigure");
const associationService = require("../services/associationService");
const teamDashboard = require("../services/teamDashboardService");
const teamProfileService = require("../services/teamProfileService");
const monthlyCardService = require("../services/monthlyCardService");
const achievementService = require("../services/achievementService");
const { changePassword } = require("../services/passwordService");

// run a service call for the logged-in team and answer with its result
const handle = (fallback, status, fn) => async (req, res) => {
  try {
    res.status(status).json(await fn(req));
  } catch (err) {
    if (!err.status) console.error(fallback, err);
    sendScoringError(res, err, fallback);
  }
};

const photoOf = (req) => upload.storedPath(req.file);
const id = (req, key) => parseInt(req.params[key], 10);

/* ------------------------------- players ------------------------------- */
exports.listPlayers = handle("Could not load your players", 200, (req) => playerService.listPlayers(req.team.teamId));
exports.createPlayer = handle("Could not add the player", 201, (req) => playerService.createPlayer(req.team.teamId, req.body, photoOf(req)));
exports.updatePlayer = handle("Could not update the player", 200, (req) => playerService.updatePlayer(req.team.teamId, id(req, "playerId"), req.body, photoOf(req)));
exports.removePlayer = handle("Could not remove the player", 200, (req) => playerService.removePlayer(req.team.teamId, id(req, "playerId")));

/* -------------------------------- squads -------------------------------- */
exports.getTeamSquad = handle("Could not load your squad", 200, (req) => squadService.getTeamSquad(req.team.teamId));
exports.saveTeamSquad = handle("Could not save your squad", 200, (req) => squadService.saveTeamSquad(req.team.teamId, req.body));

exports.myTournaments = handle("Could not load your tournaments", 200, (req) => squadService.listMyTournaments(req.team.teamId));
exports.myMatches = handle("Could not load your matches", 200, (req) => squadService.listMyMatches(id(req, "tournamentId"), req.team.teamId));

exports.getTournamentSquad = handle("Could not load the squad", 200, (req) => squadService.getTournamentSquad(id(req, "tournamentId"), req.team.teamId));
exports.saveTournamentSquad = handle("Could not save the squad", 200, (req) => squadService.saveTournamentSquad(id(req, "tournamentId"), req.team.teamId, req.body));

exports.getMatchSquad = handle("Could not load the squad", 200, (req) => squadService.getMatchSquad(id(req, "fixtureId"), req.team.teamId));
exports.saveMatchSquad = handle("Could not save the squad", 200, (req) => squadService.saveMatchSquad(id(req, "fixtureId"), req.team.teamId, req.body));
exports.resetMatchSquad = handle("Could not reset the squad", 200, (req) => squadService.resetMatchSquad(id(req, "fixtureId"), req.team.teamId));

/* ---------------------------- notifications & news ---------------------------- */

exports.listNotifications = handle("Could not load your notifications", 200, (req) =>
  notificationService.listForTeam(req.team.teamId, { limit: req.query.limit, unreadOnly: req.query.unread === "1" })
);
exports.markNotificationsRead = handle("Could not update your notifications", 200, (req) => notificationService.markRead(req.team.teamId, req.body && req.body.ids));
exports.clearNotifications = handle("Could not clear your notifications", 200, (req) => notificationService.remove(req.team.teamId, null));
exports.deleteNotification = handle("Could not delete this notification", 200, (req) => notificationService.remove(req.team.teamId, id(req, "id")));
exports.listAnnouncements = handle("Could not load the announcements", 200, () => announcementService.listActive(20));

// Monthly Star card(s) belonging to this team for the latest announced month (login spotlight)
exports.monthlySpotlight = handle("Could not load monthly spotlight", 200, async (req) => {
  try {
    return await monthlyCardService.forTeamSpotlight(req.team.teamId);
  } catch {
    return { monthKey: null, monthLabel: null, cards: [] };
  }
});

// Team and player achievement badges for the logged-in team
exports.achievements = handle("Could not load achievements", 200, (req) =>
  achievementService.forTeam(req.team.teamId)
);

// the team's own standing: rank, points, honours, upcoming matches, and whether it is banned
exports.overview = handle("Could not load your overview", 200, async (req) => {
  const profile = await publicService.teamProfile(req.team.teamId);
  const ban = await banService.activeTeamBan(db, req.team.teamId);
  // dates the association reserved for this team to host
  const [hosting] = await db.query(
    `SELECT id, start_date, end_date, status, tournament_id FROM tentative_tournament_schedules
     WHERE organizer_admin_id = ? AND status <> 'cancelled' AND end_date >= CURDATE() ORDER BY start_date`,
    [req.team.adminId]
  );
  // the tournaments this team's admin runs, with how far each one has got
  const [hosted] = await db.query(
    `SELECT tr.id, tr.name, tr.status, tr.venue, tr.start_date, tr.end_date, tr.total_slots,
       (SELECT COUNT(*) FROM tournament_participants p WHERE p.tournament_id = tr.id AND p.status NOT IN ('cancelled', 'rejected')) AS teams,
       (SELECT COUNT(*) FROM tournament_matches x WHERE x.tournament_id = tr.id AND x.status = 'completed') AS done,
       (SELECT COUNT(*) FROM tournament_matches x WHERE x.tournament_id = tr.id) AS total,
       (SELECT COUNT(*) FROM tournament_matches x WHERE x.tournament_id = tr.id AND x.status = 'live') AS live
     FROM tournaments tr WHERE tr.organizer_admin_id = ? ORDER BY tr.start_date DESC, tr.id DESC LIMIT 12`,
    [req.team.adminId]
  );
  // Check whether this admin still needs to replace their one-time temporary password
  const [[adminRow]] = await db.query(
    `SELECT must_change_password FROM admins WHERE id = ? LIMIT 1`,
    [req.team.adminId]
  );
  return {
    ...profile,
    mustChangePassword: Boolean(adminRow && Number(adminRow.must_change_password)),
    hosting: hosting.map((h) => ({ id: h.id, startDate: dateOnly(h.start_date), endDate: dateOnly(h.end_date), tournamentId: h.tournament_id || null })),
    hosted: hosted.map((t) => ({
      id: Number(t.id), name: t.name, status: t.status, venue: t.venue || null, startDate: dateOnly(t.start_date), endDate: dateOnly(t.end_date),
      teams: Number(t.teams), slots: t.total_slots == null ? null : Number(t.total_slots), matchesPlayed: Number(t.done), matches: Number(t.total), live: Number(t.live),
    })),
    ban: ban ? { reason: ban.reason, endsOn: dateOnly(ban.ends_on) } : null,
  };
});

// the ranking table with the team's own row, where its points came from, its players' ratings, its hosting dates
exports.rankings = handle("Could not load the rankings", 200, (req) => teamDashboard.rankings(req.team.teamId, req.team.adminId, { season: req.query.season }));

// the season schedule: every reserved hosting window and scheduled match fixture across the association
exports.seasonSchedule = handle("Could not load the season schedule", 200, async (req) => {
  const data = await associationService.schedules({ from: req.query.from, to: req.query.to, tournamentId: req.query.tournamentId });
  const [[myTeam]] = await db.query(`SELECT team_name FROM teams WHERE id = ? LIMIT 1`, [req.team.teamId]);
  const myTeamName = myTeam ? myTeam.team_name : null;
  return { myTeamName, ...data };
});

// edit the team's own public profile (name, tagline, bio, home ground, founded year, social links)
exports.updateProfile = handle("Could not save your team profile", 200, (req) =>
  teamProfileService.updateProfile(req.team.teamId, req.team.adminId, req.body)
);

// change the logged-in team admin's password (allows first-login setup without re-entering temporary password)
exports.updatePassword = handle("Could not update your password", 200, (req) =>
  changePassword({
    tableKey: "admins",
    userId: req.team.adminId,
    allowFirstLoginReset: true,
    ...(req.body || {}),
  })
);
