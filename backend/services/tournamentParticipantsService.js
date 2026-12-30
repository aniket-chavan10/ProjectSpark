// services/tournamentParticipantsService.js
const db = require('../dbconfigure');
const banService = require('./banService');

exports.getOpenTournamentsForAdmin = async (teamId) => {
  const [rows] = await db.query(`
    SELECT t.*,
      DATE_FORMAT(t.start_date, '%Y-%m-%d') AS start_date_str,
      DATE_FORMAT(t.end_date, '%Y-%m-%d') AS end_date_str,
      DATE_FORMAT(t.application_deadline, '%Y-%m-%d') AS deadline_str,
      CASE WHEN tp.id IS NOT NULL THEN 1 ELSE 0 END AS already_applied,
      GREATEST(0, COALESCE(t.total_slots, 32) - COALESCE(ac.applied_count, 0)) AS computed_slots,
      CASE WHEN t.application_deadline IS NOT NULL AND t.application_deadline < CURDATE() THEN 1 ELSE 0 END AS deadline_passed
    FROM tournaments t
    LEFT JOIN tournament_participants tp
      ON t.id = tp.tournament_id AND tp.team_id = ? AND tp.status NOT IN ('cancelled', 'rejected')
    LEFT JOIN (
      SELECT tournament_id, COUNT(*) AS applied_count
      FROM tournament_participants
      WHERE status NOT IN ('cancelled', 'rejected')
      GROUP BY tournament_id
    ) ac ON t.id = ac.tournament_id
    WHERE t.status = 'open'
    ORDER BY
      (CASE WHEN tp.id IS NOT NULL THEN 0 ELSE 1 END),
      (CASE WHEN t.application_deadline IS NOT NULL AND t.application_deadline < CURDATE() THEN 1 ELSE 0 END),
      t.start_date ASC,
      t.id DESC
  `, [teamId]);

  return rows.map((r) => ({
    ...r,
    available_slots: Number(r.computed_slots),
    already_applied: Number(r.already_applied) === 1,
    deadline_passed: Number(r.deadline_passed) === 1,
  }));
};

/**
 * Register a team. The first 32 teams get in: the tournament row is locked while we check and
 * take the slot, so two teams applying for the last slot cannot both get it.
 */
exports.applyForTournament = async (tournamentId, teamId) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [tournamentRows] = await conn.query(`
      SELECT available_slots, total_slots, status,
             (application_deadline IS NULL OR application_deadline >= CURDATE()) AS accepting
      FROM tournaments WHERE id = ? FOR UPDATE`, [tournamentId]);

    if (!tournamentRows.length) throw new Error('Tournament not found');
    await banService.assertTeamNotBanned(conn, teamId, 'register for a tournament');

    const t = tournamentRows[0];
    if (t.status !== 'open') throw new Error('Tournament is not open');
    if (!Number(t.accepting)) throw new Error('Registration is closed for this tournament');

    const [[taken]] = await conn.query(`
      SELECT COUNT(*) AS n FROM tournament_participants
      WHERE tournament_id = ? AND status NOT IN ('cancelled', 'rejected')`, [tournamentId]);
    const totalSlots = Number(t.total_slots || 32);
    if (Number(taken.n) >= totalSlots) throw new Error(`All ${totalSlots} places are taken`);

    const [exists] = await conn.query(`
      SELECT id FROM tournament_participants
      WHERE tournament_id = ? AND team_id = ? AND status NOT IN ('cancelled', 'rejected')`, [tournamentId, teamId]);
    if (exists.length) throw new Error('This team has already registered');

    await conn.query(`
      INSERT INTO tournament_participants (tournament_id, team_id, status, created_at)
      VALUES (?, ?, 'payment_pending', NOW())`, [tournamentId, teamId]);

    await conn.query(`
      UPDATE tournaments SET available_slots = GREATEST(0, total_slots - ?)
      WHERE id = ?`, [Number(taken.n) + 1, tournamentId]);

    await conn.commit();
    return { message: 'Registered successfully' };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};
