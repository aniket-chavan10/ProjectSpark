// Team admin editing their own public profile: team name, tagline, bio, home ground,
// founded year, social links (Instagram, YouTube, Facebook), and optional public contact number.

const db = require("../dbconfigure");
const { ScoringError } = require("../utils/errors");

const SOCIAL_RULES = {
  instagramUrl: {
    label: "Instagram",
    hosts: new Set(["instagram.com", "www.instagram.com", "m.instagram.com"]),
    fromHandle: (h) => `https://www.instagram.com/${h}`,
  },
  youtubeUrl: {
    label: "YouTube",
    hosts: new Set(["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"]),
    fromHandle: (h) => `https://www.youtube.com/@${h}`,
  },
  facebookUrl: {
    label: "Facebook",
    hosts: new Set(["facebook.com", "www.facebook.com", "m.facebook.com", "fb.com"]),
    fromHandle: (h) => `https://www.facebook.com/${h}`,
  },
};

function cleanText(raw, max) {
  const s = String(raw ?? "").trim().replace(/\r\n/g, "\n");
  return s ? s.slice(0, max) : null;
}

function cleanTeamName(raw) {
  const s = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (s.length < 2) throw new ScoringError("Team name must be at least 2 characters", 400);
  if (s.length > 80) throw new ScoringError("Team name must be 80 characters or fewer", 400);
  return s;
}

function cleanAdminName(raw) {
  const s = String(raw ?? "").trim().replace(/\s+/g, " ");
  if (s.length < 2) throw new ScoringError("Admin name must be at least 2 characters", 400);
  if (s.length > 100) throw new ScoringError("Admin name must be 100 characters or fewer", 400);
  return s;
}

function cleanFoundedYear(raw) {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  const y = Number(raw);
  const maxYear = new Date().getFullYear();
  if (!Number.isInteger(y) || y < 1900 || y > maxYear) {
    throw new ScoringError(`Founded year must be between 1900 and ${maxYear}`, 400);
  }
  return y;
}

function cleanSocialUrl(raw, key) {
  const rule = SOCIAL_RULES[key];
  const s = String(raw ?? "").trim();
  if (!s) return null;

  // Allow typing @handle directly for Instagram / YouTube / Facebook
  if (/^@[a-zA-Z0-9._-]{1,60}$/.test(s)) {
    return rule.fromHandle(s.slice(1));
  }

  let candidate = s;
  if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    throw new ScoringError(`Enter a valid ${rule.label} link or @handle`, 400);
  }
  if (!["http:", "https:"].includes(parsed.protocol) || !rule.hosts.has(parsed.hostname.toLowerCase())) {
    throw new ScoringError(`Enter a valid ${rule.label} link (${[...rule.hosts][0]}) or @handle`, 400);
  }
  return parsed.toString().slice(0, 255);
}

function cleanContactPhone(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  if (!/^[0-9+\-\s()]{7,20}$/.test(s)) {
    throw new ScoringError("Enter a valid contact phone number", 400);
  }
  return s.slice(0, 20);
}

exports.updateProfile = async (teamId, adminId, body = {}) => {
  const id = Number(teamId);
  if (!id) throw new ScoringError("Invalid team id", 400);

  const tagline = cleanText(body.tagline, 120);
  const bio = cleanText(body.bio, 500);
  const homeGround = cleanText(body.homeGround, 160);
  const foundedYear = cleanFoundedYear(body.foundedYear);
  const instagramUrl = cleanSocialUrl(body.instagramUrl, "instagramUrl");
  const youtubeUrl = cleanSocialUrl(body.youtubeUrl, "youtubeUrl");
  const facebookUrl = cleanSocialUrl(body.facebookUrl, "facebookUrl");
  const contactPhone = cleanContactPhone(body.contactPhone);

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    const [[current]] = await conn.query(`SELECT id, team_name, admin_id FROM teams WHERE id = ? FOR UPDATE`, [id]);
    if (!current) throw new ScoringError("Team not found", 404);

    const nextName = body.name !== undefined ? cleanTeamName(body.name) : current.team_name;
    const renamed = nextName !== current.team_name;

    if (renamed) {
      const [dupeTeam] = await conn.query(
        `SELECT id FROM teams WHERE LOWER(team_name) = LOWER(?) AND id <> ? LIMIT 1`,
        [nextName, id]
      );
      if (dupeTeam.length) {
        throw new ScoringError(`Another team is already named "${nextName}"`, 409);
      }
      const [dupeAdmin] = await conn.query(
        `SELECT id FROM admins WHERE LOWER(team_name) = LOWER(?) AND id <> ? LIMIT 1`,
        [nextName, adminId]
      );
      if (dupeAdmin.length) {
        throw new ScoringError(`Another team is already registered as "${nextName}"`, 409);
      }
    }

    await conn.query(
      `UPDATE teams
       SET team_name = ?, tagline = ?, bio = ?, home_ground = ?, founded_year = ?,
           instagram_url = ?, youtube_url = ?, facebook_url = ?, contact_phone = ?
       WHERE id = ?`,
      [nextName, tagline, bio, homeGround, foundedYear, instagramUrl, youtubeUrl, facebookUrl, contactPhone, id]
    );

    if (renamed) {
      await conn.query(`UPDATE admins SET team_name = ? WHERE id = ?`, [nextName, adminId]);
      await conn.query(`UPDATE villages SET team_name = ? WHERE team_name = ?`, [nextName, current.team_name]);
    }

    let nextAdminName = null;
    if (body.adminName !== undefined) {
      nextAdminName = cleanAdminName(body.adminName);
      await conn.query(`UPDATE admins SET admin_name = ? WHERE id = ?`, [nextAdminName, adminId]);
    }

    await conn.commit();
    return {
      id,
      name: nextName,
      ...(nextAdminName !== null ? { adminName: nextAdminName } : {}),
      tagline,
      bio,
      homeGround,
      foundedYear,
      instagramUrl,
      youtubeUrl,
      facebookUrl,
      contactPhone,
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
};

exports.cleanSocialUrl = cleanSocialUrl;
