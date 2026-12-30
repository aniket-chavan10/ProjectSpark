import React, { useState } from "react";
import { LuCalendarDays, LuImagePlus, LuLock, LuMapPin, LuMaximize2, LuPencil, LuSettings2, LuTrophy, LuTv } from "react-icons/lu";
import tournamentApi from "../../../api/tournamentApi1";
import { fileUrl } from "../../../api/sparkApi";
import { Alert, Badge, Dialog, EmptyState, Spinner } from "../../ui/kit";
import ImageLightbox from "../../ui/ImageLightbox";
import ImageCropper from "../../ui/ImageCropper";
import StreamLinksDialog from "./StreamLinksDialog";
import PrizesDialog from "./PrizesDialog";
import { btn, field, label } from "../../ui/classes";

const formatDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");

const EMPTY_FORM = { id: null, name: "", banner: null, venue: "", mode: "create" };

// Step 1: the tournaments the association has reserved for this team, and setting one up.
export default function TournamentList({ loaded = true, tournaments, onViewTeams, onRefresh, onTournamentCreated }) {
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null); // { type: "error" | "success", text }
  const [lightbox, setLightbox] = useState(null); // { src, title }
  const [streamsFor, setStreamsFor] = useState(null); // tournament object
  const [prizesFor, setPrizesFor] = useState(null); // tournament object
  const [bannerCrop, setBannerCrop] = useState(null); // { src, fileName }
  const [bannerPreview, setBannerPreview] = useState(null); // objectURL preview for newly cropped banner

  const clearBannerPreview = () => {
    if (bannerPreview) URL.revokeObjectURL(bannerPreview);
    setBannerPreview(null);
  };

  const handleSetup = (t) => {
    clearBannerPreview();
    setFormData({ ...EMPTY_FORM, id: t.schedule_id });
    setMessage(null);
    setShowForm(true);
  };

  const handleEdit = (t) => {
    clearBannerPreview();
    setFormData({ id: t.tournament_id, name: t.name || "", banner: null, venue: t.venue || "", mode: "edit", existingBanner: t.banner_image || null });
    setMessage(null);
    setShowForm(true);
  };

  const openBannerCrop = (file) => {
    if (!file) return;
    const src = URL.createObjectURL(file);
    setBannerCrop({ src, fileName: file.name || "banner.jpg" });
  };

  const closeBannerCrop = () => {
    if (bannerCrop?.src) URL.revokeObjectURL(bannerCrop.src);
    setBannerCrop(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = new FormData();
    payload.append(formData.mode === "create" ? "tentative_id" : "tournament_id", formData.id);
    payload.append("name", formData.name);
    payload.append("venue", formData.venue);
    if (formData.banner) payload.append("banner_image", formData.banner);

    setSaving(true);
    try {
      if (formData.mode === "create") {
        const result = await tournamentApi.createTournamentFromSchedule(payload);
        const tournamentId = result?.tournamentId;
        setShowForm(false);
        onRefresh();
        if (tournamentId && typeof onTournamentCreated === "function") onTournamentCreated(tournamentId);
        else setMessage({ type: "error", text: "The tournament was created, but we could not open it. Please refresh the page." });
      } else {
        await tournamentApi.updateTournament(formData.id, payload);
        setShowForm(false);
        onRefresh();
        setMessage({ type: "success", text: "Tournament updated." });
      }
    } catch (err) {
      console.error(err);
      setMessage({ type: "error", text: "Could not save the tournament. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) return <Spinner label="Loading your tournaments…" />;

  if (!tournaments || tournaments.length === 0) {
    return (
      <EmptyState icon={LuTrophy} title="No tournaments assigned yet">
        When the association reserves dates for your team, they appear here and you can set the tournament up.
      </EmptyState>
    );
  }

  return (
    <div className="space-y-4">
      {message && !showForm && (
        <Alert tone={message.type === "error" ? "error" : "success"} onClose={() => setMessage(null)}>
          {message.text}
        </Alert>
      )}

      <ul className="space-y-4">
        {tournaments.map((t) => {
          const pending = t.schedule_status === "pending";
          const locked = !!t.is_locked;
          const banner = fileUrl(t.banner_image);
          return (
            <li key={t.schedule_id}>
              <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_2px_10px_rgba(11,31,58,0.06)] transition hover:border-slate-300 md:grid md:grid-cols-[320px_1fr] lg:grid-cols-[360px_1fr]">
                {/* Poster / Banner */}
                {banner ? (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#040d1b] md:aspect-auto md:min-h-[190px]">
                    <button
                      type="button"
                      onClick={() => setLightbox({ src: banner, title: t.name || "Tournament banner" })}
                      aria-label={`View banner for ${t.name || "tournament"}`}
                      className="group relative block h-full w-full overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d4af57]"
                    >
                      <img src={banner} alt={t.name || "Tournament banner"} className="h-full w-full object-contain object-center transition-transform duration-300 group-hover:scale-[1.015]" />
                      <span className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#071529]/70 text-white ring-1 ring-white/20 backdrop-blur-sm transition-colors group-hover:bg-[#071529]/90">
                        <LuMaximize2 className="h-4 w-4" aria-hidden="true" />
                      </span>
                    </button>
                  </div>
                ) : (
                  <div className="flex h-28 items-center justify-center bg-gradient-to-br from-[#0d2546] via-[#0b1f3a] to-[#071529] md:h-full md:min-h-[190px]">
                    <LuTrophy className="h-10 w-10 text-[#d4af57]/45" aria-hidden="true" />
                  </div>
                )}

                {/* Details & Actions */}
                <div className="flex flex-col justify-between p-4 sm:p-5 md:border-l md:border-slate-100">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="min-w-0 truncate font-display text-2xl font-bold uppercase tracking-wide text-[#0b1f3a]">
                        {t.name || "Dates reserved for you"}
                      </h3>
                      <span className="shrink-0 pt-0.5">
                        {locked ? (
                          <Badge tone="slate" icon={LuLock}>Locked</Badge>
                        ) : (
                          <Badge tone={pending ? "amber" : "green"}>{pending ? "Needs set-up" : "Ready"}</Badge>
                        )}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs font-medium text-slate-600 sm:text-sm">
                      <p className="inline-flex items-center gap-1.5">
                        <LuCalendarDays className="h-4 w-4 shrink-0 text-[#b8922f]" aria-hidden="true" />
                        {formatDate(t.start_date)} – {formatDate(t.end_date)}
                      </p>
                      {t.venue && (
                        <p className="inline-flex min-w-0 items-center gap-1.5">
                          <LuMapPin className="h-4 w-4 shrink-0 text-[#b8922f]" aria-hidden="true" />
                          <span className="truncate">{t.venue}</span>
                        </p>
                      )}
                    </div>

                    {locked && (
                      <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-700">
                        <LuLock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Locked (more than 2 days past reserved dates)
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3.5">
                    {pending ? (
                      <button
                        type="button"
                        disabled={locked}
                        onClick={() => handleSetup(t)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0b1f3a] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#132f57] disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <LuSettings2 className="h-3.5 w-3.5 text-[#f0d17a]" aria-hidden="true" />
                        {locked ? "Window closed" : "Set up tournament"}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => onViewTeams(t.tournament_id)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0b1f3a] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#132f57]"
                        >
                          {locked ? "View" : "Manage"}
                        </button>
                        <button
                          type="button"
                          disabled={locked}
                          onClick={() => handleEdit(t)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          <LuPencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setPrizesFor(t)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <LuTrophy className="h-3.5 w-3.5 text-[#b8922f]" aria-hidden="true" />
                          Prizes
                        </button>
                        <button
                          type="button"
                          onClick={() => setStreamsFor(t)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
                        >
                          <LuTv className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                          Live links
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </article>
            </li>
          );
        })}
      </ul>

      {showForm && (
        <Dialog
          title={formData.mode === "create" ? "Set up your tournament" : "Tournament details"}
          subtitle={formData.mode === "create" ? "Teams can then apply to it." : undefined}
          onClose={() => setShowForm(false)}
          footer={
            <div className="flex justify-end gap-2.5">
              <button type="button" onClick={() => setShowForm(false)} className={`${btn.secondary} py-2 text-xs`}>
                Cancel
              </button>
              <button type="submit" form="tournament-form" disabled={saving} className={`${btn.dark} py-2 text-xs`}>
                {saving ? "Saving…" : formData.mode === "create" ? "Save and open" : "Save changes"}
              </button>
            </div>
          }
        >
          <form id="tournament-form" onSubmit={submit} className="space-y-4">
            {message && <Alert tone="error">{message.text}</Alert>}
            <div>
              <label className={label} htmlFor="t-name">
                Tournament name
              </label>
              <input id="t-name" type="text" value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className={field} placeholder="e.g. Diwali Cup 2026" />
            </div>
            <div>
              <label className={label} htmlFor="t-venue">
                Ground / venue
              </label>
              <input id="t-venue" type="text" value={formData.venue} onChange={(e) => setFormData({ ...formData, venue: e.target.value })} required className={field} />
            </div>
            <div>
              <label className={label} htmlFor="t-banner">
                {formData.mode === "create" ? "Banner image (optional · 16:9)" : "Banner image (optional · 16:9)"}
              </label>
              {(bannerPreview || formData.existingBanner) && (
                <div className="mb-2.5 aspect-[16/9] overflow-hidden rounded-xl border border-slate-200 bg-[#040d1b]">
                  <img
                    src={bannerPreview || fileUrl(formData.existingBanner)}
                    alt="Banner preview"
                    className="h-full w-full object-contain"
                  />
                </div>
              )}
              <label htmlFor="t-banner" className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 px-4 py-3 text-sm text-slate-600 hover:border-[#0b1f3a] hover:bg-slate-50">
                <LuImagePlus className="h-5 w-5 text-slate-400" aria-hidden="true" />
                {formData.banner ? `Cropped: ${formData.banner.name}` : formData.existingBanner ? "Replace & crop banner image" : "Choose & crop a banner image"}
              </label>
              <input
                id="t-banner"
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  openBannerCrop(f);
                }}
              />
            </div>
          </form>
        </Dialog>
      )}

      {lightbox && (
        <ImageLightbox
          src={lightbox.src}
          title={lightbox.title}
          alt={lightbox.title}
          onClose={() => setLightbox(null)}
        />
      )}

      {streamsFor && (
        <StreamLinksDialog
          tournament={streamsFor}
          locked={!!streamsFor.is_locked}
          onClose={() => setStreamsFor(null)}
          onSaved={() => setMessage({ type: "success", text: "YouTube live links updated." })}
        />
      )}

      {prizesFor && (
        <PrizesDialog
          tournament={prizesFor}
          onClose={() => setPrizesFor(null)}
          onSaved={() => setMessage({ type: "success", text: "Prizes and sponsors updated." })}
        />
      )}

      {bannerCrop && (
        <ImageCropper
          src={bannerCrop.src}
          fileName={bannerCrop.fileName}
          title="Crop tournament banner"
          hint="Frame your poster in 16:9 · Drag to adjust · Zoom to fit"
          shape="rect"
          aspect={16 / 9}
          outputWidth={1280}
          onCancel={closeBannerCrop}
          onDone={(croppedFile) => {
            clearBannerPreview();
            setBannerPreview(URL.createObjectURL(croppedFile));
            setFormData((prev) => ({ ...prev, banner: croppedFile }));
            closeBannerCrop();
          }}
        />
      )}
    </div>
  );
}
