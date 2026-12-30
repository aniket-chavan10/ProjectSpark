// A team admin manages the players of their own team. The team always comes from the login, never from the request.

const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const db = require("../dbconfigure");
const dateOnly = require("../utils/dateOnly");
const { ScoringError } = require("../utils/errors");

const PLAYING_ROLES = new Set(["batsman", "bowler", "all_rounder", "wicket_keeper"]);
const BATTING_STYLES = new Set(["right_hand", "left_hand"]);
const BOWLING_ARMS = new Set(["right_arm", "left_arm"]);
const BOWLING_STYLES = new Set([
  "fast",
  "medium_fast",
  "medium",
  "off_spin",
  "leg_spin",
  "slow_orthodox",
  "chinaman",
]);
const BATTING_POSITIONS = new Set(["opener", "top_order", "middle_order", "finisher", "lower_order"]);

const PLAYER_SELECT = `
  player_id, players_name, first_name, middle_name, last_name,
  mobile_number, email, profile_picture, date_of_birth,
  playing_role, batting_style, bowling_arm, bowling_style,
  batting_position, is_wicket_keeper, jersey_number, city, bio,
  is_banned, banned_until
`;

function splitName(full = "") {
  const parts = String(full || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: "", middleName: "", lastName: "" };
  if (parts.length === 1) return { firstName: parts[0], middleName: "", lastName: "" };
  if (parts.length === 2) return { firstName: parts[0], middleName: "", lastName: parts[1] };
  return { firstName: parts[0], middleName: parts.slice(1, -1).join(" "), lastName: parts[parts.length - 1] };
}

const card = (p) => {
  const fallback = splitName(p.players_name);
  const firstName = p.first_name || fallback.firstName || null;
  const middleName = p.middle_name != null && p.middle_name !== "" ? p.middle_name : p.first_name ? null : fallback.middleName || null;
  const lastName = p.last_name != null && p.last_name !== "" ? p.last_name : p.first_name ? null : fallback.lastName || null;
  return {
    id: Number(p.player_id),
    name: p.players_name,
    firstName,
    middleName,
    lastName,
    mobile: p.mobile_number || null,
    email: p.email || null,
    photo: p.profile_picture || null,
    dateOfBirth: p.date_of_birth ? dateOnly(p.date_of_birth) : null,
    playingRole: p.playing_role || null,
    battingStyle: p.batting_style || null,
    bowlingArm: p.bowling_arm || null,
    bowlingStyle: p.bowling_style || null,
    battingPosition: p.batting_position || null,
    isWicketKeeper: !!p.is_wicket_keeper || p.playing_role === "wicket_keeper",
    jerseyNumber: p.jersey_number == null ? null : Number(p.jersey_number),
    city: p.city || null,
    bio: p.bio || null,
    banned: !!p.is_banned && (!p.banned_until || new Date(p.banned_until) > new Date()),
  };
};

const cleanPart = (v, max = 60) => String(v || "").trim().replace(/\s+/g, " ").slice(0, max);

/** "98765 43210", "+91 98765-43210" -> "9876543210" (10 digits) */
function cleanMobile(raw) {
  let digits = String(raw || "").replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (!/^\d{10}$/.test(digits)) throw new ScoringError("Enter a 10-digit mobile number");
  return digits;
}

