import React, { useEffect, useState } from "react";
import { LuImagePlus, LuMegaphone, LuPencil, LuPlus, LuShield, LuTrash2 } from "react-icons/lu";
import { associationApi, fileUrl } from "../../api/sparkApi";
import { useBranding } from "../../contexts/BrandingContext";
import { Banner, Pill, Spinner } from "../AdminDashboard/Team/common";
import ImageCropper from "../ui/ImageCropper";
import { btn, card, field, label } from "../ui/classes";

const BLANK_SLIDE = { title: "", description: "", sortOrder: 0, active: true, image: null };

/** Master Admin screen to manage the home page Hero Carousel slides & Running Notice Ticker line. */
export default function HomeBannerAdmin() {
  const { refresh: refreshGlobalBrand } = useBranding();
  const [brandName, setBrandName] = useState("Cricket Association");
  const [brandTagline, setBrandTagline] = useState("Official Portal");
  const [brandLogo, setBrandLogo] = useState(null);
  const [brandLogoFile, setBrandLogoFile] = useState(null);
  const [brandLogoPreview, setBrandLogoPreview] = useState(null);
  const [brandRemoveLogo, setBrandRemoveLogo] = useState(false);
  const [showPoweredBy, setShowPoweredBy] = useState(true);
  const [brandBusy, setBrandBusy] = useState(false);

  const [slides, setSlides] = useState(null);
  const [form, setForm] = useState(BLANK_SLIDE);
  const [editing, setEditing] = useState(null);
  const [busy, setBusy] = useState(false);
  const [crop, setCrop] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);

  const [tickerText, setTickerText] = useState("");
  const [tickerActive, setTickerActive] = useState(false);
  const [tickerBusy, setTickerBusy] = useState(false);

  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const load = () =>
    Promise.all([
      associationApi.homeSlides(),
      associationApi.noticeTicker(),
      associationApi.branding().catch(() => null),
    ])
      .then(([s, t, b]) => {
        setSlides(Array.isArray(s) ? s : []);
        setTickerText(t?.text || "");
        setTickerActive(Boolean(t?.active));
        if (b) {
          setBrandName(b.name || "Cricket Association");
          setBrandTagline(b.tagline ?? "Official Portal");
          setBrandLogo(b.logo || null);
          setBrandLogoFile(null);
          setBrandLogoPreview(null);
          setBrandRemoveLogo(false);
          setShowPoweredBy(b.showPoweredBy !== false);
        }
      })
      .catch((e) => setError(e.message));

  useEffect(() => {
    load();
  }, []);

  useEffect(() => () => crop && URL.revokeObjectURL(crop.url), [crop]);
  useEffect(() => () => previewUrl && URL.revokeObjectURL(previewUrl), [previewUrl]);
  useEffect(() => () => brandLogoPreview && URL.revokeObjectURL(brandLogoPreview), [brandLogoPreview]);

  const pickBrandLogo = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      setError("Choose a PNG, JPG, WebP or SVG logo.");
      return;
    }
    setError("");
    setBrandLogoFile(file);
    setBrandLogoPreview(URL.createObjectURL(file));
    setBrandRemoveLogo(false);
  };

  const saveBranding = async (e) => {
    e.preventDefault();
    setBrandBusy(true);
    setError("");
    setDone("");
    try {
      const fd = new FormData();
      fd.append("name", brandName.trim() || "Cricket Association");
      fd.append("tagline", brandTagline.trim());
      fd.append("showPoweredBy", showPoweredBy ? "true" : "false");
      if (brandLogoFile) fd.append("logo", brandLogoFile);
      if (brandRemoveLogo) fd.append("removeLogo", "true");
      const saved = await associationApi.saveBranding(fd);
      setBrandName(saved.name || "Cricket Association");
      setBrandTagline(saved.tagline ?? "");
      setBrandLogo(saved.logo || null);
      setBrandLogoFile(null);
      setBrandLogoPreview(null);
      setBrandRemoveLogo(false);
      setShowPoweredBy(saved.showPoweredBy !== false);
      await refreshGlobalBrand();
      setDone("Association branding saved and updated across the site.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBrandBusy(false);
    }
  };

  const pickSlideImage = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      setError("Choose a PNG, JPG or WebP image.");
      return;
    }
    setError("");
    setCrop({ url: URL.createObjectURL(file), name: file.name });
  };

  const applyCroppedImage = (croppedFile) => {
    setCrop(null);
    setForm((prev) => ({ ...prev, image: croppedFile }));
    setPreviewUrl(URL.createObjectURL(croppedFile));
  };

  const saveTicker = async (e) => {
    e.preventDefault();
    setTickerBusy(true);
    setError("");
    setDone("");
    try {
      await associationApi.saveNoticeTicker({ text: tickerText, active: tickerActive });
      setDone("Running notice line saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setTickerBusy(false);
    }
  };

  const saveSlide = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setDone("");
    try {
      const fd = new FormData();
      fd.append("title", form.title || "");
      fd.append("description", form.description || "");
      fd.append("sortOrder", String(form.sortOrder ?? 0));
      fd.append("active", form.active ? "true" : "false");
      if (form.image) fd.append("image", form.image);
      await associationApi.saveHomeSlide(editing, fd);
      setDone(editing ? "Slide updated." : "Slide added to home carousel.");
      setForm(BLANK_SLIDE);
      setPreviewUrl(null);
      setEditing(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const editSlide = (s) => {
    setEditing(s.id);
    setPreviewUrl(s.image ? fileUrl(s.image) : null);
    setForm({
      title: s.title || "",
      description: s.description || "",
      sortOrder: s.sortOrder ?? 0,
      active: Boolean(s.active),
      image: null,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const removeSlide = async (s) => {
    if (!window.confirm(`Delete slide "${s.title || "Untitled"}"?`)) return;
    setError("");
    try {
      await associationApi.deleteHomeSlide(s.id);
      setDone("Slide removed.");
      await load();
    } catch (err) {
      setError(err.message);
    }
  };

  const shownLogo = brandRemoveLogo ? null : brandLogoPreview || (brandLogo ? fileUrl(brandLogo) : null);
  const brandInitials = String(brandName || "CA")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Branding, banner &amp; ticker</h1>
        <p className="mt-1 text-sm text-slate-500">
          Set your association logo and name for the navbar, plus the running notice line and home carousel slides.
        </p>
      </div>

      {error && <Banner tone="error" onClose={() => setError("")}>{error}</Banner>}
      {done && <Banner tone="success" onClose={() => setDone("")}>{done}</Banner>}

      {/* Association Branding Editor (Navbar logo + name + Powered by Snicko toggle) */}
      <form onSubmit={saveBranding} className={`${card} space-y-5 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LuShield className="h-5 w-5 text-[#0b1f3a]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Association branding</h2>
              <p className="text-xs text-slate-500">Shown in the top navbar, footer, sign-in pages, and dashboard header.</p>
            </div>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={showPoweredBy}
              onChange={(e) => setShowPoweredBy(e.target.checked)}
              className="h-4 w-4 accent-[#0b1f3a]"
            />
            Show &ldquo;Powered by SNICKO&rdquo; in footer
          </label>
        </div>

        {/* Live Navbar Preview */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#071529] px-4 py-3 text-white">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-slate-400">Live navbar preview</p>
          <div className="flex items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-2.5">
              {shownLogo ? (
                <img src={shownLogo} alt="" className="h-9 w-9 shrink-0 rounded-lg object-contain" />
              ) : (
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#d4af57]/60 bg-[#13325b] font-display text-sm font-extrabold text-[#f0d17a]">
                  {brandInitials || "CA"}
                </span>
              )}
              <div className="min-w-0 leading-none">
                <p className="truncate font-display text-lg font-extrabold uppercase tracking-[0.08em]">
                  {brandName || "Cricket Association"}
                </p>
                {brandTagline && (
                  <p className="mt-0.5 truncate text-[8.5px] font-semibold uppercase tracking-[0.2em] text-[#d4af57]">
                    {brandTagline}
                  </p>
                )}
              </div>
            </div>
            {showPoweredBy && (
              <span className="hidden items-center gap-1.5 text-[10px] uppercase tracking-wider text-slate-400 sm:inline-flex">
                Footer: Powered by <img src="/snicko-logo.png" alt="SNICKO" className="h-3 w-auto" />
              </span>
            )}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-[1fr_1fr_auto]">
          <div>
            <label className={label}>Association name</label>
            <input
              type="text"
              className={field}
              value={brandName}
              onChange={(e) => setBrandName(e.target.value)}
              placeholder="e.g. Jawali Taluka Cricket Association"
              maxLength={80}
              required
            />
          </div>
          <div>
            <label className={label}>Short tagline <span className="font-normal text-slate-400">(optional)</span></label>
            <input
              type="text"
              className={field}
              value={brandTagline}
              onChange={(e) => setBrandTagline(e.target.value)}
              placeholder="e.g. Official Portal"
              maxLength={80}
            />
          </div>
          <div className="flex flex-col justify-end gap-2 sm:flex-row sm:items-end">
            <label className={`${btn.secondary} cursor-pointer justify-center`}>
              <LuImagePlus className="h-4 w-4" aria-hidden="true" />
              {shownLogo ? "Change logo" : "Upload logo"}
              <input type="file" accept="image/*" className="hidden" onChange={pickBrandLogo} />
            </label>
            {shownLogo && (
              <button
                type="button"
                onClick={() => {
                  setBrandLogoFile(null);
                  setBrandLogoPreview(null);
                  setBrandRemoveLogo(true);
                }}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700 hover:bg-rose-100"
              >
                Remove
              </button>
            )}
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={brandBusy} className={btn.primary}>
            {brandBusy ? "Saving…" : "Save branding"}
          </button>
        </div>
      </form>

      {/* Running Notice Line Editor */}
      <form onSubmit={saveTicker} className={`${card} space-y-4 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LuMegaphone className="h-5 w-5 text-[#0b1f3a]" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900">Running notice line</h2>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-700">
            <input
              type="checkbox"
              checked={tickerActive}
              onChange={(e) => setTickerActive(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-[#0b1f3a]"
            />
            Show on home page
          </label>
        </div>

        <div>
          <label htmlFor="nt-text" className={label}>Notice text (Marathi / English)</label>
          <input
            id="nt-text"
            className={field}
            value={tickerText}
            onChange={(e) => setTickerText(e.target.value)}
            maxLength={500}
            placeholder="e.g. सर्व संघांनी आपली नोंदणी फी वेळेत जमा करावी..."
          />
        </div>

        {tickerText.trim() && (
          <div className="overflow-hidden rounded-lg bg-[#0b1f3a] px-3 py-2 text-xs font-medium text-slate-100">
            <span className="mr-2 rounded bg-[#d4af57] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#071529]">
              Preview
            </span>
            {tickerText}
          </div>
        )}

        <button type="submit" disabled={tickerBusy} className={btn.dark}>
          {tickerBusy ? "Saving…" : "Save notice line"}
        </button>
      </form>

      {/* Carousel Slide Editor */}
      <form onSubmit={saveSlide} className={`${card} space-y-4 p-5`}>
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <LuPlus className="h-4 w-4" aria-hidden="true" />
          {editing ? "Edit carousel slide" : "Add carousel slide"}
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sl-title" className={label}>Title (Marathi / English)</label>
            <input
              id="sl-title"
              className={field}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              maxLength={180}
            />
          </div>
          <div>
            <label htmlFor="sl-image" className={label}>Photo (cropped 16:9)</label>
            <input
              id="sl-image"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className={field}
              onChange={pickSlideImage}
            />
          </div>
        </div>

        {previewUrl && (
          <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-[#071529]">
            <img
              src={previewUrl}
              alt="Slide preview"
              className="aspect-[16/9] max-h-72 w-full object-cover object-[50%_25%]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 h-[55%] bg-gradient-to-t from-[#050d1a]/80 via-[#050d1a]/35 to-transparent"
            />
            {(form.title.trim() || form.description.trim()) && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4">
                <span className="mb-1.5 block h-[2.5px] w-7 rounded-full bg-[#d4af57]" />
                {form.title.trim() && (
                  <p className="line-clamp-2 text-lg font-extrabold leading-snug text-white [text-shadow:0_1px_6px_rgba(0,0,0,0.45)]">
                    {form.title}
                  </p>
                )}
                {form.description.trim() && (
                  <p className="mt-1 line-clamp-2 max-w-xl text-xs font-medium text-white/90 [text-shadow:0_1px_4px_rgba(0,0,0,0.5)]">
                    {form.description}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <div>
          <label htmlFor="sl-desc" className={label}>Description (Marathi / English)</label>
          <textarea
            id="sl-desc"
            rows={3}
            className={field}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            maxLength={600}
          />
        </div>

        <div className="flex flex-wrap items-center gap-5">
          <div className="w-32">
            <label htmlFor="sl-order" className={label}>Order</label>
            <input
              id="sl-order"
              type="number"
              className={field}
              value={form.sortOrder}
              onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
            />
          </div>
          <label className="mt-5 flex cursor-pointer items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-[#0b1f3a]"
            />
            Active (visible on home page)
          </label>
        </div>

        <div className="flex gap-3">
          <button type="submit" disabled={busy} className={btn.dark}>
            {busy ? "Saving…" : editing ? "Save slide" : "Add slide"}
          </button>
          {editing && (
            <button
              type="button"
              onClick={() => {
                setEditing(null);
                setPreviewUrl(null);
                setForm(BLANK_SLIDE);
              }}
              className={btn.secondary}
            >
              Cancel
            </button>
          )}
        </div>
      </form>

      {/* Slides List */}
      {!slides && !error && <Spinner />}
      {slides && slides.length === 0 && <Banner>No carousel slides yet. Add your first slide above.</Banner>}
      {slides && slides.length > 0 && (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {slides.map((s) => (
            <li key={s.id} className={`${card} flex flex-col overflow-hidden`}>
              <div className="relative aspect-[16/9] w-full bg-slate-900">
                {s.image ? (
                  <img
                    src={fileUrl(s.image)}
                    alt={s.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-xs text-slate-400">
                    No photo
                  </div>
                )}
                <span className="absolute left-2.5 top-2.5">
                  <Pill tone={s.active ? "green" : "slate"}>{s.active ? "Active" : "Hidden"}</Pill>
                </span>
              </div>
              <div className="flex flex-1 flex-col p-4">
                <p className="text-sm font-bold text-slate-900">{s.title || "Untitled slide"}</p>
                {s.description && (
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{s.description}</p>
                )}
                <div className="mt-auto flex items-center justify-between gap-2 pt-3 text-xs">
                  <span className="text-slate-400">Order: {s.sortOrder}</span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => editSlide(s)}
                      className="inline-flex items-center gap-1 font-semibold text-[#0b1f3a] hover:underline"
                    >
                      <LuPencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSlide(s)}
                      className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline"
                    >
                      <LuTrash2 className="h-3.5 w-3.5" /> Delete
                    </button>
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {crop && (
        <ImageCropper
          src={crop.url}
          fileName={crop.name}
          title="Crop carousel photo"
          hint="Drag to position · Zoom to frame"
          shape="rect"
          aspect={16 / 9}
          outputWidth={1280}
          onCancel={() => setCrop(null)}
          onDone={applyCroppedImage}
        />
      )}
    </div>
  );
}
