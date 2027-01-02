// The frame of every signed-in area: a dark navy sidebar with line icons, a slim top bar, the page, and on a
// phone a drawer plus an optional bottom tab bar. Team admin and association both use it, so they feel alike.
import { useEffect, useRef, useState } from "react";
import { LuChevronDown, LuLogOut, LuMenu, LuX, LuZap } from "react-icons/lu";
import { cx } from "../ui/kit";
import { fileUrl } from "../../utils/files";
import { shortTeamName } from "../Scoring/scoreUtils";
import { AssociationLogo, useBranding } from "../../contexts/BrandingContext";

export const SparkMark = ({ size = 32 }) => (
  <span style={{ width: size, height: size }} className="relative inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-sm">
    <LuZap style={{ width: size * 0.54, height: size * 0.54 }} className="relative fill-white" aria-hidden="true" />
  </span>
);

function NavItem({ item, active, onSelect, depth = 0 }) {
  const [open, setOpen] = useState(() => !!item.children?.some((c) => c.id === active));
  const Icon = item.icon;
  const hasKids = !!item.children?.length;
  const childActive = hasKids && item.children.some((c) => c.id === active);
  const isActive = active === item.id;

  useEffect(() => {
    if (childActive) setOpen(true);
  }, [childActive]);

  const click = () => (hasKids ? setOpen((o) => !o) : onSelect(item.id));

  return (
    <li>
      <button
        type="button"
        onClick={click}
        aria-current={isActive ? "page" : undefined}
        aria-expanded={hasKids ? open : undefined}
        className={cx(
          "group relative flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[13.5px] font-medium transition-colors",
          depth ? "pl-3.5" : "",
          isActive
            ? "bg-white/10 text-white font-semibold"
            : childActive
              ? "text-white"
              : "text-slate-400 hover:bg-white/[0.06] hover:text-slate-100"
        )}
      >
        {isActive && !depth && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-orange-500" aria-hidden="true" />}
        {Icon && (
          <Icon
            className={cx(
              "h-[18px] w-[18px] shrink-0 transition-colors",
              isActive ? "text-orange-400" : "text-slate-500 group-hover:text-slate-300"
            )}
            aria-hidden="true"
          />
        )}
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
        {item.note && <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-medium text-slate-400">{item.note}</span>}
        {item.badge > 0 && (
          <span className="tabular rounded-full bg-orange-500 px-1.5 text-[11px] font-semibold leading-[18px] text-white">
            {item.badge > 99 ? "99+" : item.badge}
          </span>
        )}
        {hasKids && <LuChevronDown className={cx("h-4 w-4 shrink-0 text-slate-500 transition-transform", open && "rotate-180")} aria-hidden="true" />}
      </button>
      {hasKids && open && (
        <ul className="ml-5 mt-1 space-y-0.5 border-l border-white/10 pl-2">
          {item.children.map((c) => (
            <NavItem key={c.id} item={c} active={active} onSelect={onSelect} depth={1} />
          ))}
        </ul>
      )}
    </li>
  );
}

const today = () => new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

function UserAvatar({ user, size = 32 }) {
  const logoUrl = user?.logo ? fileUrl(user.logo) : null;
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt=""
        style={{ width: size, height: size }}
        className="shrink-0 rounded-full bg-white object-cover ring-1 ring-slate-200"
      />
    );
  }
  return (
    <span
      style={{ width: size, height: size }}
      className="flex shrink-0 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-orange-400 ring-1 ring-inset ring-slate-700"
      aria-hidden="true"
    >
      {(user?.name || "?").slice(0, 1).toUpperCase()}
    </span>
  );
}

