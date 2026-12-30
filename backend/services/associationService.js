// The association's view of everything: all teams, all players, all schedules, and changing the season plan.

const db = require("../dbconfigure");
const { ScoringError } = require("../utils/errors");
const points = require("./pointsService");
const ratings = require("./ratingService");
const notifications = require("./notificationService");
const achievements = require("./achievementService");
const { addDays } = require("../utils/scheduleRules");

const like = (q) => `%${String(q || "").trim().replace(/[%_]/g, "")}%`;
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s)) && !Number.isNaN(Date.parse(s));
const day = (v) => (v instanceof Date ? `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, "0")}-${String(v.getDate()).padStart(2, "0")}` : String(v).slice(0, 10));

/* ---------------------------------- teams ---------------------------------- */

exports.teams = async ({ q } = {}) => {
  const text = String(q || "").trim();
  const [rows] = await db.query(
    `SELECT t.id, t.team_name, t.logo, t.contact_phone, a.admin_name, a.email, a.phone, v.village_name,
       (SELECT COUNT(*) FROM players_core p WHERE p.team_id = t.id) AS players,
       (SELECT COUNT(*) FROM tournament_participants tp WHERE tp.team_id = t.id AND tp.status <> 'cancelled') AS tournaments,
       (SELECT b.id FROM bans b WHERE b.subject_type = 'team' AND b.subject_id = t.id AND b.revoked_at IS NULL AND b.starts_on <= CURDATE() AND (b.ends_on IS NULL OR b.ends_on >= CURDATE()) ORDER BY b.id DESC LIMIT 1) AS active_ban_id,
       (SELECT b.reason FROM bans b WHERE b.subject_type = 'team' AND b.subject_id = t.id AND b.revoked_at IS NULL AND b.starts_on <= CURDATE() AND (b.ends_on IS NULL OR b.ends_on >= CURDATE()) ORDER BY b.id DESC LIMIT 1) AS active_ban_reason
     FROM teams t LEFT JOIN admins a ON a.id = t.admin_id LEFT JOIN villages v ON v.team_name = t.team_name AND v.status = 'approved'
     ${text ? "WHERE t.team_name LIKE ? OR v.village_name LIKE ? OR a.admin_name LIKE ?" : ""} ORDER BY t.team_name LIMIT 500`,
    text ? [like(text), like(text), like(text)] : []
  );

  const [leaders] = await db.query(
    `SELECT sq.team_id, p.player_id, p.players_name, p.mobile_number, p.email, p.profile_picture,
            MAX(sq.is_captain) AS is_captain, MAX(sq.is_vice_captain) AS is_vice_captain
     FROM teams_squad sq
     JOIN players_core p ON p.player_id = sq.player_id
     WHERE sq.is_captain = 1 OR sq.is_vice_captain = 1
     GROUP BY sq.team_id, p.player_id, p.players_name, p.mobile_number, p.email, p.profile_picture`
  ).catch(() => [[]]);
  const capByTeam = {};
  const vcByTeam = {};
  for (const r of leaders) {
    const tid = Number(r.team_id);
    const info = { id: Number(r.player_id), name: r.players_name || null, phone: r.mobile_number || null, email: r.email || null, photo: r.profile_picture || null };
    if (Number(r.is_captain) && !capByTeam[tid]) capByTeam[tid] = info;
    if (Number(r.is_vice_captain) && !vcByTeam[tid]) vcByTeam[tid] = info;
  }

  const [ranking, badgeSummary, revoked] = await Promise.all([
    points.teamRankings({ limit: 500 }),
    achievements.publicSummary().catch(() => ({ teams: {}, players: {} })),
    achievements.getRevokedSet().catch(() => ({ byTeam: new Map(), byPlayer: new Map() })),
  ]);
  const byId = Object.fromEntries(ranking.map((r) => [r.teamId, r]));
  const [[pending]] = await db.query(`SELECT COUNT(*) AS n FROM villages WHERE status = 'pending'`);
  return {
    pendingRequests: Number(pending.n),
    items: rows.map((t) => {
      const tid = Number(t.id);
      const r = byId[tid];
      return {
        id: tid, name: t.team_name, logo: t.logo || null, village: t.village_name || null,
        contactPhone: t.contact_phone || null,
        admin: { name: t.admin_name || null, email: t.email || null, phone: t.phone || null },
        captain: capByTeam[tid] || null,
        viceCaptain: vcByTeam[tid] || null,
        players: Number(t.players), tournaments: Number(t.tournaments),
        banned: Boolean(t.active_ban_id),
        banId: t.active_ban_id ? Number(t.active_ban_id) : null,
        banReason: t.active_ban_reason || null,
        badges: badgeSummary.teams[tid] || [],
        revokedBadges: revoked.byTeam.get(tid) || [],
        rank: r ? r.rank : null, points: r ? r.points : 0, titles: r ? r.titles : 0, played: r ? r.played : 0, won: r ? r.won : 0,
      };
    }),
  };
};

