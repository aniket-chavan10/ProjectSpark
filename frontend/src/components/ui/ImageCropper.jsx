// Touch-friendly circular/rectangular image cropper using HTML5 Canvas.
// Supports finger drag on phones, mouse drag on desktop, zoom slider, and custom aspect ratios (e.g. 3:1 cover banners).
import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LuCheck, LuLoaderCircle, LuMinus, LuPlus, LuRotateCcw, LuX } from "react-icons/lu";

export default function ImageCropper({
  src,
  fileName = "photo.jpg",
  title = "Crop photo",
  hint,
  shape = "round",
  aspect = 1,
  outputWidth,
  onCancel,
  onDone,
}) {
  const isWide = aspect > 1.2;
  const [vw, setVw] = useState(() => (typeof window !== "undefined" ? window.innerWidth : 480));
  const [imgSize, setImgSize] = useState(null); // { w, h, img }
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const dragRef = useRef(null);

  useEffect(() => {
    const onResize = () => setVw(window.innerWidth);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const viewW = isWide ? Math.min(460, Math.max(260, vw - 64)) : 280;
  const viewH = Math.round(viewW / aspect);
  const outW = outputWidth || (isWide ? 1500 : 512);
  const outH = Math.round(outW / aspect);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && !busy && onCancel();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [busy, onCancel]);

  useEffect(() => {
    let alive = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      if (!alive) return;
      setImgSize({ w: img.naturalWidth, h: img.naturalHeight, img });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setError("");
    };
    img.onerror = () => {
      if (alive) setError("Could not load that image. Try a different photo.");
    };
    img.src = src;
    return () => {
      alive = false;
    };
  }, [src]);

  // baseScale ensures the image completely covers the viewW × viewH crop box
  const baseScale = imgSize ? Math.max(viewW / imgSize.w, viewH / imgSize.h) : 1;
  const scale = baseScale * zoom;
  const drawW = imgSize ? imgSize.w * scale : viewW;
  const drawH = imgSize ? imgSize.h * scale : viewH;

  const clampOffset = (next, nextScale = scale) => {
    if (!imgSize) return { x: 0, y: 0 };
    const maxX = Math.max(0, (imgSize.w * nextScale - viewW) / 2);
    const maxY = Math.max(0, (imgSize.h * nextScale - viewH) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, next.x)),
      y: Math.max(-maxY, Math.min(maxY, next.y)),
    };
  };

  useEffect(() => {
    if (imgSize) setOffset((o) => clampOffset(o, scale));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewW, viewH]);

  const changeZoom = (nextZoomRaw) => {
    const nextZoom = Math.max(1, Math.min(3.5, Number(nextZoomRaw)));
    const nextScale = baseScale * nextZoom;
    setZoom(nextZoom);
    setOffset((o) => clampOffset(o, nextScale));
  };

  const onPointerDown = (e) => {
    if (!imgSize) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const onPointerMove = (e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset({ x: dragRef.current.originX + dx, y: dragRef.current.originY + dy }));
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const reset = () => {
    setZoom(1);
    setOffset({ x: 0, y: 0 });
  };

  const apply = () => {
    if (!imgSize) return;
    setBusy(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext("2d");

      const ratio = outW / viewW;
      ctx.fillStyle = "#0b1f3a";
      ctx.fillRect(0, 0, outW, outH);

      const destW = drawW * ratio;
      const destH = drawH * ratio;
      const destX = (outW - destW) / 2 + offset.x * ratio;
      const destY = (outH - destH) / 2 + offset.y * ratio;
      ctx.drawImage(imgSize.img, destX, destY, destW, destH);

      canvas.toBlob(
        (blob) => {
          setBusy(false);
          if (!blob) {
            setError("Could not crop that photo. Please try again.");
            return;
          }
          const base = String(fileName || "photo").replace(/\.[^.]+$/, "");
          const file = new File([blob], `${base}-cropped.jpg`, { type: "image/jpeg" });
          onDone(file);
        },
        "image/jpeg",
        0.9
      );
    } catch {
      setBusy(false);
      setError("Could not crop that photo. Please try again.");
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="absolute inset-0 bg-[#061326]/80" onClick={busy ? undefined : onCancel} />

      <div
        className={`relative flex w-full flex-col overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-slate-900/10 ${
          isWide ? "max-w-[520px]" : "max-w-sm"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-[#0b1f3a] px-5 py-3.5 text-white">
          <div>
            <h2 className="text-base font-bold">{title}</h2>
            <p className="text-xs text-slate-300">
              {hint || (isWide ? "Drag to reposition · Zoom to frame" : "Drag to position · Zoom to frame face")}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="Cancel crop"
            className="-mr-1.5 inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <LuX className="h-5 w-5" />
          </button>
        </div>

        {/* Crop Stage */}
        <div className="flex flex-col items-center px-5 py-5">
          {error ? (
            <p className="rounded-xl bg-rose-50 px-4 py-3 text-center text-xs font-medium text-rose-700">{error}</p>
          ) : (
            <div
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              style={{ width: viewW, height: viewH }}
              className="relative cursor-grab touch-none select-none overflow-hidden rounded-xl bg-slate-900 active:cursor-grabbing"
            >
              {imgSize && (
                <img
                  src={src}
                  alt=""
                  draggable={false}
                  style={{
                    width: drawW,
                    height: drawH,
                    left: "50%",
                    top: "50%",
                    transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px)`,
                  }}
                  className="pointer-events-none absolute max-w-none"
                />
              )}

              {/* Subtle rule-of-thirds frame lines for wide covers */}
              {isWide && (
                <div className="pointer-events-none absolute inset-0" aria-hidden="true">
                  <span className="absolute inset-x-0 top-1/3 border-t border-white/20" />
                  <span className="absolute inset-x-0 top-2/3 border-t border-white/20" />
                  <span className="absolute inset-y-0 left-1/3 border-l border-white/20" />
                  <span className="absolute inset-y-0 left-2/3 border-l border-white/20" />
                </div>
              )}

              {/* Dark vignette cutout guide */}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  boxShadow: "0 0 0 600px rgba(2, 6, 23, 0.58)",
                  borderRadius: shape === "round" ? "9999px" : "10px",
                  border: "2px solid rgba(255, 255, 255, 0.85)",
                }}
              />
            </div>
          )}

          {/* Zoom Controls */}
          <div style={{ maxWidth: viewW }} className="mt-4 flex w-full items-center gap-2.5">
            <button
              type="button"
              onClick={() => changeZoom(zoom - 0.2)}
              disabled={!imgSize || zoom <= 1}
              aria-label="Zoom out"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <LuMinus className="h-4 w-4" />
            </button>
            <input
              type="range"
              min="1"
              max="3.5"
              step="0.02"
              value={zoom}
              disabled={!imgSize}
              onChange={(e) => changeZoom(e.target.value)}
              aria-label="Zoom level"
              className="h-1.5 flex-1 cursor-pointer accent-[#0b1f3a]"
            />
            <button
              type="button"
              onClick={() => changeZoom(zoom + 0.2)}
              disabled={!imgSize || zoom >= 3.5}
              aria-label="Zoom in"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
            >
              <LuPlus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={reset}
              disabled={!imgSize}
              title="Reset"
              aria-label="Reset crop"
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
            >
              <LuRotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="grid grid-cols-2 gap-2.5 border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={apply}
            disabled={!imgSize || busy}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-[#0b1f3a] px-4 text-sm font-semibold text-white hover:bg-[#071529] disabled:opacity-60"
          >
            {busy ? <LuLoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <LuCheck className="h-4 w-4" aria-hidden="true" />}
            {busy ? "Saving…" : "Use photo"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