function ProfileMenu({ user, items = [], onLogout }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onOutside);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (!items.length && !onLogout) return null;

  return (
    <div ref={wrapRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className={cx(
          "inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-2 text-left transition-colors hover:border-slate-300 hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 sm:rounded-xl sm:pr-2.5",
          open && "border-slate-300 bg-slate-50"
        )}
      >
        <UserAvatar user={user} size={30} />
        <span className="hidden min-w-0 max-w-[140px] leading-tight sm:block">
          <span className="block truncate text-[12.5px] font-semibold text-slate-900">{user?.name || "Account"}</span>
          {user?.role && <span className="block truncate text-[10.5px] text-slate-500">{user.role}</span>}
        </span>
        <LuChevronDown className={cx("h-4 w-4 shrink-0 text-slate-400 transition-transform", open && "rotate-180")} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-40 mt-2 w-60 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl ring-1 ring-slate-950/5"
        >
          <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
            <UserAvatar user={user} size={36} />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold text-slate-900">{user?.name || "Signed in"}</p>
              {user?.role && <p className="truncate text-xs text-slate-500">{user.role}</p>}
            </div>
          </div>

          {items.length > 0 && (
            <div className="p-1.5">
              {items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id || item.label}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOpen(false);
                      item.onClick();
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
                  >
                    {Icon && <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {onLogout && (
            <div className="border-t border-slate-100 p-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onLogout();
                }}
                className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50"
              >
                <LuLogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Log out</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * groups: [{ label?, items: [{ id, label, icon, badge?, note?, children? }] }]
 * bottomTabs (phone): [{ id, label, icon, badge? }]
 * profileMenu: [{ id?, label, icon?, onClick }]
 */
export default function AppShell({ brand, groups, active, onSelect, user, onLogout, profileMenu = [], title, subtitle, actions, bottomTabs, children, wide }) {
  const [drawer, setDrawer] = useState(false);
  const siteBrand = useBranding();

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setDrawer(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const select = (id) => {
    setDrawer(false);
    onSelect(id);
  };

  const sidebar = (
    <div className="relative flex h-full flex-col overflow-hidden bg-slate-950 text-white">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-44 bg-gradient-to-b from-slate-900 to-transparent" aria-hidden="true" />
      <div className="relative flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.08] px-4">
        <AssociationLogo size={34} />
        <div className="min-w-0 leading-none">
          <p className="truncate font-display text-[17px] font-extrabold uppercase tracking-[0.06em] text-white">{siteBrand.name}</p>
          {brand.sub && <p className="mt-1 truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-[#d4af57]">{brand.sub}</p>}
        </div>
        <button type="button" onClick={() => setDrawer(false)} className="ml-auto rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white md:hidden" aria-label="Close menu">
          <LuX className="h-5 w-5" />
        </button>
      </div>

      <nav className="relative flex-1 space-y-5 overflow-y-auto px-3 py-5" aria-label="Main">
        {groups.map((g, i) => (
          <div key={g.label || i}>
            {g.label && <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{g.label}</p>}
            <ul className="space-y-0.5">
              {g.items.map((it) => (
                <NavItem key={it.id} item={it} active={active} onSelect={select} />
              ))}
            </ul>
          </div>
        ))}
      </nav>

      <div className="relative shrink-0 border-t border-white/[0.08] p-3">
        <div className="flex items-center gap-3 rounded-xl bg-white/[0.04] px-2.5 py-2 ring-1 ring-inset ring-white/[0.08]">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 text-xs font-bold text-orange-400 ring-1 ring-inset ring-white/10">
            {(user?.name || "?").slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-[13px] font-semibold text-slate-100" title={user?.name || "Signed in"}>
              {user?.name ? shortTeamName(user.name) : "Signed in"}
            </p>
            {user?.role && <p className="truncate text-[11px] text-slate-400">{user.role}</p>}
          </div>
          {onLogout && (
            <button type="button" onClick={onLogout} className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white" aria-label="Log out" title="Log out">
              <LuLogOut className="h-[17px] w-[17px]" />
            </button>
          )}
        </div>
        {siteBrand.showPoweredBy && (
          <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[9.5px] font-medium uppercase tracking-[0.16em] text-slate-500">
            <span>Powered by</span>
            <img src="/snicko-logo.png" alt="SNICKO" className="h-[11px] w-auto object-contain opacity-75" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 md:block">{sidebar}</aside>

      {/* phone drawer */}
      {drawer && (
        <div className="fixed inset-0 z-40 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-[2px]" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[82vw] shadow-2xl">{sidebar}</aside>
        </div>
      )}

      <div className="relative md:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-md md:h-16 md:px-8">
          <button
            type="button"
            onClick={() => setDrawer(true)}
            className="-ml-2 inline-flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 md:hidden"
            aria-label="Open menu"
          >
            <LuMenu className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[17px] font-bold tracking-tight text-slate-900 md:text-xl">{title}</h1>
            {subtitle && <p className="hidden truncate text-xs text-slate-500 md:block">{subtitle}</p>}
          </div>
          <span className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 lg:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
            {today()}
          </span>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
          <ProfileMenu user={user} items={profileMenu} onLogout={onLogout} />
        </header>

        <main className={cx("relative mx-auto w-full max-w-7xl px-3.5 py-4 sm:px-6 sm:py-6 md:px-8 md:py-7", bottomTabs && "pb-24 md:pb-8")}>
          <div key={active} className="animate-fade-up w-full">
            {children}
          </div>
        </main>
      </div>

      {bottomTabs && (
        <nav
          className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
          aria-label="Quick navigation"
        >
          <div className="grid px-1" style={{ gridTemplateColumns: `repeat(${bottomTabs.length + 1}, minmax(0, 1fr))` }}>
            {bottomTabs.map((t) => {
              const isCurrent = active === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => select(t.id)}
                  aria-current={isCurrent ? "page" : undefined}
                  className={cx(
                    "relative flex h-[60px] flex-col items-center justify-center gap-0.5 text-[10.5px] transition-colors",
                    isCurrent ? "font-semibold text-orange-600" : "font-medium text-slate-500 active:text-slate-800"
                  )}
                >
                  <span
                    className={cx(
                      "relative flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                      isCurrent ? "bg-orange-50 text-orange-600" : "text-slate-400"
                    )}
                  >
                    <t.icon className="h-[19px] w-[19px]" aria-hidden="true" />
                    {t.badge > 0 && (
                      <span className="absolute right-1.5 top-0 min-w-[15px] rounded-full bg-orange-600 px-1 text-center text-[9px] font-bold leading-[15px] text-white ring-2 ring-white">
                        {t.badge > 9 ? "9+" : t.badge}
                      </span>
                    )}
                  </span>
                  <span className="truncate leading-tight">{t.label}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setDrawer(true)}
              className="flex h-[60px] flex-col items-center justify-center gap-0.5 text-[10.5px] font-medium text-slate-500 transition-colors active:text-slate-800"
            >
              <span className="flex h-7 w-11 items-center justify-center rounded-full text-slate-400">
                <LuMenu className="h-[19px] w-[19px]" aria-hidden="true" />
              </span>
              <span className="leading-tight">More</span>
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
