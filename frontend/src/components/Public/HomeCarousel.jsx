import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuArrowRight, LuChevronLeft, LuChevronRight } from "react-icons/lu";
import { fileUrl } from "../../api/sparkApi";

const FALLBACK_SLIDE = {
  id: "default",
  image: null,
  title: "Spark Cricket Association",
  description: "Live scores, tournament schedules, official rankings and association updates.",
};

/** Full-width edge-to-edge hero carousel with bright photo framing and text overlaid cleanly at the bottom. */
export default function HomeCarousel({ slides = [], autoMs = 6000 }) {
  const navigate = useNavigate();
  const list = slides && slides.length > 0 ? slides : [FALLBACK_SLIDE];
  const count = list.length;
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef(null);
  const didSwipe = useRef(false);

  useEffect(() => {
    if (idx >= count) setIdx(0);
  }, [count, idx]);

  const next = useCallback(() => setIdx((i) => (i + 1) % count), [count]);
  const prev = useCallback(() => setIdx((i) => (i - 1 + count) % count), [count]);

  useEffect(() => {
    if (count <= 1 || paused) return undefined;
    const t = setInterval(next, autoMs);
    return () => clearInterval(t);
  }, [count, paused, next, autoMs, idx]);

  const onTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
    didSwipe.current = false;
  };
  const onTouchEnd = (e) => {
    if (touchStartX.current === null) return;
    const dx = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) > 45) {
      didSwipe.current = true;
      if (dx < 0) next();
      else prev();
    }
  };

  const onKeyDown = (e) => {
    if (count <= 1) return;
    if (e.key === "ArrowRight") next();
    else if (e.key === "ArrowLeft") prev();
  };

  const slide = list[idx] || list[0];
  const isRealSlide = slide && slide.id !== undefined && slide.id !== null && slide.id !== "default";
  const openSlide = () => {
    if (didSwipe.current) {
      didSwipe.current = false;
      return;
    }
    if (isRealSlide) navigate(`/news/${slide.id}`);
  };

  return (
    <section
      aria-label="Featured highlights"
      aria-roledescription="carousel"
      tabIndex={0}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      className="group/carousel relative w-full overflow-hidden bg-[#071529] focus:outline-none"
    >
      {/* Responsive full-bleed stage: balanced ratio across phone & desktop with minimal cropping */}
      <div
        onClick={openSlide}
        role={isRealSlide ? "link" : undefined}
        aria-label={isRealSlide ? `Read news: ${slide.title || "Story"}` : undefined}
        className={`relative aspect-[16/10] w-full sm:aspect-[16/9] md:aspect-[2/1] lg:aspect-[21/9] lg:max-h-[580px] ${
          isRealSlide ? "cursor-pointer" : ""
        }`}
      >
        {/* Layered cross-fading slides (no flash on transition) */}
        {list.map((s, i) => {
          const active = i === idx;
          const imgUrl = fileUrl(s.image);
          return (
            <div
              key={s.id ?? i}
              aria-hidden={!active}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                active ? "z-10 opacity-100" : "z-0 pointer-events-none opacity-0"
              }`}
            >
              {imgUrl ? (
                <img
                  src={imgUrl}
                  alt={s.title || "Highlight"}
                  loading={i === 0 ? "eager" : "lazy"}
                  className="h-full w-full object-cover object-[50%_25%] transition-transform duration-700 ease-out group-hover/carousel:scale-[1.015]"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#061326] via-[#0b1f3a] to-[#153560] px-6 text-center">
                  <span className="font-display text-3xl font-extrabold uppercase tracking-[0.12em] text-white sm:text-5xl">
                    Spark <span className="text-[#d4af57]">Cricket</span>
                  </span>
                </div>
              )}
            </div>
          );
        })}

        {/* Soft bottom-only gradient so the upper photo stays bright and vivid */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[62%] bg-gradient-to-t from-[#050d1a]/80 via-[#050d1a]/35 to-transparent sm:h-[52%]"
        />

        {/* Subtle side-safe bottom content row: tight per-line broadcast highlights (keeps faces visible) */}
        <div className="absolute inset-x-0 bottom-0 z-30">
          <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-2 px-3 pb-2.5 pt-4 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:px-6 sm:pb-6 lg:px-10 lg:pb-8">
            {/* Title & Description with per-line box-decoration-clone strips (no big card blocking the photo) */}
            <div key={slide.id ?? idx} className="min-w-0 max-w-2xl animate-fade-in space-y-1.5 sm:space-y-2">
              {slide.title && (
                <h1 className="line-clamp-2 text-[14px] font-extrabold leading-[1.45] tracking-tight text-white sm:text-xl sm:leading-[1.4] lg:text-[30px] lg:leading-[1.35]">
                  <span className="border-l-[3px] border-[#d4af57] bg-[#061326]/85 px-2 py-0.5 shadow-sm backdrop-blur-[2px] [box-decoration-break:clone] [-webkit-box-decoration-break:clone] sm:px-3 sm:py-1">
                    {slide.title}
                  </span>
                </h1>
              )}
              {slide.description && (
                <p className="hidden line-clamp-2 text-[13px] font-medium leading-[1.6] text-slate-100 sm:block lg:text-[15px]">
                  <span className="bg-[#061326]/75 px-2.5 py-0.5 backdrop-blur-[2px] [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
                    {slide.description}
                  </span>
                </p>
              )}
              {isRealSlide && (
                <div>
                  <span className="inline-flex items-center gap-1 rounded bg-[#d4af57] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#061326] shadow-sm transition group-hover/carousel:bg-[#e5c26c] sm:px-2.5 sm:py-1 sm:text-[11px]">
                    Read news
                    <LuArrowRight className="h-3 w-3 transition-transform group-hover/carousel:translate-x-0.5" aria-hidden="true" />
                  </span>
                </div>
              )}
            </div>

            {/* Modern minimal progress indicators & subtle hairline arrows */}
            {count > 1 && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex shrink-0 items-center justify-between gap-4 sm:justify-end"
              >
                {/* Progress bar track indicators */}
                <div className="flex items-center gap-1.5" role="tablist" aria-label="Slide selector">
                  {list.map((s, i) => {
                    const isActive = i === idx;
                    return (
                      <button
                        key={s.id ?? i}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        aria-label={`Slide ${i + 1}`}
                        onClick={() => setIdx(i)}
                        className={`relative h-[3px] overflow-hidden rounded-full transition-all duration-300 ${
                          isActive
                            ? "w-9 bg-white/35 sm:w-12"
                            : "w-3.5 bg-white/35 hover:bg-white/60 sm:w-4"
                        }`}
                      >
                        {isActive && (
                          <span
                            key={`${idx}-${paused ? "p" : "r"}`}
                            className="animate-carousel-progress absolute inset-0 rounded-full bg-[#d4af57]"
                            style={{
                              animationDuration: `${autoMs}ms`,
                              animationPlayState: paused ? "paused" : "running",
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Compact counter + transparent hairline chevrons */}
                <div className="flex items-center gap-1.5">
                  <span className="mr-1 hidden text-[11px] font-semibold tabular-nums tracking-wider text-white/75 sm:inline">
                    {String(idx + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
                  </span>
                  <button
                    type="button"
                    onClick={prev}
                    aria-label="Previous slide"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/20 text-white backdrop-blur-sm transition hover:border-white/60 hover:bg-white/20 sm:h-8 sm:w-8"
                  >
                    <LuChevronLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={next}
                    aria-label="Next slide"
                    className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-black/20 text-white backdrop-blur-sm transition hover:border-white/60 hover:bg-white/20 sm:h-8 sm:w-8"
                  >
                    <LuChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
