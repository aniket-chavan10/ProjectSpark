import { publicApi, fileUrl } from "../../api/sparkApi";
import { useLoad } from "./ui";

// Image-only sponsors branding strip shown above the footer on every public page.
// Handles logos/banners of ANY aspect ratio cleanly inside balanced uniform frames (zero text shown).
function SponsorTile({ s }) {
  const url = fileUrl(s.logo);
  if (!url) return null;

  const isTitle = s.tier === "title";
  const boxCls = isTitle
    ? "flex h-20 w-44 items-center justify-center transition duration-200 hover:scale-[1.03] sm:h-24 sm:w-56"
    : "flex h-16 w-32 items-center justify-center transition duration-200 hover:scale-[1.03] sm:h-20 sm:w-44";

  const img = (
    <img
      src={url}
      alt="Sponsor"
      loading="lazy"
      className="max-h-full max-w-full object-contain object-center"
    />
  );

  return s.link ? (
    <a
      href={s.link}
      target="_blank"
      rel="noopener noreferrer sponsored"
      className={boxCls}
      aria-label={s.name || "Sponsor"}
    >
      {img}
    </a>
  ) : (
    <div className={boxCls}>{img}</div>
  );
}

export default function SponsorStrip({ placement = "footer", className = "" }) {
  const { data } = useLoad(() => publicApi.sponsors(placement), [placement]);
  const withLogos = (data || []).filter((s) => Boolean(s.logo));
  if (withLogos.length === 0) return null;

  return (
    <section
      aria-label="Sponsors"
      className={`border-t border-slate-200 bg-white py-7 sm:py-8 ${className}`}
    >
      <div className="mx-auto max-w-[1600px] px-4 sm:px-6 lg:px-10">
        <p className="mb-5 text-center text-[10.5px] font-bold uppercase tracking-[0.22em] text-slate-400">
          Our Sponsors
        </p>
        <div className="flex flex-wrap items-center justify-center gap-8 sm:gap-12">
          {withLogos.map((s) => (
            <SponsorTile key={s.id} s={s} />
          ))}
        </div>
      </div>
    </section>
  );
}
