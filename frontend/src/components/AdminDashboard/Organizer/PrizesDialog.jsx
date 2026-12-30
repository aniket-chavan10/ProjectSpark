// Organizer modal to configure tournament prizes (1st–4th cash + trophy, special awards, custom prizes)
// and multiple sponsors per prize (with name, photo, role, and contribution). Editable at any time.
import { useEffect, useMemo, useRef, useState } from "react";
import { LuImagePlus, LuPlus, LuTrash2, LuTrophy, LuX } from "react-icons/lu";
import tournamentApi from "../../../api/tournamentApi1";
import { fileUrl } from "../../../api/sparkApi";
import { Alert, Dialog, Spinner } from "../../ui/kit";
import ImageCropper from "../../ui/ImageCropper";
import { btn, field, label } from "../../ui/classes";

const DEFAULT_ROWS = [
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

const ROLE_OPTIONS = [
  { value: "cash", label: "Cash" },
  { value: "trophy", label: "Trophy" },
  { value: "both", label: "Cash + Trophy" },
  { value: "gift", label: "Item / Gift" },
];

const makeEmptySponsor = (defaultRole = "cash") => ({
  _uid: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  name: "",
  photo: null,
  contribution: "",
  role: defaultRole,
});

function hydrateRows(existing = []) {
  const byKey = new Map((existing || []).map((p) => [p.key, p]));
  const base = DEFAULT_ROWS.map((def) => {
    const saved = byKey.get(def.key);
    byKey.delete(def.key);
    return {
      ...def,
      cashAmount: saved && saved.cashAmount !== null && saved.cashAmount !== undefined ? String(saved.cashAmount) : "",
      prizeText: saved?.prizeText || "",
      hasTrophy: saved ? Boolean(saved.hasTrophy) : def.hasTrophy,
      sponsors: (saved?.sponsors || []).map((s, idx) => ({
        _uid: `saved-${s.id || idx}-${Math.random().toString(36).slice(2, 6)}`,
        name: s.name || "",
        photo: s.photo || null,
        contribution: s.contribution || "",
        role: s.role || (def.group === "position" ? "cash" : "gift"),
      })),
    };
  });

  const customs = [...byKey.values()].map((p, idx) => ({
    group: "custom",
    key: p.key || `custom_${idx + 1}`,
    title: p.title || "",
    cashAmount: p.cashAmount !== null && p.cashAmount !== undefined ? String(p.cashAmount) : "",
    prizeText: p.prizeText || "",
    hasTrophy: Boolean(p.hasTrophy),
    sortOrder: p.sortOrder || 30 + idx,
    sponsors: (p.sponsors || []).map((s, sIdx) => ({
      _uid: `c-${s.id || sIdx}-${Math.random().toString(36).slice(2, 6)}`,
      name: s.name || "",
      photo: s.photo || null,
      contribution: s.contribution || "",
      role: s.role || "gift",
    })),
  }));

  return [...base, ...customs];
}

function PrizeEditorCard({ prize, uploadingUid, onChange, onRemoveCustom, onPickPhoto }) {
  const isPosition = prize.group === "position";
  const isCustom = prize.group === "custom";

  const addSponsor = () => {
    onChange({
      ...prize,
      sponsors: [...(prize.sponsors || []), makeEmptySponsor(isPosition ? "cash" : "gift")],
    });
  };

  const updateSponsor = (uid, patch) => {
    onChange({
      ...prize,
      sponsors: (prize.sponsors || []).map((s) => (s._uid === uid ? { ...s, ...patch } : s)),
    });
  };

  const removeSponsor = (uid) => {
    onChange({
      ...prize,
      sponsors: (prize.sponsors || []).filter((s) => s._uid !== uid),
    });
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <span
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
              prize.key === "pos_1"
                ? "bg-amber-400 text-[#071529]"
                : isPosition
                  ? "bg-[#0b1f3a] text-white"
                  : "bg-[#0b1f3a]/10 text-[#0b1f3a]"
            }`}
          >
            {prize.key === "pos_1" ? "1" : prize.key === "pos_2" ? "2" : prize.key === "pos_3" ? "3" : prize.key === "pos_4" ? "4" : <LuTrophy className="h-3.5 w-3.5" />}
          </span>
          {isCustom ? (
            <input
              type="text"
              value={prize.title}
              onChange={(e) => onChange({ ...prize, title: e.target.value })}
              placeholder="Custom prize title (e.g. Most Sixes)"
              className={`${field} py-1.5 font-bold`}
            />
          ) : (
            <h4 className="truncate text-sm font-bold text-[#0b1f3a]">{prize.title}</h4>
          )}
        </div>

        <div className="flex items-center gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-slate-600">
            <input
              type="checkbox"
              checked={Boolean(prize.hasTrophy)}
              onChange={(e) => onChange({ ...prize, hasTrophy: e.target.checked })}
              className="h-3.5 w-3.5 rounded border-slate-300 text-[#0b1f3a] focus:ring-[#0b1f3a]"
            />
            + Trophy
          </label>
          {isCustom && (
            <button
              type="button"
              onClick={onRemoveCustom}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
              aria-label="Remove custom prize"
            >
              <LuTrash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Prize amount / item */}
      <div className="mt-3 grid gap-2.5 sm:grid-cols-[160px_1fr]">
        <div>
          <label className={label}>Cash (₹)</label>
          <input
            type="number"
            min="0"
            inputMode="numeric"
            value={prize.cashAmount}
            onChange={(e) => onChange({ ...prize, cashAmount: e.target.value })}
            placeholder={isPosition ? "e.g. 50000" : "Optional"}
            className={`${field} py-2`}
          />
        </div>
        <div>
          <label className={label}>
            {isPosition ? "Trophy / extra note (optional)" : "Prize item (e.g. Bike, Shoes, Trophy)"}
          </label>
          <input
            type="text"
            maxLength={160}
            value={prize.prizeText}
            onChange={(e) => onChange({ ...prize, prizeText: e.target.value })}
            placeholder={isPosition ? "e.g. Grand Championship Trophy" : "e.g. Sports Shoes / Cycle / Bike"}
            className={`${field} py-2`}
          />
        </div>
      </div>

      {/* Multiple Sponsors */}
      <div className="mt-3.5 border-t border-slate-200/80 pt-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-extrabold uppercase tracking-[0.12em] text-slate-500">
            Prize sponsors ({(prize.sponsors || []).length})
          </span>
          <button
            type="button"
            onClick={addSponsor}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-[#0b1f3a] transition hover:bg-slate-100"
          >
            <LuPlus className="h-3 w-3" /> Add sponsor
          </button>
        </div>

        {(prize.sponsors || []).length > 0 && (
          <div className="space-y-2.5">
            {prize.sponsors.map((s) => {
              const photoUrl = fileUrl(s.photo);
              const isUploading = uploadingUid === `${prize.key}:${s._uid}`;
              return (
                <div
                  key={s._uid}
                  className="grid gap-2 rounded-lg border border-slate-200 bg-white p-2.5 sm:grid-cols-[auto_1fr_115px_125px_auto] sm:items-center"
                >
                  {/* Photo picker (uses single non-scrolled file input ref so scrolling never glitches) */}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPickPhoto(prize.key, s._uid)}
                      title="Upload sponsor photo"
                      className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-dashed border-slate-300 bg-slate-50 text-slate-400 transition hover:border-[#0b1f3a] hover:text-[#0b1f3a]"
                    >
                      {isUploading ? (
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-[#0b1f3a]" />
                      ) : photoUrl ? (
                        <img src={photoUrl} alt="" className="h-full w-full object-cover object-top" />
                      ) : (
                        <LuImagePlus className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onPickPhoto(prize.key, s._uid)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[10.5px] font-semibold text-slate-700 hover:bg-slate-100 sm:hidden"
                    >
                      {photoUrl ? "Change" : "Add photo"}
                    </button>
                    {photoUrl && (
                      <button
                        type="button"
                        onClick={() => updateSponsor(s._uid, { photo: null })}
                        className="text-[10.5px] font-semibold text-slate-400 hover:text-red-600 sm:hidden"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {/* Sponsor name */}
                  <input
                    type="text"
                    maxLength={120}
                    value={s.name}
                    onChange={(e) => updateSponsor(s._uid, { name: e.target.value })}
                    placeholder="Sponsor name"
                    className={`${field} py-1.5 text-xs`}
                  />

                  {/* Role */}
                  <select
                    value={s.role}
                    onChange={(e) => updateSponsor(s._uid, { role: e.target.value })}
                    className={`${field} py-1.5 text-xs`}
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>

                  {/* Contribution */}
                  <input
                    type="text"
                    maxLength={100}
                    value={s.contribution}
                    onChange={(e) => updateSponsor(s._uid, { contribution: e.target.value })}
                    placeholder="e.g. ₹25,000"
                    className={`${field} py-1.5 text-xs`}
                  />

                  {/* Remove sponsor */}
                  <button
                    type="button"
                    onClick={() => removeSponsor(s._uid)}
                    aria-label="Remove sponsor"
                    className="inline-flex h-8 w-8 items-center justify-center justify-self-end rounded-md text-slate-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <LuX className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function PrizesDialog({ tournament, onClose, onSaved }) {
  const tournamentId = tournament?.tournament_id || tournament?.id;
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("positions");
  const [uploadingKey, setUploadingKey] = useState(null);
  const [cropState, setCropState] = useState(null); // { prizeKey, uid, src, fileName }
  const fileInputRef = useRef(null);
  const pendingPhotoRef = useRef(null); // { prizeKey, uid }

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError("");
    tournamentApi
      .getTournamentPrizes(tournamentId)
      .then((list) => {
        if (alive) setRows(hydrateRows(list));
      })
      .catch(() => {
        if (alive) {
          setRows(hydrateRows([]));
          setError("Could not load existing prizes.");
        }
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [tournamentId]);

  const updateRow = (key, nextRow) => {
    setRows((prev) => prev.map((r) => (r.key === key ? nextRow : r)));
  };

  const addCustomPrize = () => {
    const key = `custom_${Date.now().toString(36).slice(-5)}`;
    setRows((prev) => [
      ...prev,
      {
        group: "custom",
        key,
        title: "",
        cashAmount: "",
        prizeText: "",
        hasTrophy: false,
        sortOrder: 30 + prev.length,
        sponsors: [],
      },
    ]);
    setActiveTab("awards");
  };

  const removeCustomPrize = (key) => {
    setRows((prev) => prev.filter((r) => r.key !== key));
  };

  const openFilePicker = (prizeKey, uid) => {
    pendingPhotoRef.current = { prizeKey, uid };
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const onFileChosen = (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const target = pendingPhotoRef.current;
    pendingPhotoRef.current = null;
    if (!file || !target) return;
    startCrop(target.prizeKey, target.uid, file);
  };

  const startCrop = (prizeKey, uid, file) => {
    if (!file) return;
    if (!file.type || !file.type.startsWith("image/")) {
      setError("Please select an image file (JPG, PNG or WebP).");
      return;
    }
    const src = URL.createObjectURL(file);
    setCropState({ prizeKey, uid, src, fileName: file.name || "sponsor.jpg" });
  };

  const closeCrop = () => {
    if (cropState?.src) URL.revokeObjectURL(cropState.src);
    setCropState(null);
  };

  const handlePhotoUpload = async (prizeKey, uid, file) => {
    if (!file) return;
    setUploadingKey(`${prizeKey}:${uid}`);
    setError("");
    try {
      const savedPath = await tournamentApi.uploadPrizeSponsorPhoto(tournamentId, file);
      if (savedPath) {
        setRows((prev) =>
          prev.map((r) =>
            r.key === prizeKey
              ? {
                  ...r,
                  sponsors: (r.sponsors || []).map((s) => (s._uid === uid ? { ...s, photo: savedPath } : s)),
                }
              : r
          )
        );
      } else {
        setError("Photo uploaded, but server returned no file path.");
      }
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || err.message || "Could not upload sponsor photo.");
    } finally {
      setUploadingKey(null);
    }
  };

  const totalCash = useMemo(
    () =>
      rows.reduce((sum, r) => {
        const n = Number(r.cashAmount);
        return sum + (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);
      }, 0),
    [rows]
  );

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const saved = await tournamentApi.saveTournamentPrizes(tournamentId, rows);
      if (onSaved) onSaved(saved);
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Could not save prizes.");
    } finally {
      setSaving(false);
    }
  };

  const positionRows = rows.filter((r) => r.group === "position");
  const awardRows = rows.filter((r) => r.group !== "position");

  return (
    <>
      <Dialog
        width="max-w-3xl"
        title="Prizes & Sponsors"
        subtitle={`Add prize money, trophies, special award gifts, and sponsor details for ${tournament?.name || "this tournament"}. You can edit these at any time.`}
        onClose={cropState ? undefined : onClose}
        locked={Boolean(cropState)}
        footer={
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs font-semibold text-slate-600">
              Total cash pool:{" "}
              <strong className="text-sm text-[#0b1f3a] tabular-nums">
                ₹{totalCash.toLocaleString("en-IN")}
              </strong>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className={`${btn.secondary} py-2 text-xs`}>
                Cancel
              </button>
              <button type="submit" form="prizes-form" disabled={saving} className={`${btn.dark} py-2 text-xs`}>
                {saving ? "Saving…" : "Save prizes"}
              </button>
            </div>
          </div>
        }
      >
        {loading ? (
          <Spinner label="Loading prizes…" />
        ) : (
          <form id="prizes-form" onSubmit={save} className="space-y-4">
            {error && <Alert tone="error">{error}</Alert>}

            {/* Sub-tabs */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab("positions")}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    activeTab === "positions"
                      ? "bg-[#0b1f3a] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Team prizes (1st–4th)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("awards")}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                    activeTab === "awards"
                      ? "bg-[#0b1f3a] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  Special awards ({awardRows.length})
                </button>
              </div>
              {activeTab === "awards" && (
                <button type="button" onClick={addCustomPrize} className={`${btn.secondary} py-1.5 text-xs`}>
                  <LuPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add custom prize
                </button>
              )}
            </div>

            <div className="space-y-3">
              {(activeTab === "positions" ? positionRows : awardRows).map((r) => (
                <PrizeEditorCard
                  key={r.key}
                  prize={r}
                  uploadingUid={uploadingKey}
                  onChange={(next) => updateRow(r.key, next)}
                  onRemoveCustom={() => removeCustomPrize(r.key)}
                  onPickPhoto={openFilePicker}
                />
              ))}
            </div>

            <p className="text-[11px] text-slate-500">
              Multiple sponsors can share one prize (e.g. Person A ₹25,000 + Person B ₹25,000 for 1st Prize ₹50,000, plus Person C for Trophy). Empty rows are skipped automatically.
            </p>
          </form>
        )}
      </Dialog>

      {/* Single hidden file input outside scroll container */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={onFileChosen}
      />

      {/* Cropper rendered as a sibling portal (never inside a scrollable card list) */}
      {cropState && (
        <ImageCropper
          src={cropState.src}
          fileName={cropState.fileName}
          title="Crop sponsor photo"
          hint="Drag to position · Zoom to frame face or logo"
          shape="round"
          aspect={1}
          outputWidth={400}
          onCancel={closeCrop}
          onDone={(croppedFile) => {
            const { prizeKey, uid } = cropState;
            closeCrop();
            handlePhotoUpload(prizeKey, uid, croppedFile);
          }}
        />
      )}
    </>
  );
}
