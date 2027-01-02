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

let startColReady = false;
async function ensureStartColumn() {
  if (startColReady) return;
  try {
    const [cols] = await db.query(
      `SHOW COLUMNS FROM tournament_streams LIKE 'stream_started_at'`
    );
    if (!cols.length) {
      await db.query(
        `ALTER TABLE tournament_streams ADD COLUMN stream_started_at DATETIME NULL AFTER youtube_url`
      );
    }
    startColReady = true;
  } catch (err) {
    if (isMissingTable(err)) return;
    // Ignore duplicate column race conditions
    if (err && (err.code === "ER_DUP_FIELDNAME" || err.errno === 1060)) {
      startColReady = true;
    }
  }
}

const pad2 = (n) => String(n).padStart(2, "0");

/** Format a Date or DATETIME string to local "HH:MM" for <input type="time">. */
function toTimeInput(value) {
  if (!value) return "";
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${pad2(value.getHours())}:${pad2(value.getMinutes())}`;
  }
  const m = /\b(\d{1,2}):(\d{2})/.exec(String(value));
  if (!m) return "";
  return `${pad2(Number(m[1]))}:${m[2]}`;
}

/** Combine YYYY-MM-DD + HH:MM (or a full DATETIME string) into MySQL "YYYY-MM-DD HH:MM:00". */
function cleanStreamStartedAt(rawDateTime, rawTime, fallbackDate) {
  const full = String(rawDateTime || "").trim();
  if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(full)) {
    const normalized = full.replace("T", " ");
    return normalized.length === 16 ? `${normalized}:00` : normalized.slice(0, 19);
  }
  const time = String(rawTime || "").trim();
  const date = cleanDate(fallbackDate);
  if (date && /^\d{1,2}:\d{2}(:\d{2})?$/.test(time)) {
    const parts = time.split(":");
    return `${date} ${pad2(Number(parts[0]))}:${parts[1]}:${parts[2] || "00"}`;
  }
  return null;
}

/** Extract a YouTube video ID from /watch?v=..., /live/..., or youtu.be/... URLs. */
function extractYouTubeVideoId(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host === "youtu.be") {
      return parsed.pathname.split("/").filter(Boolean)[0] || null;
    }
    if (parsed.searchParams.get("v")) {
      return parsed.searchParams.get("v");
    }
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts[0] === "live" && parts[1]) return parts[1];
    if (parts[0] === "embed" && parts[1]) return parts[1];
    if (parts[0] === "shorts" && parts[1]) return parts[1];
  } catch {
    return null;
  }
  return null;
}

/**
 * Append or replace YouTube ?t=<seconds>s.
 * Normalizes /live/VIDEO_ID and youtu.be/VIDEO_ID to /watch?v=VIDEO_ID&t=Xs
 * because YouTube honors &t= far more reliably on /watch?v= URLs.
 */
function appendYouTubeTimestamp(url, offsetSeconds) {
  if (!url) return null;
  const secs = Math.max(0, Math.floor(Number(offsetSeconds) || 0));
  if (secs <= 0) return url;
  const vid = extractYouTubeVideoId(url);
  if (vid) {
    return `https://www.youtube.com/watch?v=${encodeURIComponent(vid)}&t=${secs}s`;
  }
  try {
    const parsed = new URL(url);
    parsed.searchParams.set("t", `${secs}s`);
    return parsed.toString();
  } catch {
    const sep = String(url).includes("?") ? "&" : "?";
    return `${url}${sep}t=${secs}s`;
  }
}

