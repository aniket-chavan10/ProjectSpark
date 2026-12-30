// Shared password-change logic for both team admins (admins) and master admins (master_admins).
const bcrypt = require("bcryptjs");
const db = require("../dbconfigure");
const { ScoringError } = require("../utils/errors");

const TABLES = {
  admins: { table: "admins", idCol: "id" },
  master_admins: { table: "master_admins", idCol: "id" },
};

async function changePassword({ tableKey, userId, currentPassword, newPassword, confirmPassword, allowFirstLoginReset = false }) {
  const cfg = TABLES[tableKey];
  if (!cfg) throw new ScoringError("Invalid account type", 400);
  const id = Number(userId);
  if (!id) throw new ScoringError("Invalid user", 401);

  const cur = String(currentPassword || "");
  const next = String(newPassword || "");
  const conf = confirmPassword === undefined ? next : String(confirmPassword || "");

  const selectCols = tableKey === "admins" ? `${cfg.idCol}, password, must_change_password` : `${cfg.idCol}, password`;
  const [rows] = await db.query(
    `SELECT ${selectCols} FROM ${cfg.table} WHERE ${cfg.idCol} = ? LIMIT 1`,
    [id]
  );
  if (!rows.length) {
    throw new ScoringError("Account not found", 404);
  }

  const isFirstLoginReset =
    allowFirstLoginReset && tableKey === "admins" && Boolean(Number(rows[0].must_change_password));

  if (!isFirstLoginReset && !cur) {
    throw new ScoringError("Current password and new password are required", 400);
  }
  if (!next) {
    throw new ScoringError("New password is required", 400);
  }
  if (next.length < 6) {
    throw new ScoringError("New password must be at least 6 characters", 400);
  }
  if (next.length > 128) {
    throw new ScoringError("New password must be 128 characters or fewer", 400);
  }
  if (next !== conf) {
    throw new ScoringError("New password and confirm password do not match", 400);
  }

  if (isFirstLoginReset) {
    const reused = await bcrypt.compare(next, rows[0].password || "");
    if (reused) {
      throw new ScoringError("Please choose a new password different from your temporary password", 400);
    }
  } else {
    if (cur === next) {
      throw new ScoringError("New password must be different from your current password", 400);
    }
    const matches = await bcrypt.compare(cur, rows[0].password || "");
    if (!matches) {
      throw new ScoringError("Current password is incorrect", 400);
    }
  }

  const hash = await bcrypt.hash(next, 10);
  if (tableKey === "admins") {
    await db.query(
      `UPDATE ${cfg.table} SET password = ?, must_change_password = 0 WHERE ${cfg.idCol} = ?`,
      [hash, id]
    );
  } else {
    await db.query(`UPDATE ${cfg.table} SET password = ? WHERE ${cfg.idCol} = ?`, [hash, id]);
  }

  return { message: "Password updated successfully", mustChangePassword: false };
}

module.exports = { changePassword };
