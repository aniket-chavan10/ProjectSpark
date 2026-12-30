// Manual CLI backup script: npm run backup
require("dotenv").config();
const db = require("../dbconfigure");
const backupService = require("../services/backupService");

(async () => {
  try {
    console.log("Starting backup (MySQL + uploads)...");
    const meta = await backupService.createBackup({ trigger: "cli" });
    console.log(
      `Done: ${meta.id} | ${meta.tables} tables, ${meta.rows} rows | ` +
        `SQL ${(meta.sqlBytes / 1024).toFixed(1)} KB | ` +
        `${meta.uploadsCount} files (${meta.uploadsCopied} copied) | ${meta.durationMs}ms`
    );
    if (meta.pruned > 0) console.log(`Pruned ${meta.pruned} old backup(s).`);
  } catch (err) {
    console.error("Backup failed:", err.message);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
})();
