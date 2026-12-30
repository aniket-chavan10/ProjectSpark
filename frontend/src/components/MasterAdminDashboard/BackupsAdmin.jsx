import { useEffect, useState } from "react";
import {
  LuDatabaseBackup,
  LuDownload,
  LuFolderOpen,
  LuHardDrive,
  LuRefreshCw,
  LuTrash2,
} from "react-icons/lu";
import { associationApi } from "../../api/sparkApi";
import { Banner, Pill, Spinner } from "../AdminDashboard/Team/common";
import { btn, card } from "../ui/classes";

const formatBytes = (bytes) => {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return "0 B";
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
};

const formatWhen = (iso) => {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const TRIGGER_TONE = {
  auto: "green",
  manual: "blue",
  cli: "slate",
};

/** Developer / Master Admin screen to monitor daily backups, trigger a backup, and download SQL dumps. */
export default function BackupsAdmin() {
  const [info, setInfo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [downloadingId, setDownloadingId] = useState(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const load = () =>
    associationApi
      .backups()
      .then((d) => setInfo(d))
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  const runNow = async () => {
    setBusy(true);
    setError("");
    setDone("");
    try {
      const meta = await associationApi.runBackup();
      setDone(
        `Backup ${meta.id} created (${meta.tables} tables, ${meta.rows} rows, ${meta.uploadsCount} upload files).`
      );
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const downloadSql = async (item) => {
    setDownloadingId(item.id);
    setError("");
    try {
      const blob = await associationApi.downloadBackupSql(item.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `spark-backup-${item.id}.sql`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(e.message || "Could not download backup SQL.");
    } finally {
      setDownloadingId(null);
    }
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete backup ${item.id}?`)) return;
    setError("");
    setDone("");
    try {
      await associationApi.deleteBackup(item.id);
      setDone(`Backup ${item.id} deleted.`);
      await load();
    } catch (e) {
      setError(e.message);
    }
  };

  const items = info?.items || [];
  const latest = items[0] || null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Backups</h1>
          <p className="mt-1 text-sm text-slate-500">
            Daily automatic backups of MySQL database and uploaded images.
          </p>
        </div>

        <button
          type="button"
          onClick={runNow}
          disabled={busy || info?.isRunning}
          className={btn.dark}
        >
          <LuDatabaseBackup className="h-4 w-4" aria-hidden="true" />
          {busy || info?.isRunning ? "Backing up…" : "Back up now"}
        </button>
      </div>

      {error && <Banner tone="error" onClose={() => setError("")}>{error}</Banner>}
      {done && <Banner tone="success" onClose={() => setDone("")}>{done}</Banner>}

      {!info && !error && <Spinner />}

      {info && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className={`${card} p-4`}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Last backup
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {latest ? formatWhen(latest.createdAt) : "No backups yet"}
              </p>
              {latest && (
                <p className="mt-0.5 text-xs text-slate-500">
                  {latest.tables ?? "—"} tables · {latest.rows ?? "—"} rows · {latest.uploadsCount ?? "—"} files
                </p>
              )}
            </div>

            <div className={`${card} p-4`}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Snapshots saved
              </p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                {items.length}
              </p>
              <p className="text-xs text-slate-500">
                Auto-prunes older than {info.retentionDays} days
              </p>
            </div>

            <div className={`${card} p-4`}>
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Auto schedule
              </p>
              <p className="mt-1 text-sm font-bold text-emerald-700">
                Daily (once per day)
              </p>
              <p className="mt-0.5 truncate text-xs text-slate-500" title={info.backupDir}>
                {info.backupDir}
              </p>
            </div>
          </div>

          {items.length === 0 ? (
            <Banner>No backups created yet. Click “Back up now” to create your first snapshot.</Banner>
          ) : (
            <div className={`${card} overflow-hidden`}>
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <LuHardDrive className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  Saved snapshots
                </span>
                <button
                  type="button"
                  onClick={load}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-slate-900"
                >
                  <LuRefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Refresh
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-100 text-sm">
                  <thead className="bg-slate-50 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-4 py-2.5">Snapshot</th>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5">Database</th>
                      <th className="px-4 py-2.5">SQL size</th>
                      <th className="px-4 py-2.5">Uploads</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3">
                          <p className="font-mono text-xs font-semibold text-slate-900">{item.id}</p>
                          <p className="text-[11px] text-slate-500">{formatWhen(item.createdAt)}</p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <Pill tone={TRIGGER_TONE[item.trigger] || "slate"}>
                            {item.trigger || "auto"}
                          </Pill>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 tabular-nums">
                          {item.tables ?? "—"} tables · {item.rows ?? "—"} rows
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs font-semibold text-slate-700 tabular-nums">
                          {formatBytes(item.sqlBytes)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600 tabular-nums">
                          {item.uploadsCount ?? "—"} files
                          {item.uploadsBytes ? ` (${formatBytes(item.uploadsBytes)})` : ""}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => downloadSql(item)}
                              disabled={downloadingId === item.id}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0b1f3a] hover:underline disabled:opacity-50"
                            >
                              <LuDownload className="h-3.5 w-3.5" aria-hidden="true" />
                              {downloadingId === item.id ? "Downloading…" : "SQL"}
                            </button>
                            <button
                              type="button"
                              onClick={() => remove(item)}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                            >
                              <LuTrash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600">
            <p className="flex items-center gap-1.5 font-bold text-slate-800">
              <LuFolderOpen className="h-4 w-4 text-slate-500" aria-hidden="true" />
              How to restore
            </p>
            <p className="mt-1">
              Database: <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] ring-1 ring-slate-200">mysql -u &lt;user&gt; -p &lt;db_name&gt; &lt; database.sql</code>
            </p>
            <p className="mt-1">
              Images: copy files back from the snapshot&apos;s <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] ring-1 ring-slate-200">uploads/</code> folder into <code className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] ring-1 ring-slate-200">backend/uploads/</code>.
              Unchanged image files are hardlinked between daily snapshots to save disk space.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