function cleanDate(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new ScoringError("Enter a valid date of birth");
  const d = new Date(`${s}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw new ScoringError("Enter a valid date of birth");
  const today = new Date().toISOString().slice(0, 10);
  if (s > today) throw new ScoringError("Date of birth cannot be in the future");
  if (s < "1920-01-01") throw new ScoringError("Enter a valid date of birth");
  return s;
}

function cleanEnum(raw, allowed, label) {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (!allowed.has(s)) throw new ScoringError(`Invalid ${label}`);
  return s;
}

function cleanJersey(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (!/^\d{1,3}$/.test(s)) throw new ScoringError("Jersey number must be between 0 and 999");
  const n = Number(s);
  if (n < 0 || n > 999) throw new ScoringError("Jersey number must be between 0 and 999");
  return n;
}

function cleanBool(raw) {
  return raw === true || raw === 1 || raw === "1" || raw === "true";
}

function cleanDetails(input = {}) {
  const hasParts = input.firstName !== undefined || input.middleName !== undefined || input.lastName !== undefined;
  let firstName = cleanPart(input.firstName, 60);
  let middleName = cleanPart(input.middleName, 60);
  let lastName = cleanPart(input.lastName, 60);
  let cleanName = "";

  if (hasParts) {
    cleanName = [firstName, middleName, lastName].filter(Boolean).join(" ");
  } else {
    cleanName = cleanPart(input.name, 180);
    const split = splitName(cleanName);
    firstName = split.firstName;
    middleName = split.middleName;
    lastName = split.lastName;
  }

  if (cleanName.length < 2 || cleanName.length > 180) {
    throw new ScoringError("Enter the player's name (at least 2 letters)");
  }

  const cleanEmail = String(input.email || "").trim().toLowerCase();
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new ScoringError("That email address does not look right");
  }

  const playingRole = cleanEnum(input.playingRole, PLAYING_ROLES, "playing role");
  const battingStyle = cleanEnum(input.battingStyle, BATTING_STYLES, "batting hand");
  let bowlingArm = cleanEnum(input.bowlingArm, BOWLING_ARMS, "bowling arm");
  let bowlingStyle = cleanEnum(input.bowlingStyle, BOWLING_STYLES, "bowling type");

  // Clear bowling fields when role is pure batsman or wicket-keeper
  if (playingRole === "batsman" || playingRole === "wicket_keeper") {
    bowlingArm = null;
    bowlingStyle = null;
  } else if (!bowlingArm) {
    bowlingStyle = null;
  }

  const battingPosition = cleanEnum(input.battingPosition, BATTING_POSITIONS, "batting position");
  const isWicketKeeper = playingRole === "wicket_keeper" ? 1 : cleanBool(input.isWicketKeeper) ? 1 : 0;
  const dateOfBirth = cleanDate(input.dateOfBirth);
  const jerseyNumber = cleanJersey(input.jerseyNumber);
  const city = cleanPart(input.city, 80) || null;
  const bio = String(input.bio || "").trim().slice(0, 400) || null;

  return {
    name: cleanName,
    firstName: firstName || null,
    middleName: middleName || null,
    lastName: lastName || null,
    mobile: cleanMobile(input.mobile),
    email: cleanEmail || null,
    dateOfBirth,
    playingRole,
    battingStyle,
    bowlingArm,
    bowlingStyle,
    battingPosition,
    isWicketKeeper,
    jerseyNumber,
    city,
    bio,
  };
}

async function ownPlayer(teamId, playerId) {
  const [rows] = await db.query(`SELECT ${PLAYER_SELECT} FROM players_core WHERE player_id = ? AND team_id = ?`, [playerId, teamId]);
  if (!rows.length) throw new ScoringError("Player not found in your team", 404);
  return rows[0];
}

async function assertMobileFree(teamId, mobile, exceptPlayerId = 0) {
  const [rows] = await db.query(`SELECT player_id FROM players_core WHERE team_id = ? AND mobile_number = ? AND player_id <> ?`, [teamId, mobile, exceptPlayerId]);
  if (rows.length) throw new ScoringError("A player with this mobile number is already in your team", 409);
}

exports.listPlayers = async (teamId) => {
  const [rows] = await db.query(`SELECT ${PLAYER_SELECT} FROM players_core WHERE team_id = ? ORDER BY players_name`, [teamId]);
  return rows.map(card);
};

exports.createPlayer = async (teamId, input, photoPath) => {
  const d = cleanDetails(input);
  await assertMobileFree(teamId, d.mobile);
  // players do not log in yet: store a random password hash so the column is filled
  const password = await bcrypt.hash(crypto.randomBytes(9).toString("base64url"), 10);
  const [res] = await db.query(
    `INSERT INTO players_core (
      team_id, players_name, first_name, middle_name, last_name,
      mobile_number, email, profile_picture, date_of_birth,
      playing_role, batting_style, bowling_arm, bowling_style,
      batting_position, is_wicket_keeper, jersey_number, city, bio, password
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      teamId, d.name, d.firstName, d.middleName, d.lastName,
      d.mobile, d.email, photoPath || null, d.dateOfBirth,
      d.playingRole, d.battingStyle, d.bowlingArm, d.bowlingStyle,
      d.battingPosition, d.isWicketKeeper, d.jerseyNumber, d.city, d.bio, password,
    ]
  );
  return card(await ownPlayer(teamId, res.insertId));
};

