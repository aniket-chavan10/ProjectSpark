// Public display of tournament cash prizes, trophies, special awards, and prize sponsors.
// Zero-waste editorial layout: one sleek horizontal divider strip for 1st–4th (large sponsor portraits),
// and a tight compact row underneath for special award prizes.
import { LuTrophy } from "react-icons/lu";
import { fileUrl } from "../../api/sparkApi";

const formatINR = (num) => {
  const n = Number(num);
  if (!Number.isFinite(n) || n <= 0) return "";
  return `₹${n.toLocaleString("en-IN")}`;
};

const formatContribution = (raw) => {
  const s = String(raw || "").trim();
  if (!s) return "";
  // If organizer typed bare digits like "50000", display "₹50,000"
  if (/^\d+$/.test(s)) return `₹${Number(s).toLocaleString("en-IN")}`;
  return s;
};

const ROLE_LABEL = {
  cash: "Cash",
  trophy: "Trophy",
  gift: "Prize",
  both: "Cash & Trophy",
};

const POS_STYLE = {
  pos_1: {
    rank: "1st",
    cell: "bg-gradient-to-br from-amber-50/80 via-white to-white",
    badge: "bg-gradient-to-r from-[#f0d17a] to-[#b8922f] text-[#071529]",
    ring: "ring-2 ring-[#d4af57]",
    accentBar: "bg-[#d4af57]",
  },
  pos_2: {
    rank: "2nd",
    cell: "bg-white",
    badge: "bg-[#0b1f3a] text-white",
    ring: "ring-1 ring-[#0b1f3a]/25",
    accentBar: "bg-[#0b1f3a]",
  },
  pos_3: {
    rank: "3rd",
    cell: "bg-white",
    badge: "bg-slate-700 text-white",
    ring: "ring-1 ring-slate-300",
    accentBar: "bg-slate-600",
  },
  pos_4: {
    rank: "4th",
    cell: "bg-white",
    badge: "bg-slate-500 text-white",
    ring: "ring-1 ring-slate-200",
    accentBar: "bg-slate-400",
  },
};

const SHORT_TITLE = {
  player_of_match: "Player of the Match",
};

