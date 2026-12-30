import { Link } from "react-router-dom";
import { LuArrowLeft, LuCalendar, LuHouse, LuTrophy } from "react-icons/lu";
import { PublicLayout } from "../components/Public/ui";

/** Friendly 404 page shown when a visitor lands on an unknown URL. */
export default function NotFoundPage() {
  return (
    <PublicLayout>
      <div className="mx-auto flex max-w-xl flex-col items-center py-14 text-center sm:py-20">
        <p className="font-display text-7xl font-black leading-none tracking-tight text-[#0b1f3a] sm:text-8xl">
          4<span className="text-[#d4af57]">0</span>4
        </p>
        <h1 className="mt-3 font-display text-2xl font-extrabold uppercase tracking-wide text-[#0b1f3a] sm:text-3xl">
          Page not found
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600">
          The page you are looking for may have moved, been removed, or the link might be incorrect.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-lg bg-[#0b1f3a] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#132f56]"
          >
            <LuHouse className="h-4 w-4" aria-hidden="true" />
            Home
          </Link>
          <Link
            to="/results"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <LuTrophy className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Results
          </Link>
          <Link
            to="/tournaments"
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <LuCalendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
            Tournaments
          </Link>
        </div>

        <button
          type="button"
          onClick={() => window.history.back()}
          className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-[#0b1f3a]"
        >
          <LuArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Go back
        </button>
      </div>
    </PublicLayout>
  );
}
