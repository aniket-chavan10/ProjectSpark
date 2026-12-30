// Day-wise YouTube livestream links for a tournament (e.g. Day 1, Day 2, Day 3).
// Links belong to a tournament day rather than an individual match.

const db = require("../dbconfigure");
const dateOnly = require("../utils/dateOnly");
const { ScoringError } = require("../utils/errors");

const ALLOWED_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "studio.youtube.com",
]);

const isMissingTable = (err) => err && (err.code === "ER_NO_SUCH_TABLE" || /doesn't exist/i.test(String(err.message || "")));

/** Validate and normalize a YouTube URL. Returns null for blank input. */
function cleanYouTubeUrl(raw, dayLabel = "YouTube link") {
  const s = String(raw || "").trim();
  if (!s) return null;
  let candidate = s;
  if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new ScoringError(`Enter a valid YouTube link for ${dayLabel}`, 400);
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new ScoringError(`Enter a valid YouTube link for ${dayLabel}`, 400);
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    throw new ScoringError(`Only YouTube links (youtube.com or youtu.be) are allowed for ${dayLabel}`, 400);
  }
  return parsed.toString().slice(0, 500);
}

const cleanDate = (raw) => {
  const s = String(raw || "").trim();
  if (!s) return null;
  const iso = dateOnly(s);
  return /^\d{4}-\d{2}-\d{2}$/.test(iso || "") ? iso : null;
};

const shape = (r) => ({
  dayNumber: Number(r.day_number),
  streamDate: r.stream_date ? dateOnly(r.stream_date) : null,
  label: r.label || null,
  youtubeUrl: r.youtube_url,
});

/** Fetch stream links grouped by tournament_id for multiple tournaments. */
exports.listByTournamentIds = async (tournamentIds) => {
  const ids = [...new Set((tournamentIds || []).map(Number).filter((n) => n > 0))];
  if (!ids.length) return {};
  try {
    const [rows] = await db.query(
      `SELECT tournament_id, day_number, stream_date, label, youtube_url
       FROM tournament_streams
       WHERE tournament_id IN (?)
       ORDER BY tournament_id, day_number ASC`,
      [ids]
    );
    const out = {};
    rows.forEach((r) => {
      (out[Number(r.tournament_id)] ||= []).push(shape(r));
    });
    return out;
  } catch (err) {
    if (isMissingTable(err)) return {};
    throw err;
  }
};

/** Fetch all day-wise YouTube stream links for one tournament. */
exports.listForTournament = async (tournamentId) => {
  const id = Number(tournamentId);
  if (!id) return [];
  const map = await exports.listByTournamentIds([id]);
  return map[id] || [];
};

/** Replace all day-wise stream links for one tournament. Empty URLs remove that day. */
exports.saveForTournament = async (tournamentId, streams = []) => {
  const id = Number(tournamentId);
  if (!id) throw new ScoringError("Invalid tournament id", 400);
  if (!Array.isArray(streams)) throw new ScoringError("Streams must be a list", 400);

  const cleaned = [];
  const seenDays = new Set();
  for (const item of streams) {
    const dayNumber = parseInt(item && item.dayNumber, 10);
    if (!Number.isInteger(dayNumber) || dayNumber < 1 || dayNumber > 14) {
      throw new ScoringError("Day number must be between 1 and 14", 400);
    }
    if (seenDays.has(dayNumber)) {
      throw new ScoringError(`Duplicate entry for Day ${dayNumber}`, 400);
    }
    seenDays.add(dayNumber);
    const youtubeUrl = cleanYouTubeUrl(item.youtubeUrl, `Day ${dayNumber}`);
    if (!youtubeUrl) continue; // blank URL clears this day
    const streamDate = cleanDate(item.streamDate);
    const label = String(item.label || "").trim().slice(0, 60) || null;
    cleaned.push({ dayNumber, streamDate, label, youtubeUrl });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(`DELETE FROM tournament_streams WHERE tournament_id = ?`, [id]);
    for (const s of cleaned) {
      await conn.query(
        `INSERT INTO tournament_streams (tournament_id, day_number, stream_date, label, youtube_url)
         VALUES (?, ?, ?, ?, ?)`,
        [id, s.dayNumber, s.streamDate, s.label, s.youtubeUrl]
      );
    }
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (isMissingTable(err)) {
      throw new ScoringError("Database table tournament_streams is missing. Run: npm run db:upgrade -- --yes", 500);
    }
    throw err;
  } finally {
    conn.release();
  }

  return exports.listForTournament(id);
};

const todayIso = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

/** Ensure the tournament has a YouTube link configured for the match's day before starting play. */
exports.assertStreamForDay = async (conn, tournamentId, matchDate) => {
  const tid = Number(tournamentId);
  if (!tid) return;
  const targetDate = cleanDate(matchDate) || todayIso();
  try {
    const [rows] = await conn.execute(
      `SELECT id, day_number, stream_date, youtube_url
       FROM tournament_streams
       WHERE tournament_id = ? AND stream_date = ? AND youtube_url IS NOT NULL AND TRIM(youtube_url) <> ''
       LIMIT 1`,
      [tid, targetDate]
    );
    if (!rows.length) {
      const [y, m, d] = targetDate.split("-").map(Number);
      const niceDate = new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
      throw new ScoringError(
        `Add the YouTube live link for ${niceDate} before starting this match.`,
        409
      );
    }
  } catch (err) {
    if (err instanceof ScoringError) throw err;
    if (isMissingTable(err)) return; // allow scoring if migration hasn't been applied yet
    throw err;
  }
};

exports.cleanYouTubeUrl = cleanYouTubeUrl;
exports.todayIso = todayIso;
