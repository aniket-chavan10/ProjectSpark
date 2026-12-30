// Generates dynamic Open Graph & Twitter meta tags for rich WhatsApp / Facebook / Telegram / X link previews.
const db = require("../dbconfigure");
const { resultText } = require("../utils/resultText");
const { ballsToOversString } = require("../utils/overUtils");

const SITE_NAME = "Spark Cricket Association";
const DEFAULT_DESC =
  "Official live cricket scores, tournament schedules, scorecards, rankings, monthly stars and awards.";

const esc = (str) =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

function siteBaseUrl(req) {
  const envUrl = String(process.env.PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "");
  if (envUrl) return envUrl;
  const proto = req.get("x-forwarded-proto") || req.protocol || "http";
  return `${proto}://${req.get("host")}`;
}

function apiBaseUrl(req) {
  const envUrl = String(process.env.PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
  if (envUrl) return envUrl;
  const proto = req.get("x-forwarded-proto") || req.protocol || "http";
  return `${proto}://${req.get("host")}`;
}

function absoluteMediaUrl(relPath, req) {
  if (!relPath) return null;
  const s = String(relPath).trim();
  if (/^https?:\/\//i.test(s)) return s;
  const clean = s.replace(/^\/+/, "");
  return `${apiBaseUrl(req)}/${clean}`;
}

const ROLE_LABEL = {
  batsman: "Batsman",
  bowler: "Bowler",
  all_rounder: "All-rounder",
  wicket_keeper: "Wicket-keeper",
};

async function matchMeta(id, req) {
  const [[m]] = await db.query(
    `SELECT m.match_id, m.status, m.winner_team_id, m.victory_margin_type, m.victory_margin, m.decided_by,
            m.venue, m.total_overs, m.player_of_match_id,
            t1.team_name AS team1_name, t1.logo AS team1_logo,
            t2.team_name AS team2_name, t2.logo AS team2_logo,
            tr.name AS tournament_name, tr.banner_image AS tournament_banner,
            p.players_name AS potm_name
     FROM matches m
     LEFT JOIN teams t1 ON t1.id = m.team1_id
     LEFT JOIN teams t2 ON t2.id = m.team2_id
     LEFT JOIN tournaments tr ON tr.id = m.tournament_id
     LEFT JOIN players_core p ON p.player_id = m.player_of_match_id
     WHERE m.match_id = ?`,
    [id]
  );
  if (!m) return null;

  const [inns] = await db.query(
    `SELECT team_id, total_runs, wickets, balls_bowled FROM innings WHERE match_id = ? ORDER BY innings_number`,
    [id]
  );

  const scoreStr = inns
    .map((i) => `${Number(i.total_runs) || 0}/${Number(i.wickets) || 0} (${ballsToOversString(Number(i.balls_bowled) || 0)})`)
    .join(" vs ");

  const title = `${m.team1_name || "Team 1"} vs ${m.team2_name || "Team 2"}${
    m.status === "live" ? " (LIVE)" : ""
  }`;

  const parts = [];
  if (scoreStr) parts.push(scoreStr);
  if (m.status === "completed") {
    const names = { [m.team1_id]: m.team1_name, [m.team2_id]: m.team2_name };
    const r = resultText(m, names);
    if (r) parts.push(r);
    if (m.potm_name) parts.push(`MOTM: ${m.potm_name}`);
  } else if (m.status === "live") {
    parts.push("Live ball-by-ball score");
  }
  if (m.tournament_name) parts.push(m.tournament_name);

  return {
    title,
    description: parts.join(" · ") || DEFAULT_DESC,
    image: absoluteMediaUrl(m.tournament_banner || m.team1_logo || m.team2_logo, req),
    path: `/matches/${m.match_id}`,
  };
}

async function playerMeta(id, req) {
  const [[p]] = await db.query(
    `SELECT p.player_id, p.players_name, p.playing_role, p.profile_picture, t.team_name
     FROM players_core p
     LEFT JOIN teams t ON t.id = p.team_id
     WHERE p.player_id = ?`,
    [id]
  );
  if (!p) return null;

  const [[stats]] = await db.query(
    `SELECT COUNT(DISTINCT match_id) AS matches,
            COALESCE(SUM(runs), 0) AS runs,
            COALESCE(SUM(wickets), 0) AS wickets,
            COALESCE(SUM(catches), 0) AS catches
     FROM player_match_stats
     WHERE player_id = ?`,
    [id]
  );

  const parts = [];
  if (p.playing_role) parts.push(ROLE_LABEL[p.playing_role] || p.playing_role);
  if (Number(stats?.matches) > 0) parts.push(`${stats.matches} matches`);
  if (Number(stats?.runs) > 0) parts.push(`${stats.runs} runs`);
  if (Number(stats?.wickets) > 0) parts.push(`${stats.wickets} wkts`);

  return {
    title: `${p.players_name}${p.team_name ? ` · ${p.team_name}` : ""}`,
    description: parts.join(" · ") || "Official player profile, stats and badges.",
    image: absoluteMediaUrl(p.profile_picture, req),
    path: `/players/${p.player_id}`,
  };
}

async function teamMeta(id, req) {
  const [[t]] = await db.query(
    `SELECT t.id, t.team_name, t.village_name, t.tagline, t.logo, t.cover_image,
            (SELECT COUNT(*) FROM players_core p WHERE p.team_id = t.id) AS players
     FROM teams t
     WHERE t.id = ?`,
    [id]
  );
  if (!t) return null;

  const parts = [];
  if (t.village_name) parts.push(t.village_name);
  if (t.players) parts.push(`${t.players} players`);
  if (t.tagline) parts.push(t.tagline);

  return {
    title: t.team_name,
    description: parts.join(" · ") || "Official team profile, squad, stats and titles won.",
    image: absoluteMediaUrl(t.cover_image || t.logo, req),
    path: `/teams/${t.id}`,
  };
}

async function tournamentMeta(id, req) {
  const [[tr]] = await db.query(
    `SELECT t.id, t.name, t.venue, t.banner_image,
            DATE_FORMAT(t.start_date, '%e %b %Y') AS start_fmt,
            DATE_FORMAT(t.end_date, '%e %b %Y') AS end_fmt,
            (SELECT COUNT(*) FROM tournament_participants p WHERE p.tournament_id = t.id AND p.status NOT IN ('cancelled', 'rejected')) AS teams
     FROM tournaments t
     WHERE t.id = ?`,
    [id]
  );
  if (!tr) return null;

  const parts = [];
  if (tr.start_fmt && tr.end_fmt) parts.push(`${tr.start_fmt} – ${tr.end_fmt}`);
  if (tr.venue) parts.push(tr.venue);
  if (Number(tr.teams) > 0) parts.push(`${tr.teams} teams`);

  return {
    title: tr.name || "Tournament",
    description: parts.join(" · ") || "Fixtures, live scores, results, standings and tournament awards.",
    image: absoluteMediaUrl(tr.banner_image, req),
    path: `/tournaments/${tr.id}`,
  };
}

function defaultMeta(path = "/") {
  return {
    title: SITE_NAME,
    description: DEFAULT_DESC,
    image: null,
    path,
  };
}

function buildMetaTags(meta, req) {
  const url = `${siteBaseUrl(req)}${meta.path || "/"}`;
  const lines = [
    `<title>${esc(meta.title)} | ${esc(SITE_NAME)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${esc(SITE_NAME)}" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta name="twitter:card" content="${meta.image ? "summary_large_image" : "summary"}" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
  ];
  if (meta.image) {
    lines.push(`<meta property="og:image" content="${esc(meta.image)}" />`);
    lines.push(`<meta name="twitter:image" content="${esc(meta.image)}" />`);
  }
  return lines.join("\n    ");
}

function renderBotHtml(meta, req) {
  const redirectUrl = `${siteBaseUrl(req)}${meta.path || "/"}`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${buildMetaTags(meta, req)}
    <meta http-equiv="refresh" content="0;url=${esc(redirectUrl)}" />
  </head>
  <body>
    <p>Redirecting to <a href="${esc(redirectUrl)}">${esc(meta.title)}</a>...</p>
    <script>window.location.replace(${JSON.stringify(redirectUrl)});</script>
  </body>
</html>`;
}

/** Replace title/OG/Twitter tags inside built frontend index.html for SSR bot preview injection. */
function injectIntoHtml(indexHtml, meta, req) {
  const cleaned = indexHtml
    .replace(/<title>[\s\S]*?<\/title>/i, "")
    .replace(/<meta\s+(?:name|property)="(?:description|og:[^"]+|twitter:[^"]+)"[^>]*\/?>/gi, "");
  return cleaned.replace("</head>", `    ${buildMetaTags(meta, req)}\n  </head>`);
}

const BOT_UA_RE =
  /WhatsApp|facebookexternalhit|Facebot|Twitterbot|TelegramBot|LinkedInBot|Discordbot|Slackbot|Pinterest|Googlebot|bingbot/i;

const isPreviewBot = (ua = "") => BOT_UA_RE.test(String(ua));

async function resolveMeta(kind, id, req) {
  const num = parseInt(id, 10);
  if (!Number.isInteger(num) || num <= 0) return defaultMeta("/");
  try {
    if (kind === "matches") return (await matchMeta(num, req)) || defaultMeta(`/matches/${num}`);
    if (kind === "players") return (await playerMeta(num, req)) || defaultMeta(`/players/${num}`);
    if (kind === "teams") return (await teamMeta(num, req)) || defaultMeta(`/teams/${num}`);
    if (kind === "tournaments") return (await tournamentMeta(num, req)) || defaultMeta(`/tournaments/${num}`);
  } catch (err) {
    console.error("OG meta lookup failed:", err.message);
  }
  return defaultMeta("/");
}

module.exports = {
  resolveMeta,
  renderBotHtml,
  injectIntoHtml,
  isPreviewBot,
};
