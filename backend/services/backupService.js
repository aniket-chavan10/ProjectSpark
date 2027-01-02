// Daily automated & manual backup service: pure-Node MySQL SQL dump + point-in-time uploads snapshot.
// Zero external binary dependencies (works on Windows & Linux even without mysqldump in PATH).
const fs = require("fs");
const path = require("path");
const db = require("../dbconfigure");
const { UPLOAD_DIR } = require("../middlewares/uploadMiddleware");

const BACKUP_DIR = path.resolve(
  process.env.BACKUP_DIR || path.join(__dirname, "../backups")
);
const RETENTION_DAYS = Math.max(1, parseInt(process.env.BACKUP_RETENTION_DAYS, 10) || 14);
const MIN_KEEP_COUNT = 3;
const ID_RE = /^\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}$/;
const BATCH_SIZE = 100;

let isRunning = false;
let schedulerStarted = false;
let lastAutoCheck = null;

const pad2 = (n) => String(n).padStart(2, "0");

function dateStamp(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function makeBackupId(d = new Date()) {
  return `${dateStamp(d)}_${pad2(d.getHours())}-${pad2(d.getMinutes())}-${pad2(d.getSeconds())}`;
}

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function safeSnapshotPath(id) {
  if (!ID_RE.test(String(id || ""))) return null;
  const full = path.resolve(BACKUP_DIR, id);
  if (!full.startsWith(BACKUP_DIR + path.sep)) return null;
  return full;
}

function formatSqlValue(val) {
  if (val === null || val === undefined) return "NULL";
  if (Buffer.isBuffer(val)) return `X'${val.toString("hex")}'`;
  if (val instanceof Date) {
    if (Number.isNaN(val.getTime())) return "NULL";
    const s = `${val.getFullYear()}-${pad2(val.getMonth() + 1)}-${pad2(val.getDate())} ${pad2(val.getHours())}:${pad2(val.getMinutes())}:${pad2(val.getSeconds())}`;
    return db.escape(s);
  }
  if (typeof val === "boolean") return val ? "1" : "0";
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (typeof val === "object") return db.escape(JSON.stringify(val));
  return db.escape(String(val));
}

function writeLine(stream, text) {
  return new Promise((resolve, reject) => {
    const ok = stream.write(text, "utf8", (err) => {
      if (err) reject(err);
    });
    if (ok) resolve();
    else stream.once("drain", resolve);
  });
}

async function dumpDatabaseToFile(filePath) {
  const dbName = process.env.DB_NAME || "database";
  const stream = fs.createWriteStream(filePath, { encoding: "utf8" });

  let tableCount = 0;
  let totalRows = 0;

  try {
    await writeLine(
      stream,
      `-- ProjectSpark MySQL Backup\n` +
        `-- Database: \`${dbName}\`\n` +
        `-- Created: ${new Date().toISOString()}\n\n` +
        `SET NAMES utf8mb4;\n` +
        `SET FOREIGN_KEY_CHECKS = 0;\n` +
        `SET SQL_MODE = 'NO_AUTO_VALUE_ON_ZERO';\n\n`
    );

    const [tableRows] = await db.query("SHOW FULL TABLES");
    const tables = [];
    const views = [];
    for (const row of tableRows) {
      const vals = Object.values(row);
      const name = vals[0];
      const type = String(vals[1] || "BASE TABLE").toUpperCase();
      if (type === "VIEW") views.push(name);
      else tables.push(name);
    }

    for (const table of tables) {
      tableCount += 1;
      const escTable = `\`${String(table).replace(/`/g, "``")}\``;
      const [createRows] = await db.query(`SHOW CREATE TABLE ${escTable}`);
      const createSql = createRows[0] && (createRows[0]["Create Table"] || Object.values(createRows[0])[1]);
      if (!createSql) continue;

      await writeLine(
        stream,
        `-- --------------------------------------------------------\n` +
          `-- Table: ${escTable}\n` +
          `-- --------------------------------------------------------\n` +
          `DROP TABLE IF EXISTS ${escTable};\n` +
          `${createSql};\n\n`
      );

      const [colRows] = await db.query(
        `SELECT COLUMN_NAME, EXTRA FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION`,
        [dbName, table]
      );
      const writableCols = colRows
        .filter((c) => !/GENERATED/i.test(String(c.EXTRA || "")))
        .map((c) => c.COLUMN_NAME);
      if (!writableCols.length) {
        await writeLine(stream, `\n`);
        continue;
      }
      const cols = writableCols.map((c) => `\`${c.replace(/`/g, "``")}\``).join(", ");

      let offset = 0;
      while (true) {
        const [rows] = await db.query(
          `SELECT ${cols} FROM ${escTable} LIMIT ? OFFSET ?`,
          [BATCH_SIZE, offset]
        );
        if (!rows.length) break;

        const valuesBlock = rows
          .map((r) => `(${writableCols.map((c) => formatSqlValue(r[c])).join(", ")})`)
          .join(",\n");

        await writeLine(stream, `INSERT INTO ${escTable} (${cols}) VALUES\n${valuesBlock};\n`);
        totalRows += rows.length;
        offset += rows.length;
        if (rows.length < BATCH_SIZE) break;
      }
      await writeLine(stream, `\n`);
    }

    for (const view of views) {
      const escView = `\`${String(view).replace(/`/g, "``")}\``;
      const [createRows] = await db.query(`SHOW CREATE VIEW ${escView}`);
      const createSql = createRows[0] && (createRows[0]["Create View"] || Object.values(createRows[0])[1]);
      if (!createSql) continue;
      await writeLine(
        stream,
        `-- View: ${escView}\nDROP VIEW IF EXISTS ${escView};\n${createSql};\n\n`
      );
    }

    await writeLine(stream, `SET FOREIGN_KEY_CHECKS = 1;\n-- Backup completed cleanly.\n`);
  } finally {
    await new Promise((resolve, reject) => {
      stream.end(() => resolve());
      stream.once("error", reject);
    });
  }

  const stat = fs.statSync(filePath);
  return { tables: tableCount, rows: totalRows, sqlBytes: stat.size };
}

