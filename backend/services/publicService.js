// What the public site and the team dashboards read: teams of the association, live and finished matches
// (with scorecards), tournaments, rankings and upcoming fixtures.

const db = require("../dbconfigure");
const dateOnly = require("../utils/dateOnly");
const { ScoringError } = require("../utils/errors");
const { ballsToOversString } = require("../utils/cricketRules/cricketRules");
const { resultText, stageLabel } = require("../utils/resultText");
const scorecardService = require("./scorecardService");
const liveScoreService = require("./liveScoreService");
const points = require("./pointsService");
const announcements = require("./announcementService");
const playerRanking = require("./playerRankingService");
const tournamentStreamService = require("./tournamentStreamService");
const tournamentPrizeService = require("./tournamentPrizeService");
const monthlyCards = require("./monthlyCardService");
const awardService = require("./awardService");

const calcAge = (dob) => {
  if (!dob) return null;
  const iso = dateOnly(dob);
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) return null;
  const now = new Date();
  let age = now.getFullYear() - Number(m[1]);
  const monthDiff = now.getMonth() + 1 - Number(m[2]);
  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < Number(m[3]))) age -= 1;
  return age >= 0 && age <= 120 ? age : null;
};

const like = (q) => `%${String(q || "").trim().replace(/[%_]/g, "")}%`;
const page = (v, def, max) => Math.min(Math.max(parseInt(v, 10) || def, 1), max);

/* --------------------------------- matches --------------------------------- */

const MATCH_SQL = `
  SELECT m.match_id, m.tournament_id, m.team1_id, m.team2_id, m.winner_team_id, m.victory_margin_type, m.victory_margin, m.status, m.date, m.venue,
         m.toss_winner_id, m.toss_decision, m.player_of_match_id, m.total_overs, m.decided_by, m.target_score,
         t1.team_name AS team1_name, t1.logo AS team1_logo, t2.team_name AS team2_name, t2.logo AS team2_logo,
         tr.name AS tournament_name, tm.stage, tm.group_name, tm.round_number, tm.match_no
  FROM matches m
  LEFT JOIN teams t1 ON t1.id = m.team1_id LEFT JOIN teams t2 ON t2.id = m.team2_id
  LEFT JOIN tournaments tr ON tr.id = m.tournament_id
  LEFT JOIN tournament_matches tm ON tm.match_id = m.match_id`;

async function inningsLines(matchIds) {
  if (!matchIds.length) return {};
  const [rows] = await db.query(`SELECT match_id, team_id, innings_number, total_runs, wickets, balls_bowled, target_score, status FROM innings WHERE match_id IN (?) ORDER BY match_id, innings_number`, [matchIds]);
  const out = {};
  rows.forEach((r) => {
    const balls = Number(r.balls_bowled) || 0;
    (out[r.match_id] ||= []).push({
      teamId: Number(r.team_id),
      inningsNumber: r.innings_number,
      runs: Number(r.total_runs) || 0,
      wickets: Number(r.wickets) || 0,
      ballsBowled: balls,
      overs: ballsToOversString(balls),
      targetScore: r.target_score ? Number(r.target_score) : null,
      status: r.status || null,
    });
  });
  return out;
}

const matchCard = (r, innings = [], playerOfMatch = null, watch = null) => {
  const names = { [r.team1_id]: r.team1_name, [r.team2_id]: r.team2_name };
  const isCompleted = r.status === "completed";
  return {
    matchId: r.match_id,
    status: r.status,
    tournamentId: r.tournament_id,
    tournament: r.tournament_name,
    matchNo: r.match_no || null,
    stage: r.stage || null,
    stageLabel: stageLabel(r.stage, r.group_name, r.round_number),
    date: r.date,
    venue: r.venue || null,
    overs: r.total_overs || null,
    targetScore: r.target_score ? Number(r.target_score) : null,
    teams: [
      { id: Number(r.team1_id), name: r.team1_name, logo: r.team1_logo || null },
      { id: Number(r.team2_id), name: r.team2_name, logo: r.team2_logo || null },
    ],
    winnerTeamId: r.winner_team_id ? Number(r.winner_team_id) : null,
    result: isCompleted ? resultText(r, names) : null,
    playerOfMatch: isCompleted ? playerOfMatch : null,
    watchUrl: watch?.watchUrl || null,
    watchOffsetSeconds: watch?.watchOffsetSeconds ?? null,
    innings: innings.map((i) => ({ ...i, teamName: names[i.teamId] || null })),
  };
};

