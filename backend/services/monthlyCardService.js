// Monthly Special Cards: Best Batsman, Best Bowler, Best All-Rounder, and Best Fielder of the Month.
// Separate from season awards; players keep their earned special card(s) on their public profile all season.

const db = require("../dbconfigure");
const { ScoringError } = require("../utils/errors");
const notificationService = require("./notificationService");

const CATEGORIES = [
  { key: "best_batsman", label: "Best Batsman" },
  { key: "best_bowler", label: "Best Bowler" },
  { key: "best_allrounder", label: "Best All-Rounder" },
  { key: "best_fielder", label: "Best Fielder" },
  { key: "best_team", label: "Best Team" },
];
const CATEGORY_KEYS = CATEGORIES.map((c) => c.key);
const CATEGORY_LABELS = Object.fromEntries(CATEGORIES.map((c) => [c.key, c.label]));
const CAT_ORDER_SQL = "FIELD(mc.category, 'best_batsman', 'best_bowler', 'best_allrounder', 'best_fielder', 'best_team')";
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_FULL = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const monthLabel = (m, year, full = false) => {
  const name = (full ? MONTHS_FULL : MONTHS)[Number(m) - 1] || `M${m}`;
  return year ? `${name} ${year}` : name;
};

const yearOk = (v) => {
  const y = Number(v);
  if (!Number.isInteger(y) || y < 2000 || y > 2100) throw new ScoringError("Choose a valid season year");
  return y;
};

const monthOk = (v) => {
  const m = Number(v);
  if (!Number.isInteger(m) || m < 1 || m > 12) throw new ScoringError("Choose a valid month (1-12)");
  return m;
};

const categoryOk = (v) => {
  const key = String(v || "").trim();
  if (!CATEGORY_LABELS[key]) throw new ScoringError("Choose a valid card category");
  return key;
};

