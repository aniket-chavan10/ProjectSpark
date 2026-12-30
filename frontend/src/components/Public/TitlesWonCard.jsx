import { Link } from "react-router-dom";
import { LuTrophy } from "react-icons/lu";

const HONOUR_META = {
  1: {
    short: "1st",
    ribbon: "1ST PLACE",
    c1: "#fff8d6",
    c2: "#f0c243",
    c3: "#9e6b0f",
    shadow: "drop-shadow(0 8px 14px rgba(180, 130, 18, 0.28))",
    ribbonBg: "linear-gradient(90deg, #9a690a 0%, #e5b83e 50%, #9a690a 100%)",
    ribbonText: "text-[#1a1102]",
    titleText: "text-[#0b1f3a]",
    yearText: "text-[#9a690a]",
    isCup: true,
    numeral: "1",
  },
  2: {
    short: "2nd",
    ribbon: "2ND PLACE",
    c1: "#f1f5f9",
    c2: "#94a3b8",
    c3: "#475569",
    shadow: "drop-shadow(0 8px 14px rgba(71, 85, 105, 0.22))",
    ribbonBg: "linear-gradient(90deg, #475569 0%, #cbd5e1 50%, #475569 100%)",
    ribbonText: "text-slate-950",
    titleText: "text-[#0b1f3a]",
    yearText: "text-slate-500",
    isCup: false,
    numeral: "2",
  },
  3: {
    short: "3rd",
    ribbon: "3RD PLACE",
    c1: "#fed7aa",
    c2: "#c87332",
    c3: "#7c3410",
    shadow: "drop-shadow(0 8px 14px rgba(180, 83, 9, 0.24))",
    ribbonBg: "linear-gradient(90deg, #7c3410 0%, #de8e4f 50%, #7c3410 100%)",
    ribbonText: "text-white",
    titleText: "text-[#0b1f3a]",
    yearText: "text-amber-800",
    isCup: false,
    numeral: "3",
  },
  4: {
    short: "4th",
    ribbon: "4TH PLACE",
    c1: "#dbeafe",
    c2: "#3b82f6",
    c3: "#1e40af",
    shadow: "drop-shadow(0 8px 14px rgba(37, 99, 235, 0.22))",
    ribbonBg: "linear-gradient(90deg, #1e3a8a 0%, #3b82f6 50%, #1e3a8a 100%)",
    ribbonText: "text-white",
    titleText: "text-[#0b1f3a]",
    yearText: "text-blue-700",
    isCup: false,
    numeral: "4",
  },
};

const PILL_CLS = {
  1: "bg-amber-50 text-amber-800 ring-amber-300/70",
  2: "bg-slate-100 text-slate-700 ring-slate-300/80",
  3: "bg-orange-50 text-orange-800 ring-orange-200",
  4: "bg-blue-50 text-blue-800 ring-blue-200",
};

/** Box-free sculpted laurel-wreath emblem (cup for 1st, crest shield for 2nd–4th). */
function HonourEmblemSvg({ meta, className = "h-24 w-24 sm:h-28 sm:w-28" }) {
  const id = `honour-emblem-${meta.short}`;
  const leafAngles = [-68, -46, -24, -2, 20, 42];
  return (
    <svg viewBox="0 0 120 120" className={className} fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="20" y1="10" x2="100" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={meta.c1} />
          <stop offset="48%" stopColor={meta.c2} />
          <stop offset="100%" stopColor={meta.c3} />
        </linearGradient>
        <linearGradient id={`${id}-inner`} x1="35" y1="20" x2="85" y2="90" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1e293b" />
          <stop offset="100%" stopColor="#050b16" />
        </linearGradient>
      </defs>

      {/* Left laurel wreath branch */}
      <g opacity="0.95">
        <path
          d="M53 102 C25 94, 13 68, 22 40 C26 28, 33 20, 39 16"
          stroke={`url(#${id})`}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {leafAngles.map((deg, idx) => {
          const t = (idx + 0.5) / leafAngles.length;
          const x = 44 - Math.sin(t * Math.PI * 0.92) * 23;
          const y = 94 - t * 66;
          return (
            <ellipse
              key={`l-${idx}`}
              cx={x}
              cy={y}
              rx="8.5"
              ry="3.6"
              fill={`url(#${id})`}
              transform={`rotate(${deg - 16} ${x} ${y})`}
            />
          );
        })}
      </g>

      {/* Right laurel wreath branch */}
      <g opacity="0.95" transform="translate(120 0) scale(-1 1)">
        <path
          d="M53 102 C25 94, 13 68, 22 40 C26 28, 33 20, 39 16"
          stroke={`url(#${id})`}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {leafAngles.map((deg, idx) => {
          const t = (idx + 0.5) / leafAngles.length;
          const x = 44 - Math.sin(t * Math.PI * 0.92) * 23;
          const y = 94 - t * 66;
          return (
            <ellipse
              key={`r-${idx}`}
              cx={x}
              cy={y}
              rx="8.5"
              ry="3.6"
              fill={`url(#${id})`}
              transform={`rotate(${deg - 16} ${x} ${y})`}
            />
          );
        })}
      </g>

      {meta.isCup && (
        <path
          d="m60 7 3.2 6.8 7.5 1-5.4 5.2 1.3 7.5-6.6-3.6-6.6 3.6 1.3-7.5-5.4-5.2 7.5-1L60 7Z"
          fill={`url(#${id})`}
        />
      )}

      {meta.isCup ? (
        <g transform="translate(0 6)">
          <path d="M40 33h-8c0 12 4.5 18 11 20" stroke={`url(#${id})`} strokeWidth="3.6" strokeLinecap="round" />
          <path d="M80 33h8c0 12-4.5 18-11 20" stroke={`url(#${id})`} strokeWidth="3.6" strokeLinecap="round" />
          <path d="M40 27h40v18c0 12.5-9 22-20 22s-20-9.5-20-22V27Z" fill={`url(#${id})`} />
          <path d="M48 31h5v17c0 5 1 9 3.5 12-5.5-2-8.5-7.5-8.5-14.5V31Z" fill="white" fillOpacity="0.35" />
          <rect x="38" y="25" width="44" height="4" rx="2" fill={meta.c1} />
          <rect x="55" y="66" width="10" height="10" fill={`url(#${id})`} />
          <path d="M47 76h26l3.5 7.5h-33L47 76Z" fill={`url(#${id})`} />
          <rect x="41" y="83.5" width="38" height="4.5" rx="2" fill={meta.c3} />
          <text
            x="60"
            y="53"
            textAnchor="middle"
            fill="#1a1102"
            fillOpacity="0.72"
            fontSize="20"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            1
          </text>
        </g>
      ) : (
        <g transform="translate(0 4)">
          <path
            d="M60 20 84 28v25c0 18-10.5 31-24 38-13.5-7-24-20-24-38V28l24-8Z"
            fill={`url(#${id})`}
          />
          <path
            d="M60 26 78.5 32.2v20.5c0 14.5-8.2 24.5-18.5 30.2-10.3-5.7-18.5-15.7-18.5-30.2V32.2L60 26Z"
            fill={`url(#${id}-inner)`}
            stroke={meta.c1}
            strokeOpacity="0.65"
            strokeWidth="1.2"
          />
          <path d="M43 35h34L60 54 43 35Z" fill="white" fillOpacity="0.06" />
          <text
            x="60"
            y="64"
            textAnchor="middle"
            fill={meta.c1}
            fontSize="29"
            fontWeight="900"
            fontFamily="system-ui, -apple-system, sans-serif"
          >
            {meta.numeral}
          </text>
        </g>
      )}
    </svg>
  );
}