/** Live matches currently being scored. Filters: text (team or tournament name), tournament, team. */
exports.liveMatches = async ({ q, tournamentId, teamId, limit = 12 } = {}) => {
  const where = ["m.status = 'live'"];
  const params = [];
  if (String(q || "").trim()) {
    where.push("(t1.team_name LIKE ? OR t2.team_name LIKE ? OR tr.name LIKE ?)");
    params.push(like(q), like(q), like(q));
  }
  if (Number(tournamentId)) {
    where.push("m.tournament_id = ?");
    params.push(Number(tournamentId));
  }
  if (Number(teamId)) {
    where.push("(m.team1_id = ? OR m.team2_id = ?)");
    params.push(Number(teamId), Number(teamId));
  }
  const [rows] = await db.query(`${MATCH_SQL} WHERE ${where.join(" AND ")} ORDER BY m.date DESC, m.match_id DESC LIMIT ?`, [...params, page(limit, 12, 50)]);
  const mIds = rows.map((r) => r.match_id);
  const [lines, watchMap] = await Promise.all([
    inningsLines(mIds),
    tournamentStreamService.buildMatchWatchMap(mIds),
  ]);
  return rows.map((r) => matchCard(r, lines[r.match_id], null, watchMap[r.match_id] || null));
};

/** Finished matches, newest first. Filters: text (team or tournament name), tournament, team. */
exports.matches = async ({ q, tournamentId, teamId, page: pg, pageSize } = {}) => {
  const where = ["m.status = 'completed'"];
  const params = [];
  if (String(q || "").trim()) {
    where.push("(t1.team_name LIKE ? OR t2.team_name LIKE ? OR tr.name LIKE ?)");
    params.push(like(q), like(q), like(q));
  }
  if (Number(tournamentId)) {
    where.push("m.tournament_id = ?");
    params.push(Number(tournamentId));
  }
  if (Number(teamId)) {
    where.push("(m.team1_id = ? OR m.team2_id = ?)");
    params.push(Number(teamId), Number(teamId));
  }
  const size = page(pageSize, 12, 50);
  const offset = (page(pg, 1, 10000) - 1) * size;
  const [[count]] = await db.query(`SELECT COUNT(*) AS n FROM matches m LEFT JOIN teams t1 ON t1.id = m.team1_id LEFT JOIN teams t2 ON t2.id = m.team2_id LEFT JOIN tournaments tr ON tr.id = m.tournament_id WHERE ${where.join(" AND ")}`, params);
  const [rows] = await db.query(`${MATCH_SQL} WHERE ${where.join(" AND ")} ORDER BY m.date DESC, m.match_id DESC LIMIT ? OFFSET ?`, [...params, size, offset]);
  const mIds = rows.map((r) => r.match_id);
  const [lines, watchMap] = await Promise.all([
    inningsLines(mIds),
    tournamentStreamService.buildMatchWatchMap(mIds),
  ]);
  const potmIds = [...new Set(rows.map((r) => Number(r.player_of_match_id)).filter(Boolean))];
  const potmMap = {};
  if (potmIds.length) {
    const [pRows] = await db.query(
      `SELECT player_id, players_name, team_id FROM players_core WHERE player_id IN (?)`,
      [potmIds]
    );
    pRows.forEach((p) => {
      potmMap[Number(p.player_id)] = {
        id: Number(p.player_id),
        name: p.players_name,
        teamId: Number(p.team_id),
      };
    });
  }
  return {
    total: Number(count.n),
    page: page(pg, 1, 10000),
    pageSize: size,
    items: rows.map((r) => matchCard(r, lines[r.match_id], potmMap[Number(r.player_of_match_id)] || null, watchMap[r.match_id] || null)),
  };
};