/* --------------------------------- players --------------------------------- */

exports.players = async ({ q, teamId, page = 1, pageSize = 25 } = {}) => {
  const size = Math.min(Math.max(parseInt(pageSize, 10) || 25, 1), 100);
  const pg = Math.max(parseInt(page, 10) || 1, 1);
  const where = [];
  const params = [];
  if (String(q || "").trim()) {
    where.push("(p.players_name LIKE ? OR p.mobile_number LIKE ? OR p.email LIKE ?)");
    params.push(like(q), like(q), like(q));
  }
  if (Number(teamId)) {
    where.push("p.team_id = ?");
    params.push(Number(teamId));
  }
  const cond = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const [[count]] = await db.query(`SELECT COUNT(*) AS n FROM players_core p ${cond}`, params);
  const [rows] = await db.query(
    `SELECT p.player_id, p.players_name, p.mobile_number, p.email, p.profile_picture, p.playing_role, p.is_banned, p.banned_until, p.team_id, t.team_name,
       (SELECT MAX(sq.is_captain) FROM teams_squad sq WHERE sq.player_id = p.player_id AND sq.team_id = p.team_id) AS is_captain,
       (SELECT MAX(sq.is_vice_captain) FROM teams_squad sq WHERE sq.player_id = p.player_id AND sq.team_id = p.team_id) AS is_vice_captain,
       (SELECT b.id FROM bans b WHERE b.subject_type = 'player' AND b.subject_id = p.player_id AND b.revoked_at IS NULL AND b.starts_on <= CURDATE() AND (b.ends_on IS NULL OR b.ends_on >= CURDATE()) ORDER BY b.id DESC LIMIT 1) AS active_ban_id,
       (SELECT b.reason FROM bans b WHERE b.subject_type = 'player' AND b.subject_id = p.player_id AND b.revoked_at IS NULL AND b.starts_on <= CURDATE() AND (b.ends_on IS NULL OR b.ends_on >= CURDATE()) ORDER BY b.id DESC LIMIT 1) AS active_ban_reason,
       (SELECT COUNT(*) FROM player_match_stats s WHERE s.player_id = p.player_id AND s.in_xi = 1) AS matches,
       (SELECT COALESCE(SUM(s.runs), 0) FROM player_match_stats s WHERE s.player_id = p.player_id) AS runs,
       (SELECT COALESCE(SUM(s.wickets), 0) FROM player_match_stats s WHERE s.player_id = p.player_id) AS wickets
     FROM players_core p LEFT JOIN teams t ON t.id = p.team_id ${cond} ORDER BY p.players_name LIMIT ? OFFSET ?`,
    [...params, size, (pg - 1) * size]
  );
  const [rated, badgeSummary, revoked] = await Promise.all([
    ratings.all({}),
    achievements.publicSummary().catch(() => ({ teams: {}, players: {} })),
    achievements.getRevokedSet().catch(() => ({ byTeam: new Map(), byPlayer: new Map() })),
  ]);
  const byId = Object.fromEntries(rated.map((r) => [r.playerId, r]));
  const now = new Date();
  return {
    total: Number(count.n), page: pg, pageSize: size,
    items: rows.map((p) => {
      const pid = Number(p.player_id);
      return {
        id: pid, name: p.players_name, mobile: p.mobile_number, email: p.email, photo: p.profile_picture || null,
        playingRole: p.playing_role || null,
        isCaptain: Boolean(Number(p.is_captain)),
        isViceCaptain: Boolean(Number(p.is_vice_captain)),
        teamId: p.team_id ? Number(p.team_id) : null, teamName: p.team_name || null,
        banned: (!!p.is_banned && (!p.banned_until || new Date(p.banned_until) > now)) || Boolean(p.active_ban_id),
        bannedUntil: p.banned_until ? day(p.banned_until) : null,
        banId: p.active_ban_id ? Number(p.active_ban_id) : null,
        banReason: p.active_ban_reason || null,
        badges: badgeSummary.players[pid] || [],
        revokedBadges: revoked.byPlayer.get(pid) || [],
        matches: Number(p.matches), runs: Number(p.runs), wickets: Number(p.wickets), rating: byId[pid] ? byId[pid].overall : null,
      };
    }),
  };
};

