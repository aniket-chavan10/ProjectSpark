import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { LuCalendar, LuMegaphone, LuPin } from "react-icons/lu";
import { publicApi, shortDate } from "../../api/sparkApi";
import { Empty, ErrorBox, Loading, PublicLayout, useLoad } from "../../components/Public/ui";

/** Public Notices page: official association announcements (supports Marathi & English cleanly). */
export default function NoticesPage() {
  const { data, error, loading } = useLoad(() => publicApi.announcements(), []);
  const { hash } = useLocation();
  const items = Array.isArray(data) ? data : [];
  const activeId = hash?.startsWith("#notice-") ? hash.slice("#notice-".length) : null;

  useEffect(() => {
    if (!loading && activeId) {
      const el = document.getElementById(`notice-${activeId}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [loading, activeId]);

  return (
    <PublicLayout
      title="Notices"
      subtitle="Official notices, updates and circulars from the association"
    >
      {loading && <Loading />}
      {error && <ErrorBox>{error}</ErrorBox>}
      {!loading && !error && items.length === 0 && (
        <Empty>No active notices right now.</Empty>
      )}

      {!loading && items.length > 0 && (
        <div className="mx-auto max-w-4xl space-y-4">
          {items.map((n) => {
            const focused = String(n.id) === activeId;
            return (
              <article
                key={n.id}
                id={`notice-${n.id}`}
                className={`scroll-mt-24 overflow-hidden rounded-xl border bg-white shadow-[0_1px_2px_rgba(11,31,58,0.04)] transition ${
                  focused
                    ? "border-[#0b1f3a] ring-2 ring-[#d4af57]/50 border-l-4 border-l-[#d4af57]"
                    : n.pinned
                      ? "border-[#d4af57]/70 border-l-4 border-l-[#d4af57]"
                      : "border-slate-200 border-l-4 border-l-[#0b1f3a]"
                }`}
              >
              <div className="p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                        n.pinned ? "bg-[#d4af57]/15 text-[#8a6416]" : "bg-[#0b1f3a]/5 text-[#0b1f3a]"
                      }`}
                    >
                      {n.pinned ? (
                        <LuPin className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <LuMegaphone className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </span>
                    {n.pinned && (
                      <span className="rounded-full bg-[#d4af57]/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#7a5811]">
                        Pinned
                      </span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                    <LuCalendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    {shortDate(n.createdAt)}
                  </span>
                </div>

                <h2 className="mt-3 text-lg font-bold leading-snug text-[#0b1f3a] sm:text-xl">
                  {n.title}
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700 sm:text-[15px]">
                  {n.body}
                </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </PublicLayout>
  );
}