/** A live or finished match with its full scorecard (and live crease data while in progress). */
exports.matchDetail = async (matchId) => {
  const [rows] = await db.query(`${MATCH_SQL} WHERE m.match_id = ?`, [matchId]);
  const r = rows[0];
  if (!r) throw new ScoringError("Match not found", 404);
  if (r.status !== "completed" && r.status !== "live") throw new ScoringError("This match has not started yet", 404);
  const [lines, watchMap] = await Promise.all([
    inningsLines([r.match_id]),
    tournamentStreamService.buildMatchWatchMap([r.match_id]),
  ]);
  const card = await scorecardService.getScorecard(db, matchId);
  let live = null;
  if (r.status === "live") {
    try {
      live = await liveScoreService.getLiveScoreboard(db, matchId);
    } catch {
      live = null;
    }
  }
  let playerOfMatch = null;
  if (r.player_of_match_id) {
    const [[p]] = await db.query(`SELECT player_id, players_name, profile_picture, team_id FROM players_core WHERE player_id = ?`, [r.player_of_match_id]);
    if (p) playerOfMatch = { id: Number(p.player_id), name: p.players_name, photo: p.profile_picture || null, teamId: Number(p.team_id) };
  }
  const tossWinner = r.toss_winner_id ? (Number(r.toss_winner_id) === Number(r.team1_id) ? r.team1_name : r.team2_name) : null;
  const potmPrize = r.tournament_id ? await tournamentPrizeService.getPotmPrize(r.tournament_id).catch(() => null) : null;
  return {
    ...matchCard(r, lines[r.match_id], null, watchMap[r.match_id] || null),
    toss: tossWinner ? `${tossWinner} won the toss and chose to ${r.toss_decision}` : null,
    playerOfMatch,
    potmPrize,
    scorecard: card.innings,
    live,
  };
};

/** Fixtures still to be played, soonest first (no scores: the schedule only). */
exports.upcoming = async ({ limit = 10, teamId } = {}) => {
  const params = [];
  let teamSql = "";
  if (Number(teamId)) {
    teamSql = "AND (tm.team1_id = ? OR tm.team2_id = ?)";
    params.push(Number(teamId), Number(teamId));
  }
  const [rows] = await db.query(
    `SELECT tm.id, tm.match_no, tm.stage, tm.group_name, tm.round_number, tm.team1_id, tm.team2_id, tm.venue, tm.overs, tm.tournament_id, tm.status,
            DATE_FORMAT(tm.match_date, '%Y-%m-%d') AS match_date, DATE_FORMAT(tm.match_time, '%H:%i') AS match_time,
            t1.team_name AS team1_name, t1.logo AS team1_logo, t2.team_name AS team2_name, t2.logo AS team2_logo, tr.name AS tournament_name
     FROM tournament_matches tm LEFT JOIN teams t1 ON t1.id = tm.team1_id LEFT JOIN teams t2 ON t2.id = tm.team2_id LEFT JOIN tournaments tr ON tr.id = tm.tournament_id
     WHERE tm.status = 'scheduled' AND tm.match_date IS NOT NULL AND tm.match_date >= CURDATE() AND tm.team1_id IS NOT NULL AND tm.team2_id IS NOT NULL ${teamSql}
     ORDER BY tm.match_date, tm.match_time, tm.match_no LIMIT ?`,
    [...params, page(limit, 10, 50)]
  );
  return rows.map((r) => ({
    fixtureId: r.id, matchNo: r.match_no, tournamentId: r.tournament_id, tournament: r.tournament_name, stageLabel: stageLabel(r.stage, r.group_name, r.round_number),
    date: r.match_date, time: r.match_time, venue: r.venue || null, overs: r.overs || null,
    teams: [
      { id: Number(r.team1_id), name: r.team1_name, logo: r.team1_logo || null },
      { id: Number(r.team2_id), name: r.team2_name, logo: r.team2_logo || null },
    ],
  }));
};

/* ------------------------------- tournaments ------------------------------- */

const tournamentStatus = (r) => {
  if (r.champion_team_id) return "completed";
  if (Number(r.live_count) > 0) return "live";
  if (Number(r.done_count) > 0) return "in_progress";
  const start = r.start_date ? new Date(r.start_date) : null;
  return start && start > new Date() ? "upcoming" : "in_progress";
};