/* -------------------------------- schedules -------------------------------- */

/** Every fixture and every reserved hosting date, for the association's calendar. */
exports.schedules = async ({ from, to, tournamentId } = {}) => {
  const where = ["tm.match_date IS NOT NULL"];
  const params = [];
  if (from && isDate(from)) { where.push("tm.match_date >= ?"); params.push(from); }
  if (to && isDate(to)) { where.push("tm.match_date < DATE_ADD(?, INTERVAL 1 DAY)"); params.push(to); }
  if (Number(tournamentId)) { where.push("tm.tournament_id = ?"); params.push(Number(tournamentId)); }
  const [fixtures] = await db.query(
    `SELECT tm.id, tm.match_no, tm.stage, tm.group_name, tm.status, tm.venue, tm.tournament_id, tr.name AS tournament_name,
       DATE_FORMAT(tm.match_date, '%Y-%m-%d') AS d, DATE_FORMAT(tm.match_time, '%H:%i') AS t, t1.team_name AS team1_name, t2.team_name AS team2_name
     FROM tournament_matches tm JOIN tournaments tr ON tr.id = tm.tournament_id LEFT JOIN teams t1 ON t1.id = tm.team1_id LEFT JOIN teams t2 ON t2.id = tm.team2_id
     WHERE ${where.join(" AND ")} ORDER BY tm.match_date, tm.match_time, tm.match_no LIMIT 1000`,
    params
  );
  const [reservations] = await db.query(
    `SELECT s.id, s.start_date, s.end_date, s.reserved_days, s.status, s.tournament_id, tm.team_name AS host, tr.name AS tournament_name
     FROM tentative_tournament_schedules s LEFT JOIN teams tm ON tm.admin_id = s.organizer_admin_id LEFT JOIN tournaments tr ON tr.id = s.tournament_id
     ORDER BY s.start_date`
  );
  return {
    fixtures: fixtures.map((f) => ({
      id: f.id, matchNo: f.match_no, stage: f.stage, group: f.group_name, status: f.status, venue: f.venue || null, date: f.d, time: f.t,
      tournamentId: f.tournament_id, tournament: f.tournament_name, team1: f.team1_name || null, team2: f.team2_name || null,
    })),
    reservations: reservations.map((r) => ({
      id: r.id, startDate: day(r.start_date), endDate: day(r.end_date), days: r.reserved_days, status: r.status,
      host: r.host || null, tournamentId: r.tournament_id || null, tournament: r.tournament_name || null,
    })),
  };
};

/* ----------------------------- season plan changes ----------------------------- */

async function reservation(id) {
  const [[r]] = await db.query(
    `SELECT s.*, (SELECT t.id FROM teams t WHERE t.admin_id = s.organizer_admin_id LIMIT 1) AS team_id FROM tentative_tournament_schedules s WHERE s.id = ?`,
    [id]
  );
  if (!r) throw new ScoringError("Reservation not found", 404);
  return r;
}

