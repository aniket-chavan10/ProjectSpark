import { useEffect, useRef, useState } from "react";
import { LuCheck, LuCopy, LuMessageCircle, LuShare2 } from "react-icons/lu";

/**
 * Minimal share icon button for Team & Player profile pages.
 * Uses the native mobile share sheet (WhatsApp / Instagram / etc.) when available,
 * and falls back to a tiny WhatsApp + Copy link popover on desktop/HTTP.
 */
export default function ShareProfileButton({ title, text, url, dark = false, className = "" }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const wrapRef = useRef(null);

  const shareUrl = url || (typeof window !== "undefined" ? window.location.href : "");
  const shareText = text || title || "Check this out on Spark Cricket Association";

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

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const input = document.createElement("input");
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand("copy");
      input.remove();
    }
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
      setOpen(false);
    }, 1200);
  };

  const handleClick = async () => {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text: shareText, url: shareUrl });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    setOpen((v) => !v);
  };

  const waHref = `https://wa.me/?text=${encodeURIComponent(`${shareText}\n${shareUrl}`)}`;

  return (
    <div ref={wrapRef} className={`relative shrink-0 ${className}`}>
      <button
        type="button"
        onClick={handleClick}
        aria-label={`Share ${title || "page"}`}
        aria-expanded={open}
        title="Share"
        className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition ${
          dark
            ? "border-white/20 bg-white/10 text-white hover:border-white/35 hover:bg-white/20"
            : "border-slate-200 bg-white text-slate-600 hover:border-[#0b1f3a]/35 hover:bg-slate-50 hover:text-[#0b1f3a]"
        }`}
      >
        <LuShare2 className="h-3.5 w-3.5" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-10 z-50 w-44 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl ring-1 ring-slate-900/5"
        >
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            role="menuitem"
            className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-[#0b1f3a]"
          >
            <LuMessageCircle className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            WhatsApp
          </a>
          <button
            type="button"
            onClick={copyLink}
            role="menuitem"
            className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-slate-50 hover:text-[#0b1f3a]"
          >
            {copied ? (
              <>
                <LuCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                Copied!
              </>
            ) : (
              <>
                <LuCopy className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                Copy link
              </>
            )}
          </button>
        </div>
      )}
    </div>
  );
}