exports.tournaments = async ({ q, season, id } = {}) => {
  const where = [];
  const params = [];
  if (Number(id)) {
    where.push("t.id = ?");
    params.push(Number(id));
  }
  if (String(q || "").trim()) {
    where.push("(t.name LIKE ? OR t.venue LIKE ?)");
    params.push(like(q), like(q));
  }
  if (Number(season)) {
    where.push("YEAR(t.start_date) = ?");
    params.push(Number(season));
  }
  const [rows] = await db.query(
    `SELECT t.id, t.name, t.banner_image, t.venue, t.organizing_team, t.start_date, t.end_date,
       (SELECT r.team_id FROM tournament_results r WHERE r.tournament_id = t.id AND r.position = 1) AS champion_team_id,
       (SELECT tm.team_name FROM tournament_results r JOIN teams tm ON tm.id = r.team_id WHERE r.tournament_id = t.id AND r.position = 1) AS champion,
       (SELECT tm.team_name FROM tournament_results r JOIN teams tm ON tm.id = r.team_id WHERE r.tournament_id = t.id AND r.position = 2) AS runner_up,
       (SELECT COUNT(*) FROM tournament_matches x WHERE x.tournament_id = t.id AND x.status = 'live') AS live_count,
       (SELECT COUNT(*) FROM tournament_matches x WHERE x.tournament_id = t.id AND x.status = 'scheduled') AS upcoming_count,
       (SELECT COUNT(*) FROM tournament_matches x WHERE x.tournament_id = t.id AND x.status = 'completed') AS done_count,
       (SELECT COUNT(*) FROM tournament_participants p WHERE p.tournament_id = t.id AND p.status NOT IN ('cancelled', 'rejected')) AS teams
     FROM tournaments t ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY t.start_date DESC, t.id DESC LIMIT 100`,
    params
  );
  const tIds = rows.map((r) => r.id);
  const streamsByTournament = await tournamentStreamService.listByTournamentIds(tIds);
  const positionsByTournament = {};
  if (tIds.length) {
    const [posRows] = await db.query(
      `SELECT r.tournament_id, r.position, r.team_id, tm.team_name, tm.logo
       FROM tournament_results r
       JOIN teams tm ON tm.id = r.team_id
       WHERE r.tournament_id IN (?) AND r.position BETWEEN 1 AND 4
       ORDER BY r.tournament_id, r.position ASC`,
      [tIds]
    );
    posRows.forEach((pr) => {
      const tid = Number(pr.tournament_id);
      (positionsByTournament[tid] ||= []).push({
        position: Number(pr.position),
        teamId: Number(pr.team_id),
        teamName: pr.team_name,
        logo: pr.logo || null,
      });
    });
  }
  const nextByTournament = {};
  if (tIds.length) {
    const [nextRows] = await db.query(
      `SELECT tm.tournament_id, tm.id AS fixture_id, tm.match_no, tm.stage, tm.group_name, tm.round_number,
              DATE_FORMAT(tm.match_date, '%Y-%m-%d') AS match_date, DATE_FORMAT(tm.match_time, '%H:%i') AS match_time,
              t1.team_name AS team1_name, t2.team_name AS team2_name
       FROM tournament_matches tm
       LEFT JOIN teams t1 ON t1.id = tm.team1_id
       LEFT JOIN teams t2 ON t2.id = tm.team2_id
       WHERE tm.tournament_id IN (?) AND tm.status = 'scheduled' AND tm.match_date IS NOT NULL
             AND tm.match_date >= CURDATE() AND tm.team1_id IS NOT NULL AND tm.team2_id IS NOT NULL
       ORDER BY tm.tournament_id, tm.match_date ASC, tm.match_time ASC, tm.match_no ASC`,
      [tIds]
    );
    nextRows.forEach((nr) => {
      const tid = Number(nr.tournament_id);
      if (!nextByTournament[tid]) {
        nextByTournament[tid] = {
          fixtureId: nr.fixture_id,
          matchNo: nr.match_no,
          stageLabel: stageLabel(nr.stage, nr.group_name, nr.round_number),
          date: nr.match_date,
          time: nr.match_time,
          team1Name: nr.team1_name,
          team2Name: nr.team2_name,
        };
      }
    });
  }
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    banner: r.banner_image || null,
    venue: r.venue || null,
    host: r.organizing_team || null,
    startDate: r.start_date,
    endDate: r.end_date,
    status: tournamentStatus(r),
    champion: r.champion || null,
    runnerUp: r.runner_up || null,
    positions: positionsByTournament[Number(r.id)] || [],
    teams: Number(r.teams),
    liveCount: Number(r.live_count),
    upcomingCount: Number(r.upcoming_count),
    matchesPlayed: Number(r.done_count),
    streams: streamsByTournament[Number(r.id)] || [],
    nextMatch: nextByTournament[Number(r.id)] || null,
  }));
};