/** Format a Date or DATETIME string to local "YYYY-MM-DD HH:MM:SS". */
function toDateTimeString(value) {
  if (!value) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${value.getFullYear()}-${pad2(value.getMonth() + 1)}-${pad2(value.getDate())} ${pad2(value.getHours())}:${pad2(value.getMinutes())}:${pad2(value.getSeconds())}`;
  }
  const s = String(value).trim().replace("T", " ");
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}(:\d{2})?/.test(s)) return s.slice(0, 19);
  return null;
}

const shape = (r) => ({
  dayNumber: Number(r.day_number),
  streamDate: r.stream_date ? dateOnly(r.stream_date) : null,
  label: r.label || null,
  youtubeUrl: r.youtube_url,
  streamStartTime: r.stream_started_at ? toTimeInput(r.stream_started_at) : "",
  streamStartedAt: r.stream_started_at ? toDateTimeString(r.stream_started_at) : null,
});

/** Fetch stream links grouped by tournament_id for multiple tournaments. */
exports.listByTournamentIds = async (tournamentIds) => {
  const ids = [...new Set((tournamentIds || []).map(Number).filter((n) => n > 0))];
  if (!ids.length) return {};
  try {
    await ensureStartColumn();
    const [rows] = await db.query(
      `SELECT tournament_id, day_number, stream_date, label, youtube_url, stream_started_at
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
    const streamStartedAt = cleanStreamStartedAt(item.streamStartedAt, item.streamStartTime, streamDate);
    cleaned.push({ dayNumber, streamDate, label, youtubeUrl, streamStartedAt });
  }

  await ensureStartColumn();
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(`DELETE FROM tournament_streams WHERE tournament_id = ?`, [id]);
    for (const s of cleaned) {
      await conn.query(
        `INSERT INTO tournament_streams (tournament_id, day_number, stream_date, label, youtube_url, stream_started_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, s.dayNumber, s.streamDate, s.label, s.youtubeUrl, s.streamStartedAt]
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

/**
 * For each matchId whose first ball has been bowled, compute its timestamped YouTube "Watch match" URL
 * by comparing balls.ball_timestamp (first ball) against the matching day's tournament_streams.stream_started_at.
 * Returns { [matchId]: { watchUrl, watchOffsetSeconds } }.
 */
exports.buildMatchWatchMap = async (matchIds) => {
  const ids = [...new Set((matchIds || []).map(Number).filter((n) => n > 0))];
  if (!ids.length) return {};
  try {
    await ensureStartColumn();
    const [matchRows] = await db.query(
      `SELECT m.match_id, m.tournament_id, m.date AS match_date,
              tm.match_date AS scheduled_date,
              MIN(b.ball_timestamp) AS first_ball_at
       FROM matches m
       LEFT JOIN tournament_matches tm ON tm.match_id = m.match_id
       JOIN innings i ON i.match_id = m.match_id
       JOIN balls b ON b.inning_id = i.inning_id AND b.is_active = 1
       WHERE m.match_id IN (?)
       GROUP BY m.match_id, m.tournament_id, m.date, tm.match_date`,
      [ids]
    );
    if (!matchRows.length) return {};

    const tIds = [...new Set(matchRows.map((r) => Number(r.tournament_id)).filter((n) => n > 0))];
    if (!tIds.length) return {};
    const streamsByT = await exports.listByTournamentIds(tIds);

    const out = {};
    for (const r of matchRows) {
      const tid = Number(r.tournament_id);
      const streams = streamsByT[tid] || [];
      if (!streams.length || !r.first_ball_at) continue;

      const ballDate = dateOnly(r.first_ball_at);
      const matchDate = dateOnly(r.match_date);
      const schedDate = dateOnly(r.scheduled_date);
      const dayStream =
        streams.find(
          (s) =>
            s.streamDate &&
            (s.streamDate === ballDate || s.streamDate === matchDate || (schedDate && s.streamDate === schedDate))
        ) ||
        streams.find((s) => !s.streamDate && s.youtubeUrl) ||
        (streams.length === 1 ? streams[0] : null);
      if (!dayStream || !dayStream.youtubeUrl) continue;

      let offsetSeconds = null;
      if (dayStream.streamStartedAt) {
        const startMs = new Date(dayStream.streamStartedAt.replace(" ", "T")).getTime();
        const ballMs = new Date(r.first_ball_at).getTime();
        if (!Number.isNaN(startMs) && !Number.isNaN(ballMs)) {
          offsetSeconds = Math.max(0, Math.floor((ballMs - startMs) / 1000));
        }
      }

      out[Number(r.match_id)] = {
        watchUrl: offsetSeconds != null ? appendYouTubeTimestamp(dayStream.youtubeUrl, offsetSeconds) : dayStream.youtubeUrl,
        watchOffsetSeconds: offsetSeconds,
      };
    }
    return out;
  } catch (err) {
    if (isMissingTable(err)) return {};
    console.error("buildMatchWatchMap failed:", err.message || err);
    return {};
  }
};

exports.appendYouTubeTimestamp = appendYouTubeTimestamp;
exports.cleanYouTubeUrl = cleanYouTubeUrl;
exports.todayIso = todayIso;