/** Move a reservation that is still only reserved (no tournament made from it yet). */
exports.moveReservation = async (id, { startDate, reservedDays }) => {
  const r = await reservation(id);
  if (r.status !== "pending") throw new ScoringError(r.status === "cancelled" ? "This reservation was cancelled" : "The host has already created a tournament on these dates", 409);
  if (!isDate(startDate)) throw new ScoringError("Choose the new first day");
  const days = reservedDays === undefined || reservedDays === "" ? Number(r.reserved_days) : parseInt(reservedDays, 10);
  if (!Number.isInteger(days) || days < 1 || days > 7) throw new ScoringError("Reserve between 1 and 7 days");
  const end = addDays(startDate, days - 1);
  await db.query(`UPDATE tentative_tournament_schedules SET start_date = ?, end_date = ?, reserved_days = ? WHERE id = ?`, [startDate, end, days, id]);
  if (r.team_id) {
    await notifications.notifyTeams(db, [r.team_id], {
      type: "season_plan",
      title: "Your hosting dates were moved",
      body: `Your tournament is now planned for ${startDate} to ${end} (it was ${day(r.start_date)} to ${day(r.end_date)}).`,
      link: "hosting",
      dedupeKey: `hosting-moved:${id}:${startDate}`,
    });
  }
  return { id: Number(id), startDate, endDate: end, days };
};

exports.cancelReservation = async (id, reason) => {
  const r = await reservation(id);
  if (r.status === "cancelled") throw new ScoringError("Already cancelled", 409);
  if (r.status !== "pending") throw new ScoringError("The host has already created a tournament on these dates, so it cannot be cancelled here", 409);
  await db.query(`UPDATE tentative_tournament_schedules SET status = 'cancelled' WHERE id = ?`, [id]);
  if (r.team_id) {
    await notifications.notifyTeams(db, [r.team_id], {
      type: "season_plan",
      title: "Your hosting dates were cancelled",
      body: `${day(r.start_date)} to ${day(r.end_date)} is no longer reserved for your team.${reason ? ` Reason: ${String(reason).slice(0, 200)}` : ""}`,
      link: "hosting",
      dedupeKey: `hosting-cancelled:${id}`,
    });
  }
  return { cancelled: Number(id) };
};

/* ------------------------- bulk team registration ------------------------- */

const ACTIVE_PARTICIPANT_SQL = "status NOT IN ('cancelled', 'rejected')";

exports.bulkEntryTournaments = async () => {
  const [rows] = await db.query(
    `SELECT t.id, t.name, t.venue, t.status, t.organizing_team,
            DATE_FORMAT(t.start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(t.end_date, '%Y-%m-%d') AS end_date,
            COALESCE(t.total_slots, 32) AS total_slots,
            (SELECT COUNT(*) FROM tournament_participants tp WHERE tp.tournament_id = t.id AND tp.${ACTIVE_PARTICIPANT_SQL}) AS applied_count,
            (SELECT COUNT(*) FROM tournament_participants tp WHERE tp.tournament_id = t.id AND tp.status = 'confirmed') AS confirmed_count
     FROM tournaments t
     ORDER BY
       (CASE WHEN t.status = 'open' THEN 0 WHEN t.status IN ('pending', 'in_progress', 'live') THEN 1 ELSE 2 END),
       t.start_date DESC, t.id DESC
     LIMIT 100`
  );
  return rows.map((r) => {
    const totalSlots = Number(r.total_slots) || 32;
    const appliedCount = Number(r.applied_count) || 0;
    return {
      id: Number(r.id),
      name: r.name || "Untitled tournament",
      venue: r.venue || null,
      status: r.status || "pending",
      organizingTeam: r.organizing_team || null,
      startDate: r.start_date || null,
      endDate: r.end_date || null,
      totalSlots,
      appliedCount,
      confirmedCount: Number(r.confirmed_count) || 0,
      availableSlots: Math.max(0, totalSlots - appliedCount),
    };
  });
};

