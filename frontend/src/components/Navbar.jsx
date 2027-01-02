import React, { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import {
  LuAward,
  LuCalendarDays,
  LuClipboardList,
  LuHouse,
  LuLayoutDashboard,
  LuLock,
  LuLogOut,
  LuMegaphone,
  LuMenu,
  LuNewspaper,
  LuShield,
  LuSparkles,
  LuTrophy,
  LuUsers,
  LuX,
} from "react-icons/lu";
import { publicApi } from "../api/sparkApi";
import { useAuth } from "../contexts/AuthContext";
import { AssociationLogo, useBranding } from "../contexts/BrandingContext";
import { clearMasterSession, getActiveMasterToken } from "../utils/session";

// the public site
const LINKS = [
  { to: "/", name: "Home", end: true, icon: LuHouse },
  { to: "/tournaments", name: "Tournaments", icon: LuCalendarDays },
  { to: "/results", name: "Results", icon: LuClipboardList },
  { to: "/teams", name: "Teams", icon: LuShield },
  { to: "/players", name: "Players", icon: LuUsers },
  { to: "/rankings", name: "Rankings", icon: LuTrophy },
  { to: "/monthly-stars", name: "Monthly Stars", icon: LuSparkles },
  { to: "/news", name: "News", icon: LuNewspaper },
  { to: "/notices", name: "Notices", icon: LuMegaphone },
  { to: "/awards", name: "Awards", icon: LuAward, lockable: true },
];

const AWARDS_CACHE_TTL = 60_000;
let awardsCache = { value: null, at: 0 };
let awardsInFlight = null;

function fetchAwardsUnlocked() {
  const now = Date.now();
  if (awardsCache.value !== null && now - awardsCache.at < AWARDS_CACHE_TTL) {
    return Promise.resolve(awardsCache.value);
  }
  if (!awardsInFlight) {
    awardsInFlight = publicApi
      .awards()
      .then((data) => {
        const unlocked = Boolean(
          data && ((Array.isArray(data.seasons) && data.seasons.length > 0) || (Array.isArray(data.awards) && data.awards.length > 0))
        );
        awardsCache = { value: unlocked, at: Date.now() };
        return unlocked;
      })
      .catch(() => false)
      .finally(() => {
        awardsInFlight = null;
      });
  }
  return awardsInFlight;
}

const desktopLink = ({ isActive }, locked = false) =>
  `relative px-3.5 py-2 text-[13px] font-semibold tracking-wide transition-colors ${
    isActive
      ? "text-white after:absolute after:inset-x-3 after:-bottom-[15px] after:h-[2px] after:bg-[#d4af57]"
      : locked
        ? "text-slate-400/70 hover:text-slate-200"
        : "text-slate-200/90 hover:text-white"
  }`;

const mobileLink = ({ isActive }, locked = false) =>
  `flex h-11 items-center gap-3 rounded-lg px-3.5 text-sm font-semibold transition-colors ${
    isActive
      ? "bg-white/10 text-white ring-1 ring-inset ring-[#d4af57]/40"
      : locked
        ? "text-slate-400/80 active:bg-white/5"
        : "text-slate-200 active:bg-white/5 hover:bg-white/5 hover:text-white"
  }`;

const LOCKED_TITLE = "Awards unlock when the association reveals winners at the end of the season";

const Navbar = () => {
  const [open, setOpen] = useState(false);
  const [awardsUnlocked, setAwardsUnlocked] = useState(() => awardsCache.value === true);
  const [hasMaster, setHasMaster] = useState(() => Boolean(getActiveMasterToken()));
  const { auth, logout } = useAuth();
  const navigate = useNavigate();
  const brand = useBranding();

  useEffect(() => {
    const sync = () => setHasMaster(Boolean(getActiveMasterToken()));
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const isTeamLoggedIn = Boolean(auth?.token);
  const activeSession = hasMaster
    ? { label: "Association", to: "/master-admin", type: "master" }
    : isTeamLoggedIn
      ? { label: "Dashboard", to: "/admin-dashboard", type: "team" }
      : null;

  const handleLogout = () => {
    setOpen(false);
    if (activeSession?.type === "master") {
      clearMasterSession();
      setHasMaster(false);
      navigate("/ma-signin");
    } else {
      logout();
      navigate("/");
    }
  };

  useEffect(() => {
    let active = true;
    fetchAwardsUnlocked().then((unlocked) => {
      if (active) setAwardsUnlocked(unlocked);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#071529]/95 text-white backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1600px] items-center gap-4 px-4 sm:h-16 sm:px-6 lg:px-10">
        <Link to="/" onClick={() => setOpen(false)} className="flex min-w-0 shrink-0 items-center gap-2.5 sm:gap-3" aria-label={`${brand.name} home`}>
          <AssociationLogo size={32} />
          <div className="flex min-w-0 flex-col leading-none">
            <span className="max-w-[160px] truncate font-display text-lg font-extrabold uppercase tracking-[0.08em] text-white sm:max-w-[220px] sm:text-xl">
              {brand.name}
            </span>
            {brand.tagline && (
              <span className="mt-0.5 hidden max-w-[220px] truncate text-[8.5px] font-semibold uppercase tracking-[0.2em] text-[#d4af57] sm:block">
                {brand.tagline}
              </span>
            )}
          </div>
        </Link>

        {/* Desktop nav */}
        <nav className="ml-6 hidden items-center gap-1 md:flex" aria-label="Main">
          {LINKS.map((l) => {
            const locked = Boolean(l.lockable && !awardsUnlocked);
            return (
              <NavLink
                key={l.name}
                to={l.to}
                end={l.end}
                title={locked ? LOCKED_TITLE : undefined}
                className={(s) => `${desktopLink(s, locked)} ${locked ? "inline-flex items-center gap-1.5" : ""}`}
              >
                {l.name}
                {locked && (
                  <>
                    <LuLock className="h-3.5 w-3.5 shrink-0 text-amber-400/80" aria-hidden="true" />
                    <span className="sr-only">(locked)</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Right actions */}
        <div className="ml-auto flex items-center gap-2.5">
          {activeSession ? (
            <>
              <Link
                to={activeSession.to}
                className="hidden items-center gap-1.5 rounded-md bg-[#d4af57] px-3.5 py-2 text-[13px] font-bold text-[#071529] transition hover:bg-[#e1bf6c] sm:inline-flex"
              >
                <LuLayoutDashboard className="h-4 w-4" aria-hidden="true" />
                {activeSession.label}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Log out"
                className="hidden items-center gap-1.5 rounded-md border border-white/15 bg-white/5 px-3 py-2 text-[13px] font-semibold text-slate-200 transition hover:bg-white/10 hover:text-white md:inline-flex"
              >
                <LuLogOut className="h-4 w-4" aria-hidden="true" />
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/sign-in" className="hidden rounded-md px-3.5 py-2 text-[13px] font-semibold text-slate-200 transition hover:bg-white/5 hover:text-white md:inline-block">
                Log in
              </Link>
              <Link
                to="/sign-up"
                className="hidden rounded-md bg-white px-4 py-2 text-[13px] font-bold text-[#071529] transition hover:bg-slate-100 sm:inline-flex"
              >
                Register a team
              </Link>
            </>
          )}
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-white/[0.06] text-slate-100 ring-1 ring-inset ring-white/15 transition hover:bg-white/10 md:hidden"
          >
            {open ? <LuX className="h-5 w-5" /> : <LuMenu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu sheet */}
      {open && (
        <>
          <div
            className="fixed inset-0 top-14 z-30 bg-slate-950/60 backdrop-blur-[2px] sm:top-16 md:hidden"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <nav
            className="relative z-40 border-t border-white/10 bg-[#071529] px-4 pb-5 pt-3 shadow-2xl md:hidden"
            aria-label="Menu"
          >
            <div className="space-y-1">
              {LINKS.map((l) => {
                const Icon = l.icon;
                const locked = Boolean(l.lockable && !awardsUnlocked);
                return (
                  <NavLink
                    key={l.name}
                    to={l.to}
                    end={l.end}
                    onClick={() => setOpen(false)}
                    title={locked ? LOCKED_TITLE : undefined}
                    className={(s) => mobileLink(s, locked)}
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${
                            isActive
                              ? "bg-[#d4af57] text-[#071529]"
                              : locked
                                ? "bg-white/[0.04] text-slate-500"
                                : "bg-white/[0.06] text-slate-300"
                          }`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="flex-1">{l.name}</span>
                        {locked && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 ring-1 ring-inset ring-amber-400/25">
                            <LuLock className="h-3 w-3" aria-hidden="true" />
                            Locked
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>

            {/* Clean mobile auth CTAs */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-white/10 pt-4">
              {activeSession ? (
                <>
                  <Link
                    to={activeSession.to}
                    onClick={() => setOpen(false)}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-lg bg-[#d4af57] text-sm font-bold text-[#071529] transition hover:bg-[#e1bf6c]"
                  >
                    <LuLayoutDashboard className="h-4 w-4" aria-hidden="true" />
                    {activeSession.label}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex h-11 items-center justify-center gap-1.5 rounded-lg border border-rose-400/35 bg-rose-500/15 text-sm font-bold text-rose-200 transition hover:bg-rose-500/25"
                  >
                    <LuLogOut className="h-4 w-4" aria-hidden="true" />
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link
                    to="/sign-in"
                    onClick={() => setOpen(false)}
                    className="flex h-11 items-center justify-center rounded-lg border border-white/20 bg-white/[0.05] text-sm font-bold text-white transition hover:bg-white/10"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/sign-up"
                    onClick={() => setOpen(false)}
                    className="flex h-11 items-center justify-center rounded-lg bg-white text-sm font-bold text-[#071529] transition hover:bg-slate-100"
                  >
                    Register team
                  </Link>
                </>
              )}
            </div>
          </nav>
        </>
      )}
    </header>
  );
};

export default Navbar;