exports.tournamentDetail = async (id) => {
  const [list] = await db.query(`SELECT id FROM tournaments WHERE id = ?`, [id]);
  if (!list.length) throw new ScoringError("Tournament not found", 404);
  const [summary] = await exports.tournaments({ id });

  const [positions] = await db.query(
    `SELECT r.position, r.decided_by, r.team_id, t.team_name, t.logo FROM tournament_results r JOIN teams t ON t.id = r.team_id WHERE r.tournament_id = ? ORDER BY r.position`,
    [id]
  );
  const [fixtures] = await db.query(
    `SELECT tm.id, tm.match_id, tm.match_no, tm.stage, tm.group_name, tm.round_number, tm.status, tm.team1_id, tm.team2_id, tm.winner_team_id, tm.overs,
            tm.dependent_match1_id, tm.dependent_match2_id, tm.dependent_match1_type, tm.dependent_match2_type,
            DATE_FORMAT(tm.match_date, '%Y-%m-%d') AS match_date, DATE_FORMAT(tm.match_time, '%H:%i') AS match_time,
            t1.team_name AS team1_name, t1.logo AS team1_logo, t2.team_name AS team2_name, t2.logo AS team2_logo,
            m.victory_margin_type, m.victory_margin, m.decided_by, m.status AS match_status
     FROM tournament_matches tm LEFT JOIN teams t1 ON t1.id = tm.team1_id LEFT JOIN teams t2 ON t2.id = tm.team2_id LEFT JOIN matches m ON m.match_id = tm.match_id
     WHERE tm.tournament_id = ? ORDER BY tm.match_no`,
    [id]
  );
  const fixtureMatchIds = fixtures.map((f) => Number(f.match_id)).filter(Boolean);
  const fixtureWatchMap = await tournamentStreamService.buildMatchWatchMap(fixtureMatchIds);

  const fixtureCard = (f) => {
    const watch = f.match_id ? fixtureWatchMap[Number(f.match_id)] : null;
    return {
      fixtureId: f.id,
      matchId: f.status === "completed" || f.status === "live" ? f.match_id : null, // live and finished matches open a scorecard
      matchNo: f.match_no,
      stage: f.stage,
      stageLabel: stageLabel(f.stage, f.group_name, f.round_number),
      group: f.group_name,
      round: f.round_number,
      overs: f.overs != null ? Number(f.overs) : null,
      date: f.match_date,
      time: f.match_time,
      status: f.status,
      winnerTeamId: f.winner_team_id ? Number(f.winner_team_id) : null,
      watchUrl: watch?.watchUrl || null,
      watchOffsetSeconds: watch?.watchOffsetSeconds ?? null,
      dep1Id: f.dependent_match1_id ? Number(f.dependent_match1_id) : null,
      dep2Id: f.dependent_match2_id ? Number(f.dependent_match2_id) : null,
      dep1Type: f.dependent_match1_type || "winner",
      dep2Type: f.dependent_match2_type || "winner",
      team1: f.team1_id ? { id: Number(f.team1_id), name: f.team1_name, logo: f.team1_logo || null } : null,
      team2: f.team2_id ? { id: Number(f.team2_id), name: f.team2_name, logo: f.team2_logo || null } : null,
      result: f.status === "completed" ? resultText({ status: "completed", winner_team_id: f.winner_team_id, victory_margin_type: f.victory_margin_type, victory_margin: f.victory_margin, decided_by: f.decided_by }, { [f.team1_id]: f.team1_name, [f.team2_id]: f.team2_name }) : null,
    };
  };

  const [teamPoints] = await db.query(
    `SELECT tp.team_id, t.team_name, t.logo, SUM(tp.points) AS points
     FROM team_points tp JOIN teams t ON t.id = tp.team_id
     WHERE tp.tournament_id = ?
     GROUP BY tp.team_id, t.team_name, t.logo
     ORDER BY points DESC, t.team_name`,
    [id]
  );
  const [batters, bowlers, live, awardRows, prizes] = await Promise.all([
    playerRanking.leaderboard({ category: "batting", tournamentId: id, limit: 5 }),
    playerRanking.leaderboard({ category: "bowling", tournamentId: id, limit: 5 }),
    exports.liveMatches({ tournamentId: id, limit: 12 }),
    db
      .query(
        `SELECT a.award_key, a.value_text, p.player_id, p.players_name, p.profile_picture, p.team_id, t.team_name
         FROM awards a
         JOIN players_core p ON p.player_id = a.subject_id
         LEFT JOIN teams t ON t.id = p.team_id
         WHERE a.tournament_id = ?
           AND a.subject_type = 'player'
           AND a.status = 'published'
           AND a.rank_no = 1`,
        [id]
      )
      .then(([r]) => r)
      .catch(() => []),
    tournamentPrizeService.listForTournament(id).catch(() => []),
  ]);

  const AWARD_ORDER = [
    "player_of_tournament",
    "tournament_best_batter",
    "tournament_best_bowler",
    "tournament_best_fielder",
  ];
  const awards = awardRows
    .sort((a, b) => {
      const ia = AWARD_ORDER.indexOf(a.award_key);
      const ib = AWARD_ORDER.indexOf(b.award_key);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    })
    .map((a) => ({
      key: a.award_key,
      label: (awardService.LABELS && awardService.LABELS[a.award_key]) || a.award_key,
      playerId: Number(a.player_id),
      playerName: a.players_name,
      photo: a.profile_picture || null,
      teamId: a.team_id ? Number(a.team_id) : null,
      teamName: a.team_name || null,
      valueText: a.value_text || "",
    }));

  return {
    ...summary,
    awards,
    prizes,
    positions: positions.map((p) => ({ position: p.position, teamId: Number(p.team_id), teamName: p.team_name, logo: p.logo || null, decidedBy: p.decided_by })),
    fixtures: fixtures.map(fixtureCard),
    liveMatches: live,
    pointsEarned: teamPoints.map((t) => ({ teamId: Number(t.team_id), teamName: t.team_name, logo: t.logo || null, points: Number(t.points) })),
    topBatters: batters,
    topBowlers: bowlers,
  };
};

