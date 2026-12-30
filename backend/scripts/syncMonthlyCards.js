// Check existing match data for a month and add/publish the 4 Monthly Star special cards:
// Best Batsman, Best Bowler, Best All-Rounder, and Best Fielder.
//
// Usage:
//   npm run monthly:sync                          # current month & year (skips categories already set)
//   npm run monthly:sync -- --dry-run             # preview without writing to DB
//   npm run monthly:sync -- --overwrite           # replace existing cards for that month
//   npm run monthly:sync -- --draft               # save new cards as draft instead of published
//   npm run monthly:sync -- --season=2026 --month=12

const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "../.env") });

const db = require("../dbconfigure");
const { parseArgs } = require("./_common");
const monthlyCards = require("../services/monthlyCardService");

const args = parseArgs(process.argv.slice(2));
const now = new Date();
const season = Number(args.season) || now.getFullYear();
const month = Number(args.month) || now.getMonth() + 1;
const DRY = !!args["dry-run"];
const OVERWRITE = !!args.overwrite;
const STATUS = args.draft ? "draft" : "published";

async function main() {
  if (!Number.isInteger(season) || season < 2000 || season > 2100) {
    throw new Error(`Invalid --season value: ${args.season}`);
  }
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error(`Invalid --month value: ${args.month} (use 1-12)`);
  }

  console.log(`\nChecking match stats for ${month}/${season}${DRY ? " (dry run)" : ""}...\n`);

  const res = await monthlyCards.suggestions({ season, month });
  const existing = await monthlyCards.list({ season, month });
  const byCat = Object.fromEntries(existing.map((c) => [c.category, c]));

  if (!res.matchesAvailable) {
    console.log(`No finished match stats found in player_match_stats for ${res.monthLabel}.`);
    console.log("Tip: Finish a match first, or check a different month with --season=YYYY --month=M");
    return;
  }

  let added = 0;
  let updated = 0;
  let skipped = 0;

  for (const cat of monthlyCards.CATEGORIES) {
    const pick = res.suggestions[cat.key];
    const current = byCat[cat.key];

    if (current && !OVERWRITE) {
      const curName = current.isTeam ? current.teamName : current.playerName;
      console.log(`  [SKIP]    ${cat.label.padEnd(16)} -> already set to ${curName} (${current.status})`);
      skipped += 1;
      continue;
    }

    if (!pick) {
      console.log(`  [NO DATA] ${cat.label.padEnd(16)} -> no qualifying ${cat.key === "best_team" ? "team" : "player"} this month`);
      continue;
    }

    const action = current ? "UPDATE" : "ADD";
    if (!DRY) {
      await monthlyCards.assign({
        seasonYear: season,
        month,
        category: cat.key,
        playerId: cat.key === "best_team" ? null : pick.playerId,
        teamId: cat.key === "best_team" ? pick.teamId : undefined,
        statLine: pick.statLine,
        note: null,
        status: STATUS,
      });
    }

    const tag = DRY ? `WOULD ${action}` : action === "ADD" ? "ADDED" : "UPDATED";
    const who =
      cat.key === "best_team"
        ? `${pick.teamName} (team #${pick.teamId})`
        : `${pick.playerName} (#${pick.playerId}${pick.teamName ? `, ${pick.teamName}` : ""})`;
    console.log(
      `  [${tag}]`.padEnd(15) +
        `${cat.label.padEnd(16)} -> ${who} | ${pick.statLine} [${STATUS}]`
    );

    if (current) updated += 1;
    else added += 1;
  }

  console.log(`\nDone for ${res.monthLabel}: ${added} added, ${updated} updated, ${skipped} skipped.\n`);
}

main()
  .catch((err) => {
    console.error("Failed to sync monthly cards:", err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await db.end();
    } catch {
      // ignore pool shutdown error
    }
  });