function listSnapshotIds() {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  return fs
    .readdirSync(BACKUP_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && ID_RE.test(d.name))
    .map((d) => d.name)
    .sort((a, b) => b.localeCompare(a));
}

function snapshotUploads(destUploadsDir, prevUploadsDir) {
  ensureDir(destUploadsDir);
  if (!fs.existsSync(UPLOAD_DIR)) {
    return { uploadsCount: 0, uploadsBytes: 0, uploadsCopied: 0 };
  }

  let uploadsCount = 0;
  let uploadsBytes = 0;
  let uploadsCopied = 0;

  const walk = (srcDir, relDir = "") => {
    const entries = fs.readdirSync(srcDir, { withFileTypes: true });
    for (const entry of entries) {
      const srcPath = path.join(srcDir, entry.name);
      const relPath = path.join(relDir, entry.name);
      const dstPath = path.join(destUploadsDir, relPath);
      if (entry.isDirectory()) {
        ensureDir(dstPath);
        walk(srcPath, relPath);
      } else if (entry.isFile()) {
        const st = fs.statSync(srcPath);
        uploadsCount += 1;
        uploadsBytes += st.size;

        // Hardlink from previous snapshot when unchanged to save disk space
        let linked = false;
        if (prevUploadsDir) {
          const prevPath = path.join(prevUploadsDir, relPath);
          try {
            if (fs.existsSync(prevPath)) {
              const pst = fs.statSync(prevPath);
              if (pst.size === st.size && Math.abs(pst.mtimeMs - st.mtimeMs) < 1000) {
                fs.linkSync(prevPath, dstPath);
                linked = true;
              }
            }
          } catch {
            linked = false;
          }
        }
        if (!linked) {
          fs.copyFileSync(srcPath, dstPath);
          uploadsCopied += 1;
        }
      }
    }
  };

  walk(UPLOAD_DIR);
  return { uploadsCount, uploadsBytes, uploadsCopied };
}

function pruneOldBackups() {
  const ids = listSnapshotIds();
  if (ids.length <= MIN_KEEP_COUNT) return 0;

  const cutoff = Date.now() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let removed = 0;

  ids.forEach((id, idx) => {
    if (idx < MIN_KEEP_COUNT) return;
    const dir = safeSnapshotPath(id);
    if (!dir) return;
    let ts = 0;
    try {
      const meta = JSON.parse(fs.readFileSync(path.join(dir, "meta.json"), "utf8"));
      ts = new Date(meta.createdAt).getTime() || 0;
    } catch {
      try {
        ts = fs.statSync(dir).mtimeMs;
      } catch {
        ts = 0;
      }
    }
    if (ts > 0 && ts < cutoff) {
      fs.rmSync(dir, { recursive: true, force: true });
      removed += 1;
    }
  });
  return removed;
}