exports.bulkEntryTeams = async (tournamentId) => {
  const [[t]] = await db.query(
    `SELECT id, name, venue, status, organizing_team,
            DATE_FORMAT(start_date, '%Y-%m-%d') AS start_date,
            DATE_FORMAT(end_date, '%Y-%m-%d') AS end_date,
            COALESCE(total_slots, 32) AS total_slots
     FROM tournaments WHERE id = ?`,
    [tournamentId]
  );
  if (!t) throw new ScoringError("Tournament not found", 404);

  const [rows] = await db.query(
    `SELECT tm.id, tm.team_name, tm.logo, v.village_name, a.admin_name,
            (SELECT COUNT(*) FROM players_core p WHERE p.team_id = tm.id) AS player_count,
            (SELECT COUNT(*) FROM bans b
              WHERE b.subject_type = 'team' AND b.subject_id = tm.id
                AND b.revoked_at IS NULL AND b.starts_on <= CURDATE()
                AND (b.ends_on IS NULL OR b.ends_on >= CURDATE())) AS banned,
            tp.status AS participant_status,
            tp.group_name,
            (SELECT COUNT(*) FROM tournament_matches m
              WHERE m.tournament_id = ? AND (m.team1_id = tm.id OR m.team2_id = tm.id)) AS fixture_count
     FROM teams tm
     LEFT JOIN admins a ON a.id = tm.admin_id
     LEFT JOIN villages v ON v.team_name = tm.team_name AND v.status = 'approved'
     LEFT JOIN tournament_participants tp ON tp.tournament_id = ? AND tp.team_id = tm.id
     ORDER BY tm.team_name ASC`,
    [tournamentId, tournamentId]
  );

  const items = rows.map((r) => {
    const pStatus = r.participant_status && r.participant_status !== "cancelled" && r.participant_status !== "rejected"
      ? r.participant_status
      : null;
    return {
      id: Number(r.id),
      name: r.team_name,
      logo: r.logo || null,
      village: r.village_name || null,
      adminName: r.admin_name || null,
      players: Number(r.player_count) || 0,
      banned: Number(r.banned) > 0,
      participantStatus: pStatus,
      groupName: pStatus ? r.group_name || null : null,
      hasFixtures: Number(r.fixture_count) > 0,
    };
  });

  const appliedCount = items.filter((x) => x.participantStatus !== null).length;
  const totalSlots = Number(t.total_slots) || 32;

  return {
    tournament: {
      id: Number(t.id),
      name: t.name || "Untitled tournament",
      venue: t.venue || null,
      status: t.status || "pending",
      organizingTeam: t.organizing_team || null,
      startDate: t.start_date || null,
      endDate: t.end_date || null,
      totalSlots,
      appliedCount,
      availableSlots: Math.max(0, totalSlots - appliedCount),
    },
    items,
  };
};

