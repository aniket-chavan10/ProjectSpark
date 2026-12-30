// Dynamic Open Graph routes for WhatsApp / Telegram / Facebook / X link previews.
//
// In production behind Nginx (when Nginx serves frontend/dist separately), proxy social bots to /og/...:
//   if ($http_user_agent ~* "WhatsApp|facebookexternalhit|Twitterbot|TelegramBot|LinkedInBot|Discordbot|Slackbot") {
//     rewrite ^/(matches|players|teams|tournaments)/([0-9]+)$ /og/$1/$2 last;
//   }
//   location /og/ { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host; proxy_set_header X-Forwarded-Proto $scheme; }
const express = require("express");
const fs = require("fs");
const path = require("path");
const { resolveMeta, renderBotHtml, injectIntoHtml, isPreviewBot } = require("../services/ogService");

const router = express.Router();

const ALLOWED_KINDS = new Set(["matches", "players", "teams", "tournaments"]);
const DIST_INDEX = path.resolve(__dirname, "../../frontend/dist/index.html");

router.get("/og/:kind/:id", async (req, res) => {
  const { kind, id } = req.params;
  if (!ALLOWED_KINDS.has(kind)) return res.status(404).send("Not found");
  const meta = await resolveMeta(kind, id, req);
  res.set("Content-Type", "text/html; charset=utf-8");
  return res.send(renderBotHtml(meta, req));
});

/** Middleware for direct visits when Node serves frontend/dist (injects OG tags cleanly). */
router.get("/:kind(matches|players|teams|tournaments)/:id(\\d+)", async (req, res, next) => {
  const bot = isPreviewBot(req.get("user-agent"));
  const hasDist = fs.existsSync(DIST_INDEX);
  if (!bot && !hasDist) return next();

  const meta = await resolveMeta(req.params.kind, req.params.id, req);
  res.set("Content-Type", "text/html; charset=utf-8");

  if (hasDist) {
    const html = fs.readFileSync(DIST_INDEX, "utf8");
    return res.send(injectIntoHtml(html, meta, req));
  }
  return res.send(renderBotHtml(meta, req));
});

module.exports = router;