exports.createBackup = async ({ trigger = "manual" } = {}) => {
  if (isRunning) {
    const err = new Error("A backup is already running. Please wait a moment.");
    err.status = 409;
    throw err;
  }

  isRunning = true;
  const startedAt = Date.now();
  ensureDir(BACKUP_DIR);

  const prevIds = listSnapshotIds();
  const prevUploadsDir = prevIds.length ? path.join(BACKUP_DIR, prevIds[0], "uploads") : null;

  let id = makeBackupId();
  if (fs.existsSync(path.join(BACKUP_DIR, id))) {
    id = makeBackupId(new Date(Date.now() + 1000));
  }
  const snapDir = path.join(BACKUP_DIR, id);

  try {
    ensureDir(snapDir);
    const sqlPath = path.join(snapDir, "database.sql");
    const dbMeta = await dumpDatabaseToFile(sqlPath);
    const upMeta = snapshotUploads(path.join(snapDir, "uploads"), prevUploadsDir);

    const meta = {
      id,
      createdAt: new Date().toISOString(),
      dbName: process.env.DB_NAME || "",
      trigger,
      ...dbMeta,
      ...upMeta,
      durationMs: Date.now() - startedAt,
    };

    fs.writeFileSync(path.join(snapDir, "meta.json"), JSON.stringify(meta, null, 2), "utf8");
    const pruned = pruneOldBackups();
    return { ...meta, pruned };
  } catch (err) {
    try {
      fs.rmSync(snapDir, { recursive: true, force: true });
    } catch {}
    throw err;
  } finally {
    isRunning = false;
  }
};

exports.listBackups = () => {
  ensureDir(BACKUP_DIR);
  const items = listSnapshotIds().map((id) => {
    const dir = path.join(BACKUP_DIR, id);
    const metaPath = path.join(dir, "meta.json");
    if (fs.existsSync(metaPath)) {
      try {
        return JSON.parse(fs.readFileSync(metaPath, "utf8"));
      } catch {}
    }
    const sqlPath = path.join(dir, "database.sql");
    const sqlBytes = fs.existsSync(sqlPath) ? fs.statSync(sqlPath).size : 0;
    return {
      id,
      createdAt: fs.statSync(dir).mtime.toISOString(),
      dbName: process.env.DB_NAME || "",
      trigger: "unknown",
      tables: null,
      rows: null,
      sqlBytes,
      uploadsCount: null,
      uploadsBytes: null,
      uploadsCopied: null,
      durationMs: null,
    };
  });

  return {
    backupDir: BACKUP_DIR,
    retentionDays: RETENTION_DAYS,
    isRunning,
    lastAutoCheck,
    items,
  };
};

exports.getSqlPath = (id) => {
  const dir = safeSnapshotPath(id);
  if (!dir) {
    const err = new Error("Invalid backup ID");
    err.status = 400;
    throw err;
  }
  const sqlPath = path.join(dir, "database.sql");
  if (!fs.existsSync(sqlPath)) {
    const err = new Error("Backup SQL file not found");
    err.status = 404;
    throw err;
  }
  return { sqlPath, filename: `spark-backup-${id}.sql` };
};

exports.deleteBackup = (id) => {
  const dir = safeSnapshotPath(id);
  if (!dir || !fs.existsSync(dir)) {
    const err = new Error("Backup not found");
    err.status = 404;
    throw err;
  }
  fs.rmSync(dir, { recursive: true, force: true });
  return { deleted: id };
};

exports.runAutoBackupIfDue = async () => {
  lastAutoCheck = new Date().toISOString();
  try {
    const todayPrefix = dateStamp();
    const hasToday = listSnapshotIds().some((id) => id.startsWith(todayPrefix));
    if (hasToday) return { skipped: true, reason: "already_backed_up_today" };
    const meta = await exports.createBackup({ trigger: "auto" });
    console.log(
      `✅ Daily backup created: ${meta.id} (${meta.tables} tables, ${meta.rows} rows, ${meta.uploadsCount} files)`
    );
    return meta;
  } catch (err) {
    console.error("❌ Automated backup failed:", err.message);
    return { error: err.message };
  }
};

exports.startAutoScheduler = () => {
  if (schedulerStarted) return;
  schedulerStarted = true;
  // First check 20s after boot, then once per hour
  const initial = setTimeout(() => exports.runAutoBackupIfDue(), 20 * 1000);
  if (initial.unref) initial.unref();
  const interval = setInterval(() => exports.runAutoBackupIfDue(), 60 * 60 * 1000);
  if (interval.unref) interval.unref();
};
