// Tournament prizes & multiple prize sponsors per prize (cash, trophy, bike/shoes/gifts).
// Supports 1st–4th positions, standard individual awards (incl. Player of the Match), and custom prizes.

const db = require("../dbconfigure");
const { ScoringError } = require("../utils/errors");

let ensured = false;
async function ensureTables() {
  if (ensured) return;
  await db.query(`
    CREATE TABLE IF NOT EXISTS tournament_prizes (
      id             INT NOT NULL AUTO_INCREMENT,
      tournament_id  INT NOT NULL,
      prize_group    ENUM('position','award','custom') NOT NULL DEFAULT 'position',
      prize_key      VARCHAR(40) NOT NULL,
      title          VARCHAR(100) NOT NULL,
      cash_amount    INT UNSIGNED NULL,
      prize_text     VARCHAR(160) NULL,
      has_trophy     TINYINT(1) NOT NULL DEFAULT 0,
      sort_order     SMALLINT UNSIGNED NOT NULL DEFAULT 0,
      created_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at     TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      UNIQUE KEY uq_tournament_prize_key (tournament_id, prize_key),
      KEY ix_tp_tournament (tournament_id),
      CONSTRAINT fk_tprizes_tournament FOREIGN KEY (tournament_id) REFERENCES tournaments (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS tournament_prize_sponsors (
      id            INT NOT NULL AUTO_INCREMENT,
      prize_id      INT NOT NULL,
      name          VARCHAR(120) NOT NULL,
      photo         VARCHAR(255) NULL,
      contribution  VARCHAR(100) NULL,
      role          ENUM('cash','trophy','gift','both') NOT NULL DEFAULT 'cash',
      sort_order    SMALLINT UNSIGNED NOT NULL DEFAULT 0,
      created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (id),
      KEY ix_tps_prize (prize_id),
      CONSTRAINT fk_tps_prize FOREIGN KEY (prize_id) REFERENCES tournament_prizes (id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  ensured = true;
}

const DEFAULT_PRIZES = [
  { group: "position", key: "pos_1", title: "1st Prize", hasTrophy: true, sortOrder: 1 },
  { group: "position", key: "pos_2", title: "2nd Prize", hasTrophy: true, sortOrder: 2 },
  { group: "position", key: "pos_3", title: "3rd Prize", hasTrophy: true, sortOrder: 3 },
  { group: "position", key: "pos_4", title: "4th Prize", hasTrophy: true, sortOrder: 4 },
  { group: "award", key: "player_of_tournament", title: "Player of the Tournament", hasTrophy: false, sortOrder: 10 },
  { group: "award", key: "best_batsman", title: "Best Batsman", hasTrophy: false, sortOrder: 11 },
  { group: "award", key: "best_bowler", title: "Best Bowler", hasTrophy: false, sortOrder: 12 },
  { group: "award", key: "best_fielder", title: "Best Fielder", hasTrophy: false, sortOrder: 13 },
  { group: "award", key: "player_of_match", title: "Player of the Match (Every match)", hasTrophy: false, sortOrder: 14 },
];

const VALID_GROUPS = new Set(["position", "award", "custom"]);
const VALID_ROLES = new Set(["cash", "trophy", "gift", "both"]);

const cleanPhoto = (raw) => {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (/^uploads\/[a-zA-Z0-9._/-]+$/.test(s)) return s.slice(0, 255);
  return null;
};

const cleanCash = (raw) => {
  if (raw === null || raw === undefined || String(raw).trim() === "") return null;
  const n = Math.floor(Number(String(raw).replace(/[,\s₹]/g, "")));
  if (!Number.isFinite(n) || n < 0) return null;
  if (n > 100000000) throw new ScoringError("Prize cash amount is too large", 400);
  return n;
};

const shapePrize = (p, sponsors = []) => ({
  id: Number(p.id),
  group: p.prize_group,
  key: p.prize_key,
  title: p.title,
  cashAmount: p.cash_amount !== null && p.cash_amount !== undefined ? Number(p.cash_amount) : null,
  prizeText: p.prize_text || null,
  hasTrophy: Number(p.has_trophy) === 1,
  sortOrder: Number(p.sort_order) || 0,
  sponsors: sponsors.map((s) => ({
    id: Number(s.id),
    name: s.name,
    photo: s.photo || null,
    contribution: s.contribution || null,
    role: s.role || "cash",
    sortOrder: Number(s.sort_order) || 0,
  })),
});

exports.DEFAULT_PRIZES = DEFAULT_PRIZES;

/** Fetch prizes grouped by tournament_id for multiple tournaments. */
exports.listByTournamentIds = async (tournamentIds) => {
  const ids = [...new Set((tournamentIds || []).map(Number).filter((n) => n > 0))];
  if (!ids.length) return {};
  try {
    await ensureTables();
    const [prizes] = await db.query(
      `SELECT * FROM tournament_prizes WHERE tournament_id IN (?) ORDER BY tournament_id, sort_order ASC, id ASC`,
      [ids]
    );
    if (!prizes.length) return {};
    const prizeIds = prizes.map((p) => p.id);
    const [sponsors] = await db.query(
      `SELECT * FROM tournament_prize_sponsors WHERE prize_id IN (?) ORDER BY prize_id, sort_order ASC, id ASC`,
      [prizeIds]
    );
    const spByPrize = {};
    for (const s of sponsors) {
      (spByPrize[Number(s.prize_id)] ||= []).push(s);
    }
    const out = {};
    for (const p of prizes) {
      (out[Number(p.tournament_id)] ||= []).push(shapePrize(p, spByPrize[Number(p.id)] || []));
    }
    return out;
  } catch (err) {
    if (err && err.code === "ER_NO_SUCH_TABLE") return {};
    throw err;
  }
};

/** Fetch all configured prizes for a single tournament. */
exports.listForTournament = async (tournamentId) => {
  const id = Number(tournamentId);
  if (!id) return [];
  const map = await exports.listByTournamentIds([id]);
  return map[id] || [];
};

/** Fetch just the Player of the Match prize (with sponsors) for match scorecards. */
exports.getPotmPrize = async (tournamentId) => {
  const list = await exports.listForTournament(tournamentId);
  const potm = list.find((p) => p.key === "player_of_match");
  if (!potm) return null;
  if (!potm.cashAmount && !potm.prizeText && !potm.hasTrophy && potm.sponsors.length === 0) return null;
  return potm;
};

/** Replace all prizes & sponsors for a tournament atomically. Empty prizes are skipped cleanly. */
exports.saveForTournament = async (tournamentId, inputPrizes = []) => {
  const tid = Number(tournamentId);
  if (!tid) throw new ScoringError("Invalid tournament id", 400);
  if (!Array.isArray(inputPrizes)) throw new ScoringError("Prizes must be a list", 400);

  await ensureTables();

  const cleaned = [];
  const seenKeys = new Set();

  for (let i = 0; i < inputPrizes.length; i += 1) {
    const raw = inputPrizes[i] || {};
    const group = VALID_GROUPS.has(raw.group) ? raw.group : "custom";
    const key = String(raw.key || `${group}_${i + 1}`)
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "_")
      .slice(0, 40);
    const title = String(raw.title || "").trim().slice(0, 100);
    if (!title) continue;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const cashAmount = cleanCash(raw.cashAmount);
    const prizeText = String(raw.prizeText || "").trim().slice(0, 160) || null;
    const hasTrophy = raw.hasTrophy ? 1 : 0;

    const rawSponsors = Array.isArray(raw.sponsors) ? raw.sponsors : [];
    const sponsors = [];
    for (let j = 0; j < rawSponsors.length; j += 1) {
      const s = rawSponsors[j] || {};
      const name = String(s.name || "").trim().slice(0, 120);
      if (!name) continue;
      sponsors.push({
        name,
        photo: cleanPhoto(s.photo),
        contribution: String(s.contribution || "").trim().slice(0, 100) || null,
        role: VALID_ROLES.has(s.role) ? s.role : group === "position" ? "cash" : "gift",
        sortOrder: j + 1,
      });
    }

    // Keep row only if it has any value (amount, item, trophy check on custom, or sponsors)
    const hasContent =
      (cashAmount !== null && cashAmount > 0) ||
      Boolean(prizeText) ||
      sponsors.length > 0 ||
      (group === "custom" && hasTrophy === 1);
    if (!hasContent) continue;

    cleaned.push({
      group,
      key,
      title,
      cashAmount,
      prizeText,
      hasTrophy,
      sortOrder: Number.isFinite(Number(raw.sortOrder)) ? Number(raw.sortOrder) : i + 1,
      sponsors,
    });
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query(`DELETE FROM tournament_prizes WHERE tournament_id = ?`, [tid]);

    for (const p of cleaned) {
      const [res] = await conn.query(
        `INSERT INTO tournament_prizes (tournament_id, prize_group, prize_key, title, cash_amount, prize_text, has_trophy, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [tid, p.group, p.key, p.title, p.cashAmount, p.prizeText, p.hasTrophy, p.sortOrder]
      );
      const prizeId = res.insertId;
      for (const s of p.sponsors) {
        await conn.query(
          `INSERT INTO tournament_prize_sponsors (prize_id, name, photo, contribution, role, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [prizeId, s.name, s.photo, s.contribution, s.role, s.sortOrder]
        );
      }
    }

    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  return exports.listForTournament(tid);
};