/** Shared Titles Won shelf (floating laurel-wreath emblems, simple English, 1st–4th counts). */
export default function TitlesWonCard({ honours = [], className = "" }) {
  const sorted = [...honours].sort(
    (a, b) => Number(a.position) - Number(b.position) || Number(b.year || 0) - Number(a.year || 0)
  );
  const prizeCount = sorted.length;
  const counts = [1, 2, 3, 4]
    .map((pos) => ({ pos, short: HONOUR_META[pos].short, n: sorted.filter((h) => Number(h.position) === pos).length }))
    .filter((c) => c.n > 0);

  return (
    <section
      aria-label="Titles won"
      className={`overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(11,31,58,0.04)] ${className}`}
    >
      {/* Crisp Editorial Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/60 px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="h-5 w-[3px] shrink-0 rounded-full bg-[#d4af57]" aria-hidden="true" />
          <div>
            <h2 className="font-display text-xl font-extrabold uppercase leading-none tracking-[0.06em] text-[#0b1f3a] sm:text-2xl">
              Titles Won
            </h2>
            {prizeCount > 0 && (
              <p className="mt-1 text-[11px] font-medium text-slate-500">
                {prizeCount} {prizeCount === 1 ? "finish" : "finishes"} in top 4
              </p>
            )}
          </div>
        </div>

        {counts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold tabular-nums">
            {counts.map((c) => (
              <span
                key={c.pos}
                className={`rounded-full px-2.5 py-0.5 ring-1 ring-inset ${PILL_CLS[c.pos]}`}
              >
                {c.n}× {c.short}
              </span>
            ))}
          </div>
        )}
      </div>

      {sorted.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <LuTrophy className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mt-3 text-xs font-medium text-slate-500 sm:text-sm">
            No titles yet. 1st, 2nd, 3rd and 4th place finishes will appear here.
          </p>
        </div>
      ) : (
        <div className="px-4 py-5 sm:px-6 sm:py-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {sorted.map((h) => {
              const meta = HONOUR_META[Number(h.position)] || HONOUR_META[4];
              return (
                <Link
                  key={`${h.tournamentId}-${h.position}`}
                  to={`/tournaments/${h.tournamentId}`}
                  className="group relative flex flex-col items-center rounded-xl border border-slate-100 bg-gradient-to-b from-slate-50/70 to-white px-3 pb-4 pt-5 text-center transition hover:-translate-y-0.5 hover:border-slate-200 hover:bg-white hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0b1f3a]/30"
                >
                  <div
                    style={{ filter: meta.shadow }}
                    className="transition-transform duration-300 group-hover:scale-105"
                  >
                    <HonourEmblemSvg meta={meta} className="h-[84px] w-[84px] sm:h-[98px] sm:w-[98px]" />
                  </div>

                  <span
                    style={{ background: meta.ribbonBg }}
                    className={`relative z-10 -mt-2.5 inline-block rounded-sm px-2.5 py-[2px] text-[9.5px] font-black uppercase tracking-[0.14em] shadow-sm ${meta.ribbonText}`}
                  >
                    {meta.ribbon}
                  </span>

                  <p className={`mt-2.5 line-clamp-2 max-w-[160px] text-xs font-bold leading-snug sm:text-[13px] ${meta.titleText}`}>
                    {h.tournament}
                  </p>
                  {h.year > 0 && (
                    <p className={`mt-0.5 text-[10.5px] font-bold tabular-nums ${meta.yearText}`}>
                      {h.year}
                    </p>
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
