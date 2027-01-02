import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { LuArrowLeft, LuArrowRight, LuCalendar, LuCheck, LuNewspaper, LuShare2 } from "react-icons/lu";
import { fileUrl, publicApi, shortDate } from "../../api/sparkApi";
import { Empty, ErrorBox, Loading, PublicLayout, useLoad } from "../../components/Public/ui";

function ShareButton({ title }) {
  const [copied, setCopied] = useState(false);

  const onShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: title || "News", url });
        return;
      } catch {
        // User dismissed native share sheet; fall back to nothing.
        return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted contexts.
    }
  };

  return (
    <button
      type="button"
      onClick={onShare}
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0b1f3a] transition hover:border-[#0b1f3a]/30 hover:bg-slate-50"
    >
      {copied ? (
        <>
          <LuCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          Link copied
        </>
      ) : (
        <>
          <LuShare2 className="h-3.5 w-3.5" aria-hidden="true" />
          Share
        </>
      )}
    </button>
  );
}

function NewsCard({ item, featured = false }) {
  const imgUrl = fileUrl(item.image);
  const dateLabel = shortDate(item.updatedAt || item.createdAt);

  if (featured) {
    return (
      <Link
        to={`/news/${item.id}`}
        className="group grid overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(11,31,58,0.06)] transition hover:-translate-y-0.5 hover:border-[#0b1f3a]/25 hover:shadow-md lg:grid-cols-12"
      >
        <div className="relative aspect-[16/10] overflow-hidden bg-[#071529] lg:col-span-7 lg:aspect-auto lg:min-h-[340px]">
          {imgUrl ? (
            <img
              src={imgUrl}
              alt={item.title || "News"}
              className="h-full w-full object-cover object-[50%_25%] transition-transform duration-500 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#061326] via-[#0b1f3a] to-[#153560] text-[#d4af57]">
              <LuNewspaper className="h-12 w-12 opacity-80" aria-hidden="true" />
            </div>
          )}
          <span className="absolute left-4 top-4 rounded-full bg-[#d4af57] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-[#071529] shadow-sm">
            Latest
          </span>
        </div>

        <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-5">
          <div>
            {dateLabel && (
              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                <LuCalendar className="h-3.5 w-3.5 text-[#b8922f]" aria-hidden="true" />
                {dateLabel}
              </p>
            )}
            <h2 className="mt-3 text-xl font-extrabold leading-snug text-[#0b1f3a] transition group-hover:text-[#0f3460] sm:text-2xl">
              {item.title || "Association Update"}
            </h2>
            {item.description && (
              <p className="mt-3 line-clamp-4 whitespace-pre-line text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                {item.description}
              </p>
            )}
          </div>

          <span className="mt-6 inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0f3460]">
            Read story
            <LuArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" aria-hidden="true" />
          </span>
        </div>
      </Link>
    );
  }

  return (
    <Link
      to={`/news/${item.id}`}
      className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(11,31,58,0.04)] transition hover:-translate-y-0.5 hover:border-[#0b1f3a]/25 hover:shadow-md"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-[#071529]">
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={item.title || "News"}
            loading="lazy"
            className="h-full w-full object-cover object-[50%_25%] transition-transform duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#061326] via-[#0b1f3a] to-[#153560] text-[#d4af57]">
            <LuNewspaper className="h-9 w-9 opacity-80" aria-hidden="true" />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        {dateLabel && (
          <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-500">
            <LuCalendar className="h-3 w-3 text-[#b8922f]" aria-hidden="true" />
            {dateLabel}
          </p>
        )}
        <h3 className="mt-2 line-clamp-2 text-base font-bold leading-snug text-[#0b1f3a] transition group-hover:text-[#0f3460]">
          {item.title || "Association Update"}
        </h3>
        {item.description && (
          <p className="mt-2 line-clamp-3 flex-1 whitespace-pre-line text-sm leading-relaxed text-slate-600">
            {item.description}
          </p>
        )}
        <span className="mt-4 inline-flex items-center gap-1 text-[11.5px] font-bold uppercase tracking-wider text-[#0f3460]">
          Read more
          <LuArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}

/** Public News page: editorial list (/news) and full story detail view (/news/:id) backed by home carousel slides. */
export default function NewsPage() {
  const { id } = useParams();
  const { data, error, loading } = useLoad(() => publicApi.homeContent(), []);
  const items = Array.isArray(data?.slides) ? data.slides : [];

  // Article detail view: /news/:id
  if (id) {
    const article = items.find((s) => String(s.id) === String(id));
    const others = items.filter((s) => String(s.id) !== String(id));
    const imgUrl = article ? fileUrl(article.image) : null;
    const dateLabel = article ? shortDate(article.updatedAt || article.createdAt) : "";

    return (
      <PublicLayout
        title="News"
        subtitle="Latest stories, highlights and updates from the association"
      >
        <div className="mx-auto max-w-4xl">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Link
              to="/news"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0f3460] transition hover:text-[#0b1f3a] hover:underline"
            >
              <LuArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to all news
            </Link>
            {article && <ShareButton title={article.title} />}
          </div>

          {loading && <Loading />}
          {error && <ErrorBox>{error}</ErrorBox>}

          {!loading && !error && !article && (
            <Empty>
              This news story could not be found or is no longer active.{" "}
              <Link to="/news" className="font-semibold text-[#0f3460] underline">
                View all news
              </Link>
            </Empty>
          )}

          {!loading && !error && article && (
            <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_1px_3px_rgba(11,31,58,0.06)]">
              {imgUrl && (
                <div className="relative bg-[#071529]">
                  <img
                    src={imgUrl}
                    alt={article.title || "News"}
                    className="max-h-[560px] w-full object-cover object-[50%_25%]"
                  />
                </div>
              )}

              <div className="p-6 sm:p-8 lg:p-10">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="h-[3px] w-8 rounded-full bg-[#d4af57]" aria-hidden="true" />
                  {dateLabel && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                      <LuCalendar className="h-3.5 w-3.5 text-[#b8922f]" aria-hidden="true" />
                      {dateLabel}
                    </span>
                  )}
                </div>

                {article.title && (
                  <h1 className="mt-4 text-2xl font-extrabold leading-tight tracking-tight text-[#0b1f3a] sm:text-3xl lg:text-[34px]">
                    {article.title}
                  </h1>
                )}

                {article.description && (
                  <div className="mt-5 border-t border-slate-100 pt-5">
                    <p className="whitespace-pre-line text-[15px] leading-relaxed text-slate-700 sm:text-base sm:leading-8">
                      {article.description}
                    </p>
                  </div>
                )}
              </div>
            </article>
          )}

          {!loading && !error && others.length > 0 && (
            <section className="mt-10" aria-label="More news">
              <div className="mb-4 flex items-center gap-3 border-b border-slate-200 pb-3">
                <span className="h-5 w-[3px] rounded-full bg-[#d4af57]" aria-hidden="true" />
                <h2 className="font-display text-xl font-extrabold uppercase tracking-[0.06em] text-[#0b1f3a] sm:text-2xl">
                  More News
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {others.map((item) => (
                  <NewsCard key={item.id} item={item} />
                ))}
              </div>
            </section>
          )}
        </div>
      </PublicLayout>
    );
  }

  // News list view: /news
  const [featured, ...rest] = items;

  return (
    <PublicLayout
      title="News"
      subtitle="Latest stories, highlights and updates from the association"
    >
      {loading && <Loading />}
      {error && <ErrorBox>{error}</ErrorBox>}
      {!loading && !error && items.length === 0 && (
        <Empty>No news stories published right now.</Empty>
      )}

      {!loading && !error && featured && (
        <div className="space-y-6">
          <NewsCard item={featured} featured />

          {rest.length > 0 && (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((item) => (
                <NewsCard key={item.id} item={item} />
              ))}
            </div>
          )}
        </div>
      )}
    </PublicLayout>
  );
}
