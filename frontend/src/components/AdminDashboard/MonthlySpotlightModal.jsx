// Shown automatically on Team Admin login when their team has a published Monthly Star winner.
// Dismissed state is saved per team + month so it celebrates each new announcement once.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LuExternalLink, LuSparkles, LuX } from "react-icons/lu";
import { teamNewsApi } from "../../api/sparkApi";
import MonthlySpecialCard from "../Public/MonthlySpecialCard";

export default function MonthlySpotlightModal({ teamId }) {
  const [spotlight, setSpotlight] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!teamId) return undefined;
    let alive = true;
    teamNewsApi
      .monthlySpotlight()
      .then((res) => {
        if (!alive || !res || !res.monthKey || !Array.isArray(res.cards) || res.cards.length === 0) {
          return;
        }
        const storageKey = `spark_monthly_spotlight_seen_${teamId}_${res.monthKey}`;
        if (localStorage.getItem(storageKey)) return;
        setSpotlight(res);
        setOpen(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [teamId]);

  const dismiss = () => {
    if (spotlight && teamId) {
      localStorage.setItem(`spark_monthly_spotlight_seen_${teamId}_${spotlight.monthKey}`, "1");
    }
    setOpen(false);
  };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") dismiss();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  });

  if (!open || !spotlight) return null;

  const many = spotlight.cards.length > 1;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Congratulations! ${spotlight.monthLabel} Star winner`}
      onClick={dismiss}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-amber-400/25 bg-stadium p-5 text-white shadow-2xl sm:p-8"
      >
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close announcement"
          className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
        >
          <LuX className="h-5 w-5" />
        </button>

        <div className="mx-auto max-w-xl text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-300 ring-1 ring-inset ring-amber-400/40">
            <LuSparkles className="h-3.5 w-3.5" aria-hidden="true" />
            {spotlight.monthLabel}
          </p>
          <h2 className="mt-3 font-display text-3xl font-extrabold uppercase leading-none tracking-wide text-white sm:text-4xl">
            Congratulations!
          </h2>
          <p className="mt-2 text-sm text-ink-200">
            {many
              ? `Your team earned ${spotlight.cards.length} Monthly Star cards! They are now live all season.`
              : spotlight.cards[0].category === "best_team" || spotlight.cards[0].isTeam
                ? `Your team won Best Team of the Month for ${spotlight.monthLabel}!`
                : `${spotlight.cards[0].playerName} from your team won ${spotlight.cards[0].categoryLabel} of the Month!`}
          </p>
        </div>

        <div className="mt-6 space-y-5">
          {spotlight.cards
            .filter((c) => c.category === "best_team" || c.isTeam)
            .map((c) => (
              <div key={c.id} className="mx-auto w-full max-w-[520px]">
                <MonthlySpecialCard card={c} to={`/teams/${c.teamId}`} />
              </div>
            ))}
          {spotlight.cards.some((c) => c.category !== "best_team" && !c.isTeam) && (
            <div
              className={`grid gap-5 ${
                spotlight.cards.filter((c) => c.category !== "best_team" && !c.isTeam).length > 1
                  ? "grid-cols-1 sm:grid-cols-2"
                  : "mx-auto max-w-[300px] grid-cols-1"
              }`}
            >
              {spotlight.cards
                .filter((c) => c.category !== "best_team" && !c.isTeam)
                .map((c) => (
                  <MonthlySpecialCard key={c.id} card={c} to={`/players/${c.playerId}`} />
                ))}
            </div>
          )}
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <a
            href="/monthly-stars"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-white/10 px-4 text-sm font-semibold text-white ring-1 ring-inset ring-white/20 transition hover:bg-white/20"
          >
            View all Monthly Stars
            <LuExternalLink className="h-4 w-4" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={dismiss}
            className="inline-flex h-10 items-center justify-center rounded-xl bg-spark-grad px-6 text-sm font-bold text-white shadow-glow transition hover:brightness-110"
          >
            Continue to dashboard
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