exports.updatePlayer = async (teamId, playerId, input, photoPath) => {
  const current = await ownPlayer(teamId, playerId);
  const merged = {
    name: input.name ?? current.players_name,
    firstName: input.firstName !== undefined ? input.firstName : current.first_name ?? undefined,
    middleName: input.middleName !== undefined ? input.middleName : current.middle_name ?? undefined,
    lastName: input.lastName !== undefined ? input.lastName : current.last_name ?? undefined,
    mobile: input.mobile ?? current.mobile_number,
    email: input.email !== undefined ? input.email : current.email,
    dateOfBirth: input.dateOfBirth !== undefined ? input.dateOfBirth : current.date_of_birth ? dateOnly(current.date_of_birth) : null,
    playingRole: input.playingRole !== undefined ? input.playingRole : current.playing_role,
    battingStyle: input.battingStyle !== undefined ? input.battingStyle : current.batting_style,
    bowlingArm: input.bowlingArm !== undefined ? input.bowlingArm : current.bowling_arm,
    bowlingStyle: input.bowlingStyle !== undefined ? input.bowlingStyle : current.bowling_style,
    battingPosition: input.battingPosition !== undefined ? input.battingPosition : current.batting_position,
    isWicketKeeper: input.isWicketKeeper !== undefined ? input.isWicketKeeper : current.is_wicket_keeper,
    jerseyNumber: input.jerseyNumber !== undefined ? input.jerseyNumber : current.jersey_number,
    city: input.city !== undefined ? input.city : current.city,
    bio: input.bio !== undefined ? input.bio : current.bio,
  };
  const d = cleanDetails(merged);
  await assertMobileFree(teamId, d.mobile, Number(playerId));
  await db.query(
    `UPDATE players_core SET
      players_name = ?, first_name = ?, middle_name = ?, last_name = ?,
      mobile_number = ?, email = ?, profile_picture = ?, date_of_birth = ?,
      playing_role = ?, batting_style = ?, bowling_arm = ?, bowling_style = ?,
      batting_position = ?, is_wicket_keeper = ?, jersey_number = ?, city = ?, bio = ?
     WHERE player_id = ? AND team_id = ?`,
    [
      d.name, d.firstName, d.middleName, d.lastName,
      d.mobile, d.email, photoPath || current.profile_picture || null, d.dateOfBirth,
      d.playingRole, d.battingStyle, d.bowlingArm, d.bowlingStyle,
      d.battingPosition, d.isWicketKeeper, d.jerseyNumber, d.city, d.bio,
      playerId, teamId,
    ]
  );
  return card(await ownPlayer(teamId, playerId));
};

/** Remove a player. Someone who has played a ball or is in a frozen match squad stays, so old scorecards keep their names. */
exports.removePlayer = async (teamId, playerId) => {
  await ownPlayer(teamId, playerId);
  const [[played]] = await db.query(
    `SELECT COUNT(*) AS n FROM balls WHERE batsman_id = ? OR bowler_id = ? OR dismissed_player_id = ? OR fielder_id = ?`,
    [playerId, playerId, playerId, playerId]
  );
  const [[frozen]] = await db.query(
    `SELECT COUNT(*) AS n FROM match_squads ms JOIN tournament_matches tm ON tm.id = ms.tournament_match_id WHERE ms.player_id = ? AND tm.match_id IS NOT NULL`,
    [playerId]
  );
  if (Number(played.n) > 0 || Number(frozen.n) > 0) {
    throw new ScoringError("This player has been in a match, so they cannot be removed. Leave them out of your squads instead.", 409);
  }
  await db.query(`DELETE FROM tournament_squads WHERE player_id = ? AND team_id = ?`, [playerId, teamId]);
  await db.query(`DELETE FROM match_squads WHERE player_id = ? AND team_id = ?`, [playerId, teamId]);
  await db.query(`DELETE FROM players_core WHERE player_id = ? AND team_id = ?`, [playerId, teamId]);
  return { removed: Number(playerId) };
};

exports.cleanMobile = cleanMobile;
