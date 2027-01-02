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

        {/* Subtle side-safe bottom content row: Marathi/English title & description + sleek controls */}
        <div className="absolute inset-x-0 bottom-0 z-30">
          <div className="mx-auto flex w-full max-w-[1600px] flex-col gap-3 px-4 pb-3.5 pt-8 sm:flex-row sm:items-end sm:justify-between sm:gap-6 sm:px-6 sm:pb-6 lg:px-10 lg:pb-8">
            {/* Title & Description directly over the image */}
            <div key={slide.id ?? idx} className="min-w-0 max-w-3xl animate-fade-in">
              <span
                aria-hidden="true"
                className="mb-1.5 block h-[2.5px] w-7 rounded-full bg-[#d4af57] sm:mb-2.5 sm:h-[3px] sm:w-9"
              />
              {slide.title && (
                <h1 className="line-clamp-2 text-[17px] font-extrabold leading-snug tracking-tight text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.45)] sm:text-2xl sm:leading-tight lg:text-[38px] lg:leading-[1.18]">
                  {slide.title}
                </h1>
              )}
              {slide.description && (
                <p className="mt-1 line-clamp-2 max-w-2xl text-[12px] font-medium leading-relaxed text-white/90 [text-shadow:0_1px_6px_rgba(0,0,0,0.5)] sm:mt-2 sm:text-sm lg:line-clamp-3 lg:text-[15.5px]">
                  {slide.description}
                </p>
              )}
              {isRealSlide && (
                <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#d4af57] [text-shadow:0_1px_4px_rgba(0,0,0,0.5)] sm:mt-2.5 sm:text-xs">
                  Read news
                  <LuArrowRight className="h-3.5 w-3.5 transition-transform group-hover/carousel:translate-x-1" aria-hidden="true" />
                </span>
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