const toCard = (r) => {
  const isTeam = r.category === "best_team";
  return {
    id: Number(r.id),
    seasonYear: Number(r.season_year),
    month: Number(r.card_month),
    monthShort: MONTHS[Number(r.card_month) - 1] || "",
    monthLabel: monthLabel(r.card_month, r.season_year),
    monthFull: monthLabel(r.card_month, r.season_year, true),
    category: r.category,
    categoryLabel: CATEGORY_LABELS[r.category] || r.category,
    isTeam,
    playerId: r.player_id ? Number(r.player_id) : null,
    playerName: isTeam ? r.team_name || `Team #${r.team_id}` : r.players_name || `#${r.player_id}`,
    photo: isTeam ? r.team_logo || null : r.profile_picture || null,
    jerseyNumber: isTeam ? null : r.jersey_number ?? null,
    city: isTeam ? r.team_village || null : r.city || null,
    playingRole: isTeam ? null : r.playing_role || null,
    battingStyle: isTeam ? null : r.batting_style || null,
    bowlingArm: isTeam ? null : r.bowling_arm || null,
    bowlingStyle: isTeam ? null : r.bowling_style || null,
    teamId: r.team_id ? Number(r.team_id) : null,
    teamName: r.team_name || null,
    teamLogo: r.team_logo || null,
    statLine: r.stat_line || null,
    note: r.note || null,
    status: r.card_status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
};

const CARD_SELECT = `
  SELECT mc.id, mc.season_year, mc.card_month, mc.category, mc.player_id, mc.stat_line, mc.note,
         mc.card_status, mc.created_at, mc.updated_at,
         p.players_name, p.profile_picture, p.jersey_number, p.city,
         p.playing_role, p.batting_style, p.bowling_arm, p.bowling_style,
         COALESCE(mc.team_id, p.team_id) AS team_id,
         t.team_name, t.logo AS team_logo, t.home_ground AS team_village
  FROM monthly_cards mc
  LEFT JOIN players_core p ON p.player_id = mc.player_id
  LEFT JOIN teams t ON t.id = COALESCE(mc.team_id, p.team_id)
`;

/* ------------------------------- suggestions ------------------------------- */

async function aggregateMonthStats(year, month) {
  const [rows] = await db.query(
    `SELECT s.player_id,
            p.players_name,
            p.profile_picture,
            p.team_id,
            t.team_name,
            COUNT(DISTINCT s.match_id) AS matches,
            SUM(s.runs) AS runs,
            SUM(s.balls) AS balls,
            SUM(s.fours) AS fours,
            SUM(s.sixes) AS sixes,
            SUM(s.wickets) AS wickets,
            SUM(s.bowled_balls) AS bowled_balls,
            SUM(s.runs_conceded) AS runs_conceded,
            SUM(s.catches) AS catches,
            SUM(s.stumpings) AS stumpings,
            SUM(s.run_outs) AS run_outs
     FROM player_match_stats s
     JOIN matches m ON m.match_id = s.match_id
     JOIN players_core p ON p.player_id = s.player_id
     LEFT JOIN teams t ON t.id = p.team_id
     WHERE s.season_year = ?
       AND MONTH(COALESCE(m.date, CURRENT_DATE)) = ?
     GROUP BY s.player_id, p.players_name, p.profile_picture, p.team_id, t.team_name`,
    [year, month]
  );

  return rows.map((r) => {
    const runs = Number(r.runs) || 0;
    const balls = Number(r.balls) || 0;
    const sixes = Number(r.sixes) || 0;
    const wickets = Number(r.wickets) || 0;
    const bowledBalls = Number(r.bowled_balls) || 0;
    const runsConceded = Number(r.runs_conceded) || 0;
    const catches = Number(r.catches) || 0;
    const stumpings = Number(r.stumpings) || 0;
    const runOuts = Number(r.run_outs) || 0;
    const sr = balls > 0 ? Number(((runs / balls) * 100).toFixed(1)) : null;
    const econ = bowledBalls > 0 ? Number(((runsConceded / bowledBalls) * 6).toFixed(2)) : null;
    const dismissals = catches + stumpings + runOuts;
    return {
      playerId: Number(r.player_id),
      playerName: r.players_name,
      photo: r.profile_picture || null,
      teamId: r.team_id ? Number(r.team_id) : null,
      teamName: r.team_name || null,
      matches: Number(r.matches) || 0,
      runs,
      balls,
      sixes,
      strikeRate: sr,
      wickets,
      bowledBalls,
      economy: econ,
      catches,
      stumpings,
      runOuts,
      dismissals,
    };
  });
}

function buildStatLine(category, s) {
  if (!s) return "";
  if (category === "best_batsman") {
    return `${s.runs} runs${s.strikeRate != null ? ` · SR ${s.strikeRate}` : ""}${s.sixes ? ` · ${s.sixes}x6` : ""}`;
  }
  if (category === "best_bowler") {
    return `${s.wickets} wkt${s.wickets === 1 ? "" : "s"}${s.economy != null ? ` · Econ ${s.economy}` : ""}`;
  }
  if (category === "best_allrounder") {
    return `${s.runs} runs · ${s.wickets} wkt${s.wickets === 1 ? "" : "s"}`;
  }
  if (category === "best_fielder") {
    const parts = [];
    if (s.catches) parts.push(`${s.catches} catch${s.catches === 1 ? "" : "es"}`);
    if (s.runOuts) parts.push(`${s.runOuts} RO`);
    if (s.stumpings) parts.push(`${s.stumpings} st`);
    return parts.join(" · ") || `${s.dismissals} dismissals`;
  }
  return "";
}

async function aggregateMonthTeamStats(year, month) {
  const [rows] = await db.query(
    `SELECT x.team_id,
            t.team_name,
            t.logo AS team_logo,
            COUNT(*) AS matches,
            SUM(x.won) AS wins
     FROM (
       SELECT m.team1_id AS team_id, IF(m.winner_team_id = m.team1_id, 1, 0) AS won
       FROM matches m
       WHERE m.status = 'completed'
         AND YEAR(COALESCE(m.date, CURRENT_DATE)) = ?
         AND MONTH(COALESCE(m.date, CURRENT_DATE)) = ?
       UNION ALL
       SELECT m.team2_id AS team_id, IF(m.winner_team_id = m.team2_id, 1, 0) AS won
       FROM matches m
       WHERE m.status = 'completed'
         AND YEAR(COALESCE(m.date, CURRENT_DATE)) = ?
         AND MONTH(COALESCE(m.date, CURRENT_DATE)) = ?
     ) x
     JOIN teams t ON t.id = x.team_id
     GROUP BY x.team_id, t.team_name, t.logo`,
    [year, month, year, month]
  );

  return rows.map((r) => {
    const matches = Number(r.matches) || 0;
    const wins = Number(r.wins) || 0;
    const winPct = matches > 0 ? Math.round((wins / matches) * 100) : 0;
    return {
      teamId: Number(r.team_id),
      teamName: r.team_name,
      teamLogo: r.team_logo || null,
      matches,
      wins,
      winPct,
      statLine: `${wins} win${wins === 1 ? "" : "s"} · ${matches} mat · ${winPct}% win`,
    };
  });
}

/** Suggest top performer per category (4 player categories + Best Team) for a given month. */
exports.suggestions = async ({ season, month }) => {
  const year = yearOk(season);
  const m = monthOk(month);
  let stats = [];
  let teamStats = [];
  try {
    stats = await aggregateMonthStats(year, m);
  } catch {
    stats = [];
  }
  try {
    teamStats = await aggregateMonthTeamStats(year, m);
  } catch {
    teamStats = [];
  }

  const pick = (list, filter, score, category) => {
    const sorted = list
      .filter(filter)
      .sort((a, b) => score(b) - score(a) || b.matches - a.matches || a.playerId - b.playerId);
    const best = sorted[0] || null;
    return best
      ? {
          playerId: best.playerId,
          playerName: best.playerName,
          photo: best.photo,
          teamId: best.teamId,
          teamName: best.teamName,
          matches: best.matches,
          statLine: buildStatLine(category, best),
          runnersUp: sorted.slice(1, 3).map((r) => ({
            playerId: r.playerId,
            playerName: r.playerName,
            teamName: r.teamName,
            statLine: buildStatLine(category, r),
          })),
        }
      : null;
  };

  const sortedTeams = teamStats
    .filter((t) => t.wins > 0)
    .sort((a, b) => b.wins - a.wins || b.winPct - a.winPct || b.matches - a.matches || a.teamId - b.teamId);
  const topTeam = sortedTeams[0]
    ? {
        teamId: sortedTeams[0].teamId,
        teamName: sortedTeams[0].teamName,
        photo: sortedTeams[0].teamLogo,
        matches: sortedTeams[0].matches,
        statLine: sortedTeams[0].statLine,
        isTeam: true,
      }
    : null;

  return {
    seasonYear: year,
    month: m,
    monthLabel: monthLabel(m, year, true),
    matchesAvailable: stats.length > 0 || teamStats.length > 0,
    suggestions: {
      best_batsman: pick(stats, (s) => s.runs > 0, (s) => s.runs * 10 + (s.strikeRate || 0) * 0.1, "best_batsman"),
      best_bowler: pick(stats, (s) => s.wickets > 0, (s) => s.wickets * 100 - (s.economy || 0), "best_bowler"),
      best_allrounder: pick(stats, (s) => s.runs > 0 && s.wickets > 0, (s) => s.runs + s.wickets * 25, "best_allrounder"),
      best_fielder: pick(stats, (s) => s.dismissals > 0, (s) => s.catches * 2 + s.runOuts * 2.5 + s.stumpings * 2, "best_fielder"),
      best_team: topTeam,
    },
  };
};

/* --------------------------------- queries --------------------------------- */

exports.seasons = async (publishedOnly = false) => {
  const [rows] = await db.query(
    `SELECT DISTINCT season_year FROM monthly_cards ${publishedOnly ? "WHERE card_status = 'published'" : ""} ORDER BY season_year DESC`
  );
  const years = rows.map((r) => Number(r.season_year));
  if (!publishedOnly) {
    const cur = new Date().getFullYear();
    if (!years.includes(cur)) years.unshift(cur);
    years.sort((a, b) => b - a);
  }
  return years;
};

exports.list = async ({ season, month, publishedOnly = false } = {}) => {
  const where = [];
  const params = [];
  if (season) {
    where.push("mc.season_year = ?");
    params.push(yearOk(season));
  }
  if (month) {
    where.push("mc.card_month = ?");
    params.push(monthOk(month));
  }
  if (publishedOnly) {
    where.push("mc.card_status = 'published'");
  }
  const sql = `${CARD_SELECT} ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY mc.season_year DESC, mc.card_month DESC, ${CAT_ORDER_SQL}`;
  const [rows] = await db.query(sql, params);
  return rows.map(toCard);
};

/** Public catalog endpoint data: seasons, cards, and latest published month spotlight. */
exports.publicCatalog = async ({ season, month } = {}) => {
  const seasons = await exports.seasons(true);
  const activeSeason = Number(season) || seasons[0] || null;
  if (!activeSeason) {
    return { seasons: [], season: null, months: [], latest: null, cards: [] };
  }
  const seasonCards = await exports.list({ season: activeSeason, publishedOnly: true });
  const months = [...new Set(seasonCards.map((c) => c.month))].sort((a, b) => b - a);
  const filtered = month ? seasonCards.filter((c) => c.month === Number(month)) : seasonCards;
  const latestMonth = months[0] || null;
  const latest = latestMonth
    ? {
        seasonYear: activeSeason,
        month: latestMonth,
        monthLabel: monthLabel(latestMonth, activeSeason, true),
        cards: seasonCards.filter((c) => c.month === latestMonth),
      }
    : null;
  return { seasons, season: activeSeason, months, latest, cards: filtered };
};

/** Latest published month's 4 special cards for the home page spotlight. */
exports.latestPublished = async () => {
  const [rows] = await db.query(
    `SELECT season_year, card_month FROM monthly_cards WHERE card_status = 'published' ORDER BY season_year DESC, card_month DESC LIMIT 1`
  );
  if (!rows.length) return null;
  const year = Number(rows[0].season_year);
  const m = Number(rows[0].card_month);
  const cards = await exports.list({ season: year, month: m, publishedOnly: true });
  return {
    seasonYear: year,
    month: m,
    monthLabel: monthLabel(m, year, true),
    cards,
  };
};

/** All published special cards earned by a player (persisted for the whole season). */
exports.forPlayer = async (playerId, { season } = {}) => {
  const pid = Number(playerId);
  if (!Number.isInteger(pid) || pid <= 0) return [];
  const params = [pid];
  let seasonClause = "";
  if (season) {
    seasonClause = "AND mc.season_year = ?";
    params.push(yearOk(season));
  }
  const [rows] = await db.query(
    `${CARD_SELECT} WHERE mc.player_id = ? AND mc.card_status = 'published' ${seasonClause}
     ORDER BY mc.season_year DESC, mc.card_month DESC, ${CAT_ORDER_SQL}`,
    params
  );
  return rows.map(toCard);
};

/* -------------------------------- mutations -------------------------------- */

exports.assign = async (body = {}, by = null) => {
  const year = yearOk(body.seasonYear ?? body.season);
  const m = monthOk(body.month);
  const category = categoryOk(body.category);
  const status = body.status === "draft" ? "draft" : "published";
  const note = String(body.note || "").trim().slice(0, 240) || null;
  let statLine = String(body.statLine || "").trim().slice(0, 140);

  let playerId = null;
  let teamId = null;

  if (category === "best_team") {
    teamId = Number(body.teamId);
    if (!Number.isInteger(teamId) || teamId <= 0) throw new ScoringError("Select a team");
    const [[team]] = await db.query(`SELECT id, team_name FROM teams WHERE id = ?`, [teamId]);
    if (!team) throw new ScoringError("Team not found", 404);
    if (!statLine) {
      try {
        const teamStats = await aggregateMonthTeamStats(year, m);
        const found = teamStats.find((t) => t.teamId === teamId);
        statLine = found ? found.statLine : "";
      } catch {
        statLine = "";
      }
    }
  } else {
    playerId = Number(body.playerId);
    if (!Number.isInteger(playerId) || playerId <= 0) throw new ScoringError("Select a player");
    const [[player]] = await db.query(
      `SELECT player_id, team_id, players_name FROM players_core WHERE player_id = ?`,
      [playerId]
    );
    if (!player) throw new ScoringError("Player not found", 404);
    teamId = player.team_id || null;
    if (!statLine) {
      try {
        const monthStats = await aggregateMonthStats(year, m);
        const found = monthStats.find((s) => s.playerId === playerId);
        statLine = buildStatLine(category, found);
      } catch {
        statLine = "";
      }
    }
  }

  await db.query(
    `INSERT INTO monthly_cards (season_year, card_month, category, player_id, team_id, stat_line, note, card_status, awarded_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       player_id = VALUES(player_id),
       team_id = VALUES(team_id),
       stat_line = VALUES(stat_line),
       note = VALUES(note),
       card_status = VALUES(card_status),
       awarded_by = VALUES(awarded_by)`,
    [year, m, category, playerId, teamId, statLine || null, note, status, by]
  );

  const [rows] = await db.query(
    `${CARD_SELECT} WHERE mc.season_year = ? AND mc.card_month = ? AND mc.category = ? LIMIT 1`,
    [year, m, category]
  );
  return rows[0] ? toCard(rows[0]) : null;
};

exports.setStatus = async (id, status) => {
  const next = status === "draft" ? "draft" : "published";
  const [res] = await db.query(`UPDATE monthly_cards SET card_status = ? WHERE id = ?`, [next, Number(id)]);
  if (!res.affectedRows) throw new ScoringError("Card not found", 404);
  const [rows] = await db.query(`${CARD_SELECT} WHERE mc.id = ? LIMIT 1`, [Number(id)]);
  return rows[0] ? toCard(rows[0]) : null;
};

exports.publishMonth = async ({ season, month }) => {
  const year = yearOk(season);
  const m = monthOk(month);
  const [res] = await db.query(
    `UPDATE monthly_cards SET card_status = 'published' WHERE season_year = ? AND card_month = ? AND card_status = 'draft'`,
    [year, m]
  );
  const cards = await exports.list({ season: year, month: m, publishedOnly: true });
  const notified = cards.length ? await notifyAllTeamsForMonth(year, m, cards) : 0;
  return { seasonYear: year, month: m, published: res.affectedRows, notified };
};

exports.remove = async (id) => {
  const [res] = await db.query(`DELETE FROM monthly_cards WHERE id = ?`, [Number(id)]);
  if (!res.affectedRows) throw new ScoringError("Card not found", 404);
  return { deleted: true, id: Number(id) };
};

/* ------------------------- notifications & schedule ------------------------- */

const monthKey = (year, month) => `${year}-${String(month).padStart(2, "0")}`;

async function notifyAllTeamsForMonth(year, month, cards) {
  if (!cards || !cards.length) return 0;
  try {
    const teamIds = await notificationService.allTeamIds(db);
    if (!teamIds.length) return 0;
    const label = monthLabel(month, year, true);
    const lines = cards.map((c) =>
      c.category === "best_team"
        ? `${c.categoryLabel}: ${c.teamName || c.playerName}`
        : `${c.categoryLabel}: ${c.playerName}${c.teamName ? ` (${c.teamName})` : ""}`
    );
    return await notificationService.notifyTeams(db, teamIds, {
      type: "monthly_stars",
      title: `Stars of ${label} announced`,
      body: lines.join(" · "),
      link: "/monthly-stars",
      dedupeKey: `monthly-star:${monthKey(year, month)}`,
    });
  } catch (err) {
    console.error("Failed to send monthly star notifications:", err.message);
    return 0;
  }
}

exports.getSettings = async () => {
  await db.query(
    `INSERT IGNORE INTO monthly_card_settings (id, announce_day, auto_enabled) VALUES (1, 3, 1)`
  );
  const [[row]] = await db.query(
    `SELECT announce_day, auto_enabled, last_announced_key, updated_at FROM monthly_card_settings WHERE id = 1`
  );
  return {
    announceDay: row ? Number(row.announce_day) : 3,
    autoEnabled: row ? !!row.auto_enabled : true,
    lastAnnouncedKey: (row && row.last_announced_key) || null,
    updatedAt: (row && row.updated_at) || null,
  };
};

exports.updateSettings = async ({ announceDay, autoEnabled } = {}, by = null) => {
  const day = Number(announceDay);
  if (!Number.isInteger(day) || day < 1 || day > 28) {
    throw new ScoringError("Announcement day must be between 1 and 28");
  }
  const enabled = autoEnabled === undefined ? 1 : autoEnabled ? 1 : 0;
  await db.query(
    `INSERT INTO monthly_card_settings (id, announce_day, auto_enabled, updated_by)
     VALUES (1, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       announce_day = VALUES(announce_day),
       auto_enabled = VALUES(auto_enabled),
       updated_by = VALUES(updated_by)`,
    [day, enabled, by]
  );
  return exports.getSettings();
};

/** Announce a month's winners (auto-fill missing categories from match stats, publish all, notify all teams). */
exports.announceMonth = async ({ season, month, overwrite = false } = {}, by = null) => {
  const year = yearOk(season);
  const m = monthOk(month);
  const key = monthKey(year, m);

  const sug = await exports.suggestions({ season: year, month: m });
  const existing = await exports.list({ season: year, month: m });
  const byCat = Object.fromEntries(existing.map((c) => [c.category, c]));

  let written = 0;
  for (const cat of CATEGORIES) {
    const pick = sug.suggestions[cat.key];
    const current = byCat[cat.key];
    if (current && !overwrite) {
      if (current.status === "draft") {
        await exports.setStatus(current.id, "published");
      }
      continue;
    }
    if (!pick) continue;
    await exports.assign(
      {
        seasonYear: year,
        month: m,
        category: cat.key,
        playerId: cat.key === "best_team" ? null : pick.playerId,
        teamId: cat.key === "best_team" ? pick.teamId : undefined,
        statLine: pick.statLine,
        note: null,
        status: "published",
      },
      by
    );
    written += 1;
  }

  const published = await exports.list({ season: year, month: m, publishedOnly: true });
  const notified = published.length ? await notifyAllTeamsForMonth(year, m, published) : 0;

  // Record this month as announced (prevents repeat auto-runs on the same month)
  await db.query(
    `INSERT INTO monthly_card_settings (id, announce_day, auto_enabled, last_announced_key)
     VALUES (1, 3, 1, ?)
     ON DUPLICATE KEY UPDATE last_announced_key = VALUES(last_announced_key)`,
    [key]
  );

  return {
    seasonYear: year,
    month: m,
    monthKey: key,
    monthLabel: monthLabel(m, year, true),
    written,
    totalCards: published.length,
    notified,
  };
};

/** Returns the latest announced month's cards belonging to a specific team (for team admin login spotlight). */
exports.forTeamSpotlight = async (teamId) => {
  const tid = Number(teamId);
  if (!Number.isInteger(tid) || tid <= 0) return { monthKey: null, monthLabel: null, cards: [] };

  const [latestRows] = await db.query(
    `SELECT season_year, card_month FROM monthly_cards
     WHERE card_status = 'published'
     ORDER BY season_year DESC, card_month DESC
     LIMIT 1`
  );
  if (!latestRows.length) return { monthKey: null, monthLabel: null, cards: [] };

  const year = Number(latestRows[0].season_year);
  const m = Number(latestRows[0].card_month);
  const [rows] = await db.query(
    `${CARD_SELECT}
     WHERE mc.season_year = ?
       AND mc.card_month = ?
       AND mc.card_status = 'published'
       AND COALESCE(mc.team_id, p.team_id) = ?
     ORDER BY ${CAT_ORDER_SQL}`,
    [year, m, tid]
  );

  return {
    monthKey: monthKey(year, m),
    monthLabel: monthLabel(m, year, true),
    cards: rows.map(toCard),
  };
};

/** Checks whether today >= configured announce_day and previous month has not been announced yet. */
exports.runAutoCheckIfDue = async () => {
  try {
    const settings = await exports.getSettings();
    if (!settings.autoEnabled) return { ran: false, reason: "disabled" };

    const now = new Date();
    if (now.getDate() < settings.announceDay) return { ran: false, reason: "before_day" };

    // Previous calendar month
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const prevYear = prevDate.getFullYear();
    const prevMonth = prevDate.getMonth() + 1;
    const prevKey = monthKey(prevYear, prevMonth);

    if (settings.lastAnnouncedKey === prevKey) return { ran: false, reason: "already_announced" };

    const out = await exports.announceMonth({ season: prevYear, month: prevMonth, overwrite: false });
    console.log(`[MonthlyStars] Auto-announced ${out.monthLabel}: ${out.totalCards} cards, ${out.notified} teams notified.`);
    return { ran: true, ...out };
  } catch (err) {
    // Table may not exist yet before db:upgrade
    if (err && err.code === "ER_NO_SUCH_TABLE") return { ran: false, reason: "no_table" };
    console.error("[MonthlyStars] Auto-announce check failed:", err.message);
    return { ran: false, reason: "error" };
  }
};

let schedulerStarted = false;
exports.startAutoScheduler = () => {
  if (schedulerStarted) return;
  schedulerStarted = true;
  // First check shortly after server boot, then once per hour
  const initial = setTimeout(() => exports.runAutoCheckIfDue(), 10 * 1000);
  if (initial.unref) initial.unref();
  const interval = setInterval(() => exports.runAutoCheckIfDue(), 60 * 60 * 1000);
  if (interval.unref) interval.unref();
};

exports.CATEGORIES = CATEGORIES;
exports.CATEGORY_KEYS = CATEGORY_KEYS;
exports.CATEGORY_LABELS = CATEGORY_LABELS;