/* ---------------------------------- teams ---------------------------------- */

exports.teams = async ({ q } = {}) => {
  const [rows] = await db.query(
    `SELECT t.id, t.team_name, t.logo, v.village_name FROM teams t LEFT JOIN villages v ON v.team_name = t.team_name AND v.status = 'approved'
     ${String(q || "").trim() ? "WHERE t.team_name LIKE ? OR v.village_name LIKE ?" : ""} ORDER BY t.team_name LIMIT 500`,
    String(q || "").trim() ? [like(q), like(q)] : []
  );
  const ranking = await points.teamRankings({ limit: 500 });
  const byId = Object.fromEntries(ranking.map((r) => [r.teamId, r]));
  return rows.map((t) => {
    const r = byId[Number(t.id)];
    return { id: Number(t.id), name: t.team_name, logo: t.logo || null, village: t.village_name || null, rank: r ? r.rank : null, points: r ? r.points : 0, titles: r ? r.titles : 0, played: r ? r.played : 0, won: r ? r.won : 0 };
  });
};

exports.teamProfile = async (teamId) => {
  const [[t]] = await db.query(
    `SELECT t.id, t.team_name, t.logo, t.cover_image, t.tagline, t.bio, t.home_ground, t.founded_year,
            t.instagram_url, t.youtube_url, t.facebook_url, t.contact_phone,
            v.village_name,
            a.id AS admin_id, a.admin_name, a.profile_picture AS admin_photo
     FROM teams t
     LEFT JOIN admins a ON a.id = t.admin_id
     LEFT JOIN villages v ON v.team_name = t.team_name AND v.status = 'approved'
     WHERE t.id = ?`,
    [teamId]
  );
  if (!t) throw new ScoringError("Team not found", 404);
  const ranking = await points.teamRankings({ limit: 500 });
  const mine = ranking.find((r) => r.teamId === Number(teamId));
  const [players] = await db.query(
    `SELECT p.player_id, p.players_name, p.profile_picture, p.date_of_birth,
            p.playing_role, p.batting_style, p.bowling_arm, p.bowling_style,
            p.batting_position, p.is_wicket_keeper, p.jersey_number, p.city, p.bio,
            p.is_banned, p.banned_until,
            COALESCE(sq.is_captain, 0) AS is_captain,
            COALESCE(sq.is_vice_captain, 0) AS is_vice_captain
     FROM players_core p
     LEFT JOIN (
       SELECT player_id, MAX(is_captain) AS is_captain, MAX(is_vice_captain) AS is_vice_captain
       FROM teams_squad
       WHERE team_id = ?
       GROUP BY player_id
     ) sq ON sq.player_id = p.player_id
     WHERE p.team_id = ?
     ORDER BY COALESCE(sq.is_captain, 0) DESC, COALESCE(sq.is_vice_captain, 0) DESC, p.players_name ASC`,
    [teamId, teamId]
  );
  const playerIds = players.map((p) => Number(p.player_id));
  const [honours] = await db.query(
    `SELECT r.position, tr.id, tr.name, DATE_FORMAT(tr.start_date, '%Y') AS year FROM tournament_results r JOIN tournaments tr ON tr.id = r.tournament_id WHERE r.team_id = ? ORDER BY tr.start_date DESC`,
    [teamId]
  );
  const [batters, bowlers, live, upcoming, playerStats] = await Promise.all([
    playerRanking.leaderboard({ category: "batting", teamId, limit: 3 }),
    playerRanking.leaderboard({ category: "bowling", teamId, limit: 3 }),
    exports.liveMatches({ teamId, limit: 6 }),
    exports.upcoming({ teamId, limit: 5 }),
    playerIds.length ? playerRanking.aggregate({ playerIds }) : Promise.resolve([]),
  ]);
  const statsById = Object.fromEntries(playerStats.map((s) => [Number(s.playerId), s]));
  return {
    id: Number(t.id),
    name: t.team_name,
    logo: t.logo || null,
    coverImage: t.cover_image || null,
    village: t.village_name || null,
    tagline: t.tagline || null,
    bio: t.bio || null,
    homeGround: t.home_ground || null,
    foundedYear: t.founded_year != null ? Number(t.founded_year) : null,
    instagramUrl: t.instagram_url || null,
    youtubeUrl: t.youtube_url || null,
    facebookUrl: t.facebook_url || null,
    contactPhone: t.contact_phone || null,
    admin: t.admin_name
      ? { id: Number(t.admin_id), name: t.admin_name, photo: t.admin_photo || null }
      : null,
    rank: mine ? mine.rank : null, points: mine ? mine.points : 0, titles: mine ? mine.titles : 0, played: mine ? mine.played : 0, won: mine ? mine.won : 0,
    players: players.map((p) => {
      const id = Number(p.player_id);
      const s = statsById[id];
      const dob = p.date_of_birth ? dateOnly(p.date_of_birth) : null;
      return {
        id,
        name: p.players_name,
        photo: p.profile_picture || null,
        dateOfBirth: dob,
        age: calcAge(p.date_of_birth),
        playingRole: p.playing_role || null,
        battingStyle: p.batting_style || null,
        bowlingArm: p.bowling_arm || null,
        bowlingStyle: p.bowling_style || null,
        battingPosition: p.batting_position || null,
        isWicketKeeper: !!p.is_wicket_keeper || p.playing_role === "wicket_keeper",
        isCaptain: !!Number(p.is_captain),
        isViceCaptain: !!Number(p.is_vice_captain),
        jerseyNumber: p.jersey_number == null ? null : Number(p.jersey_number),
        city: p.city || null,
        bio: p.bio || null,
        stats: s
          ? {
              matches: s.matches,
              runs: s.runs,
              average: s.average,
              strikeRate: s.strikeRate,
              highest: s.highest,
              wickets: s.wickets,
              overs: s.overs,
              economy: s.economy,
              catches: s.catches,
              stumpings: s.stumpings,
              derivedRole: s.role,
            }
          : {
              matches: 0,
              runs: 0,
              average: null,
              strikeRate: null,
              highest: 0,
              wickets: 0,
              overs: "0.0",
              economy: null,
              catches: 0,
              stumpings: 0,
              derivedRole: null,
            },
      };
    }),
    honours: honours.map((h) => ({ tournamentId: h.id, tournament: h.name, year: Number(h.year), position: h.position })),
    topBatters: batters,
    topBowlers: bowlers,
    live,
    upcoming,
  };
};