exports.bulkApplyTeams = async (tournamentId, { teamIds, status = "confirmed" } = {}) => {
  const uniqueIds = [...new Set((Array.isArray(teamIds) ? teamIds : []).map((x) => parseInt(x, 10)).filter((n) => Number.isInteger(n) && n > 0))];
  if (!uniqueIds.length) throw new ScoringError("Select at least one team to register");

  const nextStatus = status === "payment_pending" ? "payment_pending" : "confirmed";

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [[t]] = await conn.query(
      `SELECT id, name, COALESCE(total_slots, 32) AS total_slots, status FROM tournaments WHERE id = ? FOR UPDATE`,
      [tournamentId]
    );
    if (!t) throw new ScoringError("Tournament not found", 404);

    const totalSlots = Number(t.total_slots) || 32;
    const [[takenRow]] = await conn.query(
      `SELECT COUNT(*) AS n FROM tournament_participants WHERE tournament_id = ? AND ${ACTIVE_PARTICIPANT_SQL}`,
      [tournamentId]
    );
    let currentCount = Number(takenRow.n) || 0;

    // Load selected teams + ban state + existing participant row
    const [teamRows] = await conn.query(
      `SELECT tm.id, tm.team_name,
              (SELECT COUNT(*) FROM bans b
                WHERE b.subject_type = 'team' AND b.subject_id = tm.id
                  AND b.revoked_at IS NULL AND b.starts_on <= CURDATE()
                  AND (b.ends_on IS NULL OR b.ends_on >= CURDATE())) AS banned,
              tp.id AS participant_id,
              tp.status AS participant_status
       FROM teams tm
       LEFT JOIN tournament_participants tp ON tp.tournament_id = ? AND tp.team_id = tm.id
       WHERE tm.id IN (?)`,
      [tournamentId, uniqueIds]
    );
    const byId = new Map(teamRows.map((r) => [Number(r.id), r]));

    const added = [];
    const skipped = [];
    const toInsert = [];

    for (const tid of uniqueIds) {
      const row = byId.get(tid);
      if (!row) {
        skipped.push({ teamId: tid, name: `Team #${tid}`, reason: "Not found" });
        continue;
      }
      if (row.participant_status && row.participant_status !== "cancelled" && row.participant_status !== "rejected") {
        skipped.push({ teamId: tid, name: row.team_name, reason: "Already registered" });
        continue;
      }
      if (Number(row.banned) > 0) {
        skipped.push({ teamId: tid, name: row.team_name, reason: "Team is banned" });
        continue;
      }
      toInsert.push(row);
    }

    const remainingSlots = Math.max(0, totalSlots - currentCount);
    if (toInsert.length > remainingSlots) {
      throw new ScoringError(
        `Only ${remainingSlots} slot${remainingSlots === 1 ? "" : "s"} left in this tournament, but ${toInsert.length} new team${toInsert.length === 1 ? "" : "s"} were selected.`,
        409
      );
    }

    for (const row of toInsert) {
      if (row.participant_id) {
        await conn.query(
          `UPDATE tournament_participants SET status = ?, group_name = NULL, created_at = NOW() WHERE id = ?`,
          [nextStatus, row.participant_id]
        );
      } else {
        await conn.query(
          `INSERT INTO tournament_participants (tournament_id, team_id, status, created_at) VALUES (?, ?, ?, NOW())`,
          [tournamentId, row.id, nextStatus]
        );
      }
      added.push({ teamId: Number(row.id), name: row.team_name });
      currentCount += 1;
    }

    const availableSlots = Math.max(0, totalSlots - currentCount);
    await conn.query(`UPDATE tournaments SET available_slots = ? WHERE id = ?`, [availableSlots, tournamentId]);

    await conn.commit();
    return {
      added,
      skipped,
      status: nextStatus,
      appliedCount: currentCount,
      totalSlots,
      availableSlots,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

exports.bulkRemoveParticipant = async (tournamentId, teamId) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [[t]] = await conn.query(
      `SELECT id, COALESCE(total_slots, 32) AS total_slots FROM tournaments WHERE id = ? FOR UPDATE`,
      [tournamentId]
    );
    if (!t) throw new ScoringError("Tournament not found", 404);

    const [[fx]] = await conn.query(
      `SELECT COUNT(*) AS n FROM tournament_matches WHERE tournament_id = ? AND (team1_id = ? OR team2_id = ?)`,
      [tournamentId, teamId, teamId]
    );
    if (Number(fx.n) > 0) {
      throw new ScoringError("Cannot remove this team because it already has matches in the schedule", 409);
    }

    const [res] = await conn.query(
      `UPDATE tournament_participants SET status = 'cancelled', group_name = NULL WHERE tournament_id = ? AND team_id = ? AND ${ACTIVE_PARTICIPANT_SQL}`,
      [tournamentId, teamId]
    );
    if (res.affectedRows === 0) throw new ScoringError("Team is not registered in this tournament", 404);

    const [[takenRow]] = await conn.query(
      `SELECT COUNT(*) AS n FROM tournament_participants WHERE tournament_id = ? AND ${ACTIVE_PARTICIPANT_SQL}`,
      [tournamentId]
    );
    const totalSlots = Number(t.total_slots) || 32;
    const appliedCount = Number(takenRow.n) || 0;
    const availableSlots = Math.max(0, totalSlots - appliedCount);

    await conn.query(`UPDATE tournaments SET available_slots = ? WHERE id = ?`, [availableSlots, tournamentId]);

    await conn.commit();
    return { removed: Number(teamId), appliedCount, totalSlots, availableSlots };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};