export function SponsorAvatar({ sponsor, size = 32, rounded = "rounded-full", ringClass = "ring-1 ring-slate-200" }) {
  const url = fileUrl(sponsor && sponsor.photo);
  const style = { width: size, height: size, minWidth: size };
  if (url) {
    return (
      <img
        src={url}
        alt={sponsor.name || ""}
        style={style}
        className={`${rounded} bg-white object-cover object-top shadow-sm ${ringClass}`}
      />
    );
  }
  const initials = String((sponsor && sponsor.name) || "S")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span
      style={{ ...style, fontSize: Math.max(10, Math.round(size / 2.8)) }}
      className={`${rounded} inline-flex items-center justify-center bg-[#0b1f3a] font-bold text-[#f0d17a] shadow-sm ${ringClass}`}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

export function totalCashPool(prizes = []) {
  return (prizes || []).reduce((sum, p) => sum + (Number(p.cashAmount) > 0 ? Number(p.cashAmount) : 0), 0);
}

/** Deduplicated sponsor list across prizes, prioritizing top 1st–4th sponsors first. */
export function uniquePrizeSponsors(prizes = []) {
  const ordered = [
    ...(prizes || []).filter((p) => p.group === "position"),
    ...(prizes || []).filter((p) => p.group !== "position"),
  ];
  const seen = new Set();
  const out = [];
  for (const p of ordered) {
    for (const s of p.sponsors || []) {
      const k = `${String(s.name || "").trim().toLowerCase()}|${s.photo || ""}`;
      if (!s.name || seen.has(k)) continue;
      seen.add(k);
      out.push(s);
    }
  }
  return out;
}

/** Compact prize pool & main sponsor highlights on the LEFT side of the desktop hero. */
export function HeroPrizeSummary({ prizes = [] }) {
  if (!prizes || prizes.length === 0) return null;
  const pool = totalCashPool(prizes);
  const sponsors = uniquePrizeSponsors(prizes);
  const topPositions = prizes.filter((p) => p.group === "position").slice(0, 4);

  return (
    <div className="mt-4 space-y-3 border-t border-white/15 pt-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        {pool > 0 && (
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#f0d17a] to-[#b8922f] text-[#071529]">
              <LuTrophy className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-[#f0d17a]">
                Total Cash Pool
              </p>
              <p className="font-display text-2xl font-bold leading-none text-white tabular-nums sm:text-[28px]">
                {formatINR(pool)}
              </p>
            </div>
          </div>
        )}

        {topPositions.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {topPositions.map((p) => (
              <span
                key={p.key}
                className="inline-flex items-center gap-1 rounded-lg bg-white/[0.08] px-2 py-1 text-[11px] font-semibold text-white ring-1 ring-inset ring-white/10"
              >
                <span className="text-[#f0d17a]">{POS_STYLE[p.key]?.rank || p.title}</span>
                <span className="tabular-nums">{p.cashAmount ? formatINR(p.cashAmount) : p.prizeText || "Trophy"}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {sponsors.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
            Prize Sponsors
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {sponsors.slice(0, 4).map((s, idx) => (
              <span
                key={`${s.name}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 py-0.5 pl-0.5 pr-2.5 text-[11px] font-semibold text-white ring-1 ring-inset ring-white/15"
              >
                <SponsorAvatar sponsor={s} size={26} ringClass="ring-1 ring-[#d4af57]/70" />
                <span className="max-w-[125px] truncate">{s.name}</span>
              </span>
            ))}
            {sponsors.length > 4 && (
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10.5px] font-bold text-[#f0d17a]">
                +{sponsors.length - 4} more
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** Unified, compact broadcast bar for Player of the Match + Prize Sponsor on /matches/:id. */
export function PotmPrizeStrip({ player = null, prize = null, renderPlayerLink = null }) {
  if (!player && !prize) return null;

  const prizeLabel = prize
    ? [prize.cashAmount ? formatINR(prize.cashAmount) : "", prize.prizeText || "", prize.hasTrophy ? "Trophy" : ""]
        .filter(Boolean)
        .join(" · ")
    : "";
  const sponsors = (prize && Array.isArray(prize.sponsors) && prize.sponsors) || [];

  const winnerContent = player ? (
    <div className="flex min-w-0 items-center gap-3">
      <div className="shrink-0 rounded-full ring-2 ring-[#d4af57]/80">
        <SponsorAvatar sponsor={{ name: player.name, photo: player.photo }} size={42} ringClass="" />
      </div>
      <div className="min-w-0 leading-tight">
        <p className="text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-[#f0d17a]">
          Player of the Match
        </p>
        <p className="mt-0.5 truncate text-sm font-bold text-white sm:text-[15px]">
          {player.name}
        </p>
      </div>
    </div>
  ) : null;

  return (
    <div className="mt-4 inline-flex w-full max-w-full flex-col gap-3 rounded-xl border border-[#d4af57]/30 bg-white/[0.06] px-4 py-3 backdrop-blur-sm sm:w-auto sm:flex-row sm:items-center sm:gap-5">
      {winnerContent && (renderPlayerLink ? renderPlayerLink(winnerContent) : winnerContent)}

      {prize && (
        <div
          className={`flex min-w-0 items-center justify-between gap-3 sm:justify-start ${
            player ? "border-t border-white/10 pt-2.5 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0" : ""
          }`}
        >
          <div className="min-w-0 leading-tight">
            <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-slate-300">
              {player ? "Prize" : "Player of the Match Prize"}
              {prizeLabel ? <span className="text-[#f0d17a]"> · {prizeLabel}</span> : null}
            </p>
            {sponsors.length > 0 && (
              <p className="mt-0.5 truncate text-xs text-slate-300">
                Sponsored by{" "}
                <strong className="font-semibold text-white">
                  {sponsors.map((s) => s.name).join(", ")}
                </strong>
              </p>
            )}
          </div>
          {sponsors.length > 0 && (
            <div className="flex shrink-0 items-center -space-x-2">
              {sponsors.slice(0, 3).map((s, idx) => (
                <div key={s.id || idx} className="rounded-full ring-2 ring-[#0b1f3a]">
                  <SponsorAvatar sponsor={s} size={34} ringClass="" />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Zero-waste horizontal 1st–4th cell: big rounded-xl sponsor portrait on LEFT, crisp text on RIGHT. */
function PositionCell({ prize }) {
  const st = POS_STYLE[prize.key] || POS_STYLE.pos_4;
  const sponsors = prize.sponsors || [];
  const isSingle = sponsors.length === 1;
  const isEmpty = sponsors.length === 0;

  return (
    <div className={`relative flex flex-col justify-center px-3.5 py-3 ${st.cell}`}>
      {/* Slim top color accent */}
      <span className={`absolute inset-x-0 top-0 h-[2.5px] ${st.accentBar}`} aria-hidden="true" />

      {isSingle ? (
        // Tight single-sponsor horizontal block — zero wasted space, BIG crisp portrait
        <div className="flex items-center gap-3">
          <SponsorAvatar sponsor={sponsors[0]} size={72} rounded="rounded-xl" ringClass={st.ring} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`rounded px-1.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider leading-none ${st.badge}`}>
                {st.rank}
              </span>
              {prize.hasTrophy && (
                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-800">
                  <LuTrophy className="h-3 w-3 shrink-0 text-amber-600" aria-hidden="true" />
                  Trophy
                </span>
              )}
            </div>
            <p className="mt-1 font-display text-2xl font-extrabold leading-none text-[#0b1f3a] tabular-nums">
              {prize.cashAmount ? formatINR(prize.cashAmount) : prize.prizeText || "Cash + Trophy"}
            </p>
            <p className="mt-1 truncate text-[13px] font-bold leading-tight text-[#0b1f3a]">
              {sponsors[0].name}
            </p>
            <p className="truncate text-[10.5px] font-medium text-slate-500">
              {[
                formatContribution(sponsors[0].contribution),
                sponsors[0].role && ROLE_LABEL[sponsors[0].role],
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {prize.cashAmount && prize.prizeText && (
              <p className="mt-0.5 truncate text-[10px] italic text-slate-400">{prize.prizeText}</p>
            )}
          </div>
        </div>
      ) : (
        // Header + compact co-sponsor rows (for 2+ sponsors) or amount-only (0 sponsors)
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className={`rounded px-1.5 py-0.5 font-display text-[11px] font-extrabold uppercase tracking-wider leading-none ${st.badge}`}>
                {st.rank}
              </span>
              <span className="font-display text-xl font-extrabold leading-none text-[#0b1f3a] tabular-nums">
                {prize.cashAmount ? formatINR(prize.cashAmount) : prize.prizeText || "Cash + Trophy"}
              </span>
            </div>
            {prize.hasTrophy && (
              <span className="inline-flex shrink-0 items-center gap-0.5 text-[10px] font-bold text-amber-800">
                <LuTrophy className="h-3 w-3 shrink-0 text-amber-600" aria-hidden="true" />
                Trophy
              </span>
            )}
          </div>
          {prize.cashAmount && prize.prizeText && (
            <p className="-mt-1 truncate text-[10px] italic text-slate-400">{prize.prizeText}</p>
          )}
          {!isEmpty && (
            <div className="grid grid-cols-1 gap-1.5 border-t border-slate-100 pt-2">
              {sponsors.map((s, idx) => (
                <div key={s.id || idx} className="flex min-w-0 items-center gap-2">
                  <SponsorAvatar sponsor={s} size={42} rounded="rounded-lg" ringClass={st.ring} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="truncate text-xs font-bold text-[#0b1f3a]">{s.name}</p>
                    <p className="truncate text-[10px] font-medium text-slate-500">
                      {[formatContribution(s.contribution), s.role && ROLE_LABEL[s.role]].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** Always-visible compact Prizes & Sponsors strip — no wasted space, big main portraits. */
export default function TournamentPrizes({ prizes = [] }) {
  if (!prizes || prizes.length === 0) return null;

  const positions = prizes.filter((p) => p.group === "position");
  const specials = prizes.filter((p) => p.group !== "position");

  return (
    <section className="mt-4 space-y-2.5" aria-label="Prizes and Sponsors">
      {/* Compact Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="h-4 w-1 rounded-full bg-[#d4af57]" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold uppercase tracking-wide text-[#0b1f3a] sm:text-xl">
            Prizes & Sponsors
          </h2>
        </div>
        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
          {prizes.length} {prizes.length === 1 ? "prize" : "prizes"}
        </span>
      </div>

      {/* Tier 1: Single sleek horizontal bar split cleanly into 1st–4th (no bulky floating cards) */}
      {positions.length > 0 && (
        <div className="grid grid-cols-1 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_4px_rgba(11,31,58,0.05)] sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
          {positions.map((p) => (
            <PositionCell key={p.key} prize={p} />
          ))}
        </div>
      )}

      {/* Tier 2: Special Awards — minimal, icon-free editorial rows */}
      {specials.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(11,31,58,0.03)]">
          <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:flex lg:flex-wrap lg:divide-y-0">
            {specials.map((p) => {
              const prizeLine = [p.prizeText || "", p.cashAmount > 0 ? formatINR(p.cashAmount) : ""]
                .filter(Boolean)
                .join(" · ");
              const displayTitle = SHORT_TITLE[p.key] || p.title;
              const sponsors = p.sponsors || [];
              return (
                <div
                  key={p.key}
                  className="flex min-w-0 flex-1 items-center justify-between gap-3 px-4 py-2.5 sm:min-w-[220px] lg:border-r lg:border-slate-100 lg:last:border-r-0"
                >
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="text-[10px] font-bold uppercase tracking-[0.06em] text-slate-400">
                      {displayTitle}
                    </p>
                    <p className="mt-0.5 text-[13px] font-bold text-[#0b1f3a]">
                      {prizeLine || (p.hasTrophy ? "Trophy" : "Award")}
                      {prizeLine && p.hasTrophy ? " + Trophy" : ""}
                    </p>
                  </div>
                  {sponsors.length > 0 && (
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="max-w-[110px] truncate text-right text-[11.5px] font-semibold text-slate-700">
                        {sponsors.map((s) => s.name).join(", ")}
                      </span>
                      <div className="flex -space-x-1.5">
                        {sponsors.slice(0, 2).map((s, idx) => (
                          <SponsorAvatar
                            key={s.id || idx}
                            sponsor={s}
                            size={30}
                            rounded="rounded-full"
                            ringClass="ring-2 ring-white"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