/* ---------------------------------- overview ---------------------------------- */

exports.overview = async () => {
  const [[counts]] = await db.query(
    `SELECT (SELECT COUNT(*) FROM teams) AS teams, (SELECT COUNT(*) FROM players_core) AS players,
            (SELECT COUNT(*) FROM tournaments) AS tournaments, (SELECT COUNT(*) FROM matches WHERE status = 'completed') AS matches`
  );
  const [topTeams, batters, bowlers, recent, live, upcoming, tournaments, notices] = await Promise.all([
    points.teamRankings({ limit: 5 }),
    playerRanking.leaderboard({ category: "batting", limit: 5 }),
    playerRanking.leaderboard({ category: "bowling", limit: 5 }),
    exports.matches({ pageSize: 6 }),
    exports.liveMatches({ limit: 12 }),
    exports.upcoming({ limit: 6 }),
    exports.tournaments({}),
    announcements.listActive(3),
  ]);
  const liveByTournament = {};
  live.forEach((m) => {
    const tid = Number(m.tournamentId);
    if (tid) (liveByTournament[tid] ||= []).push(m);
  });
  const rankOrder = { live: 0, in_progress: 1, upcoming: 2, completed: 3 };
  const featuredTournaments = tournaments
    .map((t) => ({
      ...t,
      liveMatches: liveByTournament[Number(t.id)] || [],
      status: (liveByTournament[Number(t.id)] || []).length > 0 ? "live" : t.status,
    }))
    .sort((a, b) => {
      const ra = rankOrder[a.status] ?? 4;
      const rb = rankOrder[b.status] ?? 4;
      if (ra !== rb) return ra - rb;
      // Upcoming tournaments soonest first; others newest first
      const da = a.startDate ? new Date(a.startDate).getTime() : 0;
      const dbTime = b.startDate ? new Date(b.startDate).getTime() : 0;
      return a.status === "upcoming" ? da - dbTime : dbTime - da;
    })
    .slice(0, 6);
  let monthlyStars = null;
  try {
    monthlyStars = await monthlyCards.latestPublished();
  } catch {
    monthlyStars = null;
  }
  return {
    counts: { teams: Number(counts.teams), players: Number(counts.players), tournaments: Number(counts.tournaments), matches: Number(counts.matches) },
    topTeams, topBatters: batters, topBowlers: bowlers,
    recentResults: recent.items,
    live,
    upcoming,
    featuredTournaments,
    champions: tournaments.filter((t) => t.status === "completed").slice(0, 4),
    announcements: notices,
    monthlyStars,
  };
};

exports.rankings = async ({ scope = "teams", season, category } = {}) => {
  if (scope === "players") return { category: category || "batting", season: Number(season) || null, items: await playerRanking.leaderboard({ category, season, limit: 50 }) };
  return { season: Number(season) || null, seasons: await points.seasons(), items: await points.teamRankings({ season, limit: 200 }) };
};

/** Public alphabetical players directory (NO private contact fields). Supports search by player/team name & role filter. */
exports.players = async ({ q, role, page = 1, pageSize = 32 } = {}) => {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeSize = Math.min(Math.max(parseInt(pageSize, 10) || 32, 8), 80);
  const offset = (safePage - 1) * safeSize;

  const where = [];
  const params = [];

  const term = String(q || "").trim();
  if (term) {
    const like = `%${term}%`;
    where.push("(p.players_name LIKE ? OR t.team_name LIKE ? OR p.city LIKE ?)");
    params.push(like, like, like);
  }

  const r = String(role || "").trim();
  if (r === "wicket_keeper") {
    where.push("(p.playing_role = 'wicket_keeper' OR p.is_wicket_keeper = 1)");
  } else if (["batsman", "bowler", "all_rounder"].includes(r)) {
    where.push("p.playing_role = ?");
    params.push(r);
  }

  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

  const [[countRow]] = await db.query(
    `SELECT COUNT(*) AS n
     FROM players_core p
     LEFT JOIN teams t ON t.id = p.team_id
     ${whereSql}`,
    params
  );

  const [rows] = await db.query(
    `SELECT p.player_id, p.players_name, p.profile_picture, p.jersey_number, p.city,
            p.playing_role, p.is_wicket_keeper, p.team_id,
            t.team_name, t.logo AS team_logo,
            COALESCE(st.matches, 0) AS matches,
            COALESCE(st.runs, 0) AS runs,
            COALESCE(st.wickets, 0) AS wickets
     FROM players_core p
     LEFT JOIN teams t ON t.id = p.team_id
     LEFT JOIN (
       SELECT player_id,
              COUNT(DISTINCT match_id) AS matches,
              SUM(runs) AS runs,
              SUM(wickets) AS wickets
       FROM player_match_stats
       GROUP BY player_id
     ) st ON st.player_id = p.player_id
     ${whereSql}
     ORDER BY LOWER(COALESCE(NULLIF(TRIM(p.players_name), ''), 'zzz')) ASC, p.player_id ASC
     LIMIT ? OFFSET ?`,
    [...params, safeSize, offset]
  );

  return {
    total: Number(countRow.n) || 0,
    page: safePage,
    pageSize: safeSize,
    items: rows.map((row) => ({
      playerId: Number(row.player_id),
      name: row.players_name || `Player #${row.player_id}`,
      photo: row.profile_picture || null,
      jerseyNumber: row.jersey_number ?? null,
      city: row.city || null,
      playingRole: row.playing_role || null,
      isWicketKeeper: !!row.is_wicket_keeper,
      teamId: row.team_id ? Number(row.team_id) : null,
      teamName: row.team_name || null,
      teamLogo: row.team_logo || null,
      matches: Number(row.matches) || 0,
      runs: Number(row.runs) || 0,
      wickets: Number(row.wickets) || 0,
    })),
  };
};
