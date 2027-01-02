// Generates a crisp 1080x1920 (9:16) Instagram Story PNG from an achievement badge
// and shares it via the native share sheet (mobile -> Instagram Stories) or downloads it.

import { fileUrl } from "./files";
import { publicApi } from "../api/sparkApi";
import { shortTeamName } from "../components/Scoring/scoreUtils";

const STORY_W = 1080;
const STORY_H = 1920;

const STORY_THEMES = {
  best_team_month: {
    bgTop: "#1f1005",
    bgMid: "#110904",
    bgBot: "#060403",
    glow: "rgba(251, 191, 36, 0.34)",
    accent: "#fbbf24",
    accentSoft: "#fef08a",
    pillBg: "rgba(251, 191, 36, 0.16)",
    pillBorder: "rgba(251, 191, 36, 0.48)",
    eyebrow: "TEAM ACHIEVEMENT",
  },
  title_won_1: {
    bgTop: "#261b05",
    bgMid: "#140f05",
    bgBot: "#070603",
    glow: "rgba(250, 204, 21, 0.38)",
    accent: "#facc15",
    accentSoft: "#fef9c3",
    pillBg: "rgba(250, 204, 21, 0.16)",
    pillBorder: "rgba(250, 204, 21, 0.5)",
    eyebrow: "CHAMPIONSHIP HONOUR",
  },
  title_won_2: {
    bgTop: "#1e293b",
    bgMid: "#0f172a",
    bgBot: "#060911",
    glow: "rgba(203, 213, 225, 0.28)",
    accent: "#e2e8f0",
    accentSoft: "#f8fafc",
    pillBg: "rgba(226, 232, 240, 0.14)",
    pillBorder: "rgba(226, 232, 240, 0.42)",
    eyebrow: "PODIUM FINISH",
  },
  title_won_3: {
    bgTop: "#2c1306",
    bgMid: "#170b04",
    bgBot: "#080503",
    glow: "rgba(251, 146, 60, 0.34)",
    accent: "#fb923c",
    accentSoft: "#ffedd5",
    pillBg: "rgba(251, 146, 60, 0.16)",
    pillBorder: "rgba(251, 146, 60, 0.46)",
    eyebrow: "PODIUM FINISH",
  },
  title_won_4: {
    bgTop: "#25160a",
    bgMid: "#140c06",
    bgBot: "#070503",
    glow: "rgba(217, 119, 6, 0.3)",
    accent: "#f59e0b",
    accentSoft: "#fde68a",
    pillBg: "rgba(217, 119, 6, 0.16)",
    pillBorder: "rgba(217, 119, 6, 0.45)",
    eyebrow: "PRIZE FINISH",
  },
  first_win: {
    bgTop: "#2b0d14",
    bgMid: "#15080c",
    bgBot: "#070406",
    glow: "rgba(249, 115, 22, 0.34)",
    accent: "#fb923c",
    accentSoft: "#ffedd5",
    pillBg: "rgba(249, 115, 22, 0.16)",
    pillBorder: "rgba(249, 115, 22, 0.46)",
    eyebrow: "TEAM MILESTONE",
  },
  top_four: {
    bgTop: "#0e1f42",
    bgMid: "#091329",
    bgBot: "#040812",
    glow: "rgba(96, 165, 250, 0.34)",
    accent: "#60a5fa",
    accentSoft: "#dbeafe",
    pillBg: "rgba(96, 165, 250, 0.16)",
    pillBorder: "rgba(96, 165, 250, 0.46)",
    eyebrow: "PRIZE POOL ENTRY",
  },
  player: {
    bgTop: "#241406",
    bgMid: "#120a04",
    bgBot: "#060403",
    glow: "rgba(251, 191, 36, 0.36)",
    accent: "#fbbf24",
    accentSoft: "#fef08a",
    pillBg: "rgba(251, 191, 36, 0.16)",
    pillBorder: "rgba(251, 191, 36, 0.48)",
    eyebrow: "PLAYER ACHIEVEMENT",
  },
  maiden_over: {
    bgTop: "#07261d",
    bgMid: "#051410",
    bgBot: "#030a08",
    glow: "rgba(52, 211, 153, 0.34)",
    accent: "#34d399",
    accentSoft: "#a7f3d0",
    pillBg: "rgba(52, 211, 153, 0.16)",
    pillBorder: "rgba(52, 211, 153, 0.48)",
    eyebrow: "MATCH MILESTONE",
  },
  hat_trick: {
    bgTop: "#300918",
    bgMid: "#18060e",
    bgBot: "#080306",
    glow: "rgba(244, 63, 94, 0.38)",
    accent: "#fb7185",
    accentSoft: "#ffe4e6",
    pillBg: "rgba(244, 63, 94, 0.18)",
    pillBorder: "rgba(244, 63, 94, 0.48)",
    eyebrow: "BOWLING HAT-TRICK",
  },
  three_sixes_row: {
    bgTop: "#330d12",
    bgMid: "#1a080a",
    bgBot: "#080304",
    glow: "rgba(249, 115, 22, 0.38)",
    accent: "#fb923c",
    accentSoft: "#ffedd5",
    pillBg: "rgba(249, 115, 22, 0.18)",
    pillBorder: "rgba(249, 115, 22, 0.48)",
    eyebrow: "POWER HITTING",
  },
  three_catches: {
    bgTop: "#0d2045",
    bgMid: "#08142b",
    bgBot: "#040812",
    glow: "rgba(96, 165, 250, 0.35)",
    accent: "#60a5fa",
    accentSoft: "#dbeafe",
    pillBg: "rgba(96, 165, 250, 0.16)",
    pillBorder: "rgba(96, 165, 250, 0.46)",
    eyebrow: "FIELDING MILESTONE",
  },
  five_wickets: {
    bgTop: "#2f0917",
    bgMid: "#18060e",
    bgBot: "#080306",
    glow: "rgba(251, 113, 133, 0.36)",
    accent: "#fb7185",
    accentSoft: "#ffe4e6",
    pillBg: "rgba(251, 113, 133, 0.16)",
    pillBorder: "rgba(251, 113, 133, 0.46)",
    eyebrow: "FIVE-WICKET HAUL",
  },
};

function getTheme(themeKey) {
  return STORY_THEMES[themeKey] || STORY_THEMES.best_team_month;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  const words = String(text || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let line = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const next = `${line} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      line = next;
    } else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines;
}

/** Drop middle name(s) ("Roshan Suresh Kadam" -> "Roshan Kadam") for cleaner share cards. */
function firstLastName(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 2) return parts.join(" ");
  return `${parts[0]} ${parts[parts.length - 1]}`;
}

/** Add a cache-busting query param for cross-origin images so canvas never hits a non-CORS cached response. */
function corsSafeUrl(src) {
  const s = String(src || "").trim();
  if (!/^https?:\/\//i.test(s)) return s;
  try {
    const u = new URL(s);
    if (typeof window !== "undefined" && u.origin === window.location.origin) return s;
    if (!u.searchParams.has("cb")) u.searchParams.set("cb", "1");
    return u.toString();
  } catch {
    return s;
  }
}

function loadImage(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = corsSafeUrl(src);
  });
}

async function svgElementToImage(svgEl, pixelSize = 540) {
  if (!svgEl) return null;
  const clone = svgEl.cloneNode(true);
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", String(pixelSize));
  clone.setAttribute("height", String(pixelSize));
  clone.style.filter = "none";

  const serialized = new XMLSerializer().serializeToString(clone);
  const blob = new Blob([serialized], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  try {
    return await loadImage(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function slugifyFilename(parts) {
  return (
    parts
      .filter(Boolean)
      .join("-")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "snicko-card"
  );
}

/** Loads the crisp local Snicko PNG mark for stamping onto exported share cards & posters. */
export function loadSnickoLogo() {
  return loadImage("/snicko-logo.png");
}

/** Loads the active association branding (name, tagline, logo image) from the public API. */
export async function loadAssociationBranding() {
  try {
    const res = await publicApi.homeContent();
    const b = res && res.branding ? res.branding : {};
    const name = String(b.name || "").trim() || "Cricket Association";
    const tagline = String(b.tagline || "").trim();
    const logoImg = b.logo ? await loadImage(fileUrl(b.logo)) : null;
    return { name, tagline, logo: b.logo || null, logoImg };
  } catch {
    return { name: "Cricket Association", tagline: "", logo: null, logoImg: null };
  }
}

/** Draws an association brand pill ("[logo] ASSOCIATION NAME") centered at (cx, cy). */
export function drawAssociationHeaderPill(ctx, cx, cy, assoc, {
  height = 68,
  logoSize = 42,
  fontSize = 26,
  bg = "rgba(255,255,255,0.07)",
  border = "rgba(212,175,87,0.45)",
  color = "#ffffff",
  gap = 16,
  padX = 32,
  maxWidth = STORY_W - 160,
} = {}) {
  const label = String(assoc?.name || "CRICKET ASSOCIATION").toUpperCase();
  ctx.save();
  ctx.font = `800 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = "middle";
  const hasLogo = Boolean(assoc?.logoImg);
  let shown = label;
  const maxTextW = maxWidth - padX * 2 - (hasLogo ? logoSize + gap : 0);
  while (shown.length > 4 && ctx.measureText(shown).width > maxTextW) {
    shown = `${shown.slice(0, -2)}…`;
  }
  const textW = ctx.measureText(shown).width;
  const innerW = (hasLogo ? logoSize + gap : 0) + textW;
  const pillW = Math.min(maxWidth, innerW + padX * 2);
  const x = cx - pillW / 2;
  const y = cy - height / 2;

  roundRect(ctx, x, y, pillW, height, height / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.stroke();

  let cursorX = x + (pillW - innerW) / 2;
  if (hasLogo) {
    ctx.save();
    roundRect(ctx, cursorX, cy - logoSize / 2, logoSize, logoSize, Math.round(logoSize * 0.22));
    ctx.clip();
    ctx.drawImage(assoc.logoImg, cursorX, cy - logoSize / 2, logoSize, logoSize);
    ctx.restore();
    cursorX += logoSize + gap;
  }
  ctx.textAlign = "left";
  ctx.fillStyle = color;
  ctx.fillText(shown, cursorX, cy + 1);
  ctx.restore();
}

/** Draws a tasteful "POWERED BY [SNICKO] · snicko.in" pill centered at (cx, cy). */
export function drawSnickoFooterPill(ctx, cx, cy, logoImg, {
  height = 54,
  logoHeight = 20,
  prefix = "POWERED BY",
  domain = "snicko.in",
  bg = "rgba(7, 21, 41, 0.92)",
  border = "rgba(212, 175, 87, 0.48)",
  textColor = "rgba(255, 255, 255, 0.72)",
  domainColor = "#f0d17a",
  fontSize = 18,
  gap = 12,
  padX = 28,
} = {}) {
  ctx.save();
  ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = "middle";
  const prefixW = prefix ? ctx.measureText(prefix).width : 0;
  const domainText = domain ? `·  ${domain}` : "";
  const domainW = domainText ? ctx.measureText(domainText).width : 0;
  const logoRatio = logoImg && logoImg.height > 0 ? logoImg.width / logoImg.height : 5.46;
  const logoW = logoImg ? logoHeight * logoRatio : ctx.measureText("SNICKO").width;

  const totalInner =
    (prefix ? prefixW + gap : 0) +
    logoW +
    (domainText ? gap + domainW : 0);
  const pillW = totalInner + padX * 2;
  const x = cx - pillW / 2;
  const y = cy - height / 2;

  roundRect(ctx, x, y, pillW, height, height / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = Math.max(1.25, height * 0.032);
  ctx.stroke();

  let cursorX = x + padX;
  ctx.textAlign = "left";
  if (prefix) {
    ctx.fillStyle = textColor;
    ctx.fillText(prefix, cursorX, cy + 0.5);
    cursorX += prefixW + gap;
  }
  if (logoImg) {
    ctx.drawImage(logoImg, cursorX, cy - logoHeight / 2, logoW, logoHeight);
  } else {
    ctx.fillStyle = "#ffffff";
    ctx.fillText("SNICKO", cursorX, cy + 0.5);
  }
  cursorX += logoW;
  if (domainText) {
    cursorX += gap;
    ctx.fillStyle = domainColor;
    ctx.fillText(domainText, cursorX, cy + 0.5);
  }
  ctx.restore();
}

/**
 * Generates an Instagram Story PNG Blob (1080x1920) for an achievement badge.
 */
export async function generateAchievementStoryBlob({
  svgEl,
  themeKey = "best_team_month",
  eyebrow,
  title,
  subjectName,
  subjectSub,
  highlight,
  detail,
  footer = "SPARK CRICKET ASSOCIATION",
  avatarUrl,
}) {
  const theme = getTheme(themeKey);
  const canvas = document.createElement("canvas");
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d");

  // 1. Stadium vertical gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, STORY_H);
  bgGrad.addColorStop(0, theme.bgTop);
  bgGrad.addColorStop(0.5, theme.bgMid);
  bgGrad.addColorStop(1, theme.bgBot);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  // 2. Subtle architectural diagonal lines (static, clean sporty texture)
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  ctx.lineWidth = 2;
  for (let i = -STORY_H; i < STORY_W + STORY_H; i += 120) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i - 420, STORY_H);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Top hairline accent
  const topLine = ctx.createLinearGradient(120, 0, STORY_W - 120, 0);
  topLine.addColorStop(0, "transparent");
  topLine.addColorStop(0.5, theme.accent);
  topLine.addColorStop(1, "transparent");
  ctx.fillStyle = topLine;
  ctx.fillRect(120, 88, STORY_W - 240, 4);

  // 4. Outer subtle frame
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.09)";
  ctx.lineWidth = 2;
  roundRect(ctx, 56, 56, STORY_W - 112, STORY_H - 112, 48);
  ctx.stroke();
  ctx.restore();

  // 5. Association brand pill at top (Snicko stays cleanly at bottom)
  const [snickoLogo, assoc] = await Promise.all([loadSnickoLogo(), loadAssociationBranding()]);
  drawAssociationHeaderPill(ctx, STORY_W / 2, 170, assoc, {
    height: 68,
    logoSize: 42,
    fontSize: 26,
    bg: "rgba(255,255,255,0.07)",
    border: "rgba(212,175,87,0.45)",
    color: "#ffffff",
  });

  // 6. Eyebrow badge pill
  const label = (eyebrow || theme.eyebrow).toUpperCase();
  ctx.save();
  ctx.font = "800 26px system-ui, -apple-system, sans-serif";
  const pillW = Math.min(STORY_W - 180, ctx.measureText(label).width + 76);
  roundRect(ctx, (STORY_W - pillW) / 2, 276, pillW, 56, 28);
  ctx.fillStyle = theme.pillBg;
  ctx.fill();
  ctx.strokeStyle = theme.pillBorder;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = theme.accentSoft;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, STORY_W / 2, 305);
  ctx.restore();

  // 7. Radial spotlight halo behind crest
  const crestCenterY = 670;
  const glow = ctx.createRadialGradient(STORY_W / 2, crestCenterY, 40, STORY_W / 2, crestCenterY, 390);
  glow.addColorStop(0, theme.glow);
  glow.addColorStop(0.55, theme.glow.replace(/[\d.]+\)$/, "0.10)"));
  glow.addColorStop(1, "transparent");
  ctx.fillStyle = glow;
  ctx.fillRect(0, crestCenterY - 400, STORY_W, 800);

  // Subtle geometric halo rings
  ctx.save();
  ctx.strokeStyle = theme.pillBorder;
  ctx.globalAlpha = 0.35;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(STORY_W / 2, crestCenterY, 290, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.16;
  ctx.beginPath();
  ctx.arc(STORY_W / 2, crestCenterY, 336, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 8. Rasterized bespoke SVG crest
  const crestImg = await svgElementToImage(svgEl, 520);
  if (crestImg) {
    ctx.drawImage(crestImg, (STORY_W - 500) / 2, crestCenterY - 250, 500, 500);
  }

  // 9. Bold achievement title
  let y = 1045;
  ctx.save();
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = "900 78px system-ui, -apple-system, sans-serif";
  const titleLines = wrapText(ctx, String(title || "").toUpperCase(), STORY_W - 140).slice(0, 2);
  for (const line of titleLines) {
    ctx.fillText(line, STORY_W / 2, y);
    y += 88;
  }
  ctx.restore();

  // Accent divider
  y += 14;
  ctx.fillStyle = theme.accent;
  roundRect(ctx, (STORY_W - 130) / 2, y, 130, 6, 3);
  ctx.fill();
  y += 52;

  // 10. Optional avatar (team logo or player photo) + Subject name
  const resolvedAvatar = avatarUrl ? fileUrl(avatarUrl) : null;
  const avatarImg = resolvedAvatar ? await loadImage(resolvedAvatar) : null;
  if (avatarImg) {
    try {
      const avSize = 112;
      const cx = STORY_W / 2;
      const cy = y + avSize / 2;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, avSize / 2 + 5, 0, Math.PI * 2);
      ctx.fillStyle = theme.accent;
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, cy, avSize / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(avatarImg, cx - avSize / 2, cy - avSize / 2, avSize, avSize);
      ctx.restore();
      y += avSize + 28;
    } catch {
      // Ignore tainted canvas / image errors safely
    }
  }

  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = theme.accentSoft;
  ctx.font = "800 50px system-ui, -apple-system, sans-serif";
  const subLines = wrapText(ctx, subjectName || "", STORY_W - 150).slice(0, 2);
  for (const line of subLines) {
    ctx.fillText(line, STORY_W / 2, y);
    y += 60;
  }

  if (subjectSub) {
    y += 6;
    ctx.fillStyle = "rgba(255,255,255,0.68)";
    ctx.font = "600 32px system-ui, -apple-system, sans-serif";
    ctx.fillText(subjectSub, STORY_W / 2, y);
    y += 50;
  }
  ctx.restore();

  // 11. Highlight & detail capsule
  if (highlight || detail) {
    y += 28;
    const boxW = STORY_W - 180;
    const boxX = 90;
    ctx.save();
    ctx.font = "700 30px system-ui, -apple-system, sans-serif";
    const detailLines = detail ? wrapText(ctx, detail, boxW - 72).slice(0, 2) : [];
    const boxH = 56 + (highlight ? 56 : 0) + detailLines.length * 42;
    roundRect(ctx, boxX, y, boxW, boxH, 28);
    ctx.fillStyle = "rgba(255,255,255,0.06)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();

    let innerY = y + 28;
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    if (highlight) {
      ctx.fillStyle = theme.accent;
      ctx.font = "800 38px system-ui, -apple-system, sans-serif";
      ctx.fillText(highlight, STORY_W / 2, innerY);
      innerY += 54;
    }
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.font = "600 28px system-ui, -apple-system, sans-serif";
    for (const dl of detailLines) {
      ctx.fillText(dl, STORY_W / 2, innerY);
      innerY += 42;
    }
    ctx.restore();
  }

  // 12. Footer with Snicko stamp
  ctx.save();
  const botLine = ctx.createLinearGradient(220, 0, STORY_W - 220, 0);
  botLine.addColorStop(0, "transparent");
  botLine.addColorStop(0.5, "rgba(255,255,255,0.22)");
  botLine.addColorStop(1, "transparent");
  ctx.fillStyle = botLine;
  ctx.fillRect(220, STORY_H - 188, STORY_W - 440, 2);
  ctx.restore();

  drawSnickoFooterPill(ctx, STORY_W / 2, STORY_H - 126, snickoLogo, {
    height: 60,
    logoHeight: 22,
    prefix: "POWERED BY",
    domain: "snicko.in",
    bg: "rgba(255,255,255,0.06)",
    border: "rgba(212,175,87,0.42)",
    fontSize: 19,
    gap: 14,
    padX: 30,
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not create story image"));
    }, "image/png");
  });
}

export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Uses the native Web Share API with the PNG file when supported (opens Instagram, WhatsApp, etc. on phones).
 * Note: browsers disable navigator.share on plain http:// LAN IPs (only https:// or localhost is a secure context).
 * Otherwise downloads the PNG and returns the exact reason so the UI can explain clearly.
 */
export async function shareOrDownloadStory({ blob, filename, title, text }) {
  const isSecure = typeof window === "undefined" ? true : window.isSecureContext;
  const hasShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const file = new File([blob], filename, { type: "image/png" });

  if (hasShare && isSecure) {
    // 1. Try full payload (files + title + text) when supported
    const canShareFiles = typeof navigator.canShare !== "function" || navigator.canShare({ files: [file] });
    if (canShareFiles) {
      try {
        await navigator.share({ files: [file], title, text });
        return { method: "shared" };
      } catch (err) {
        if (err && err.name === "AbortError") {
          return { method: "cancelled" };
        }
        // Some mobile browsers fail when text/title are passed alongside files: retry files-only
        try {
          await navigator.share({ files: [file] });
          return { method: "shared" };
        } catch (err2) {
          if (err2 && err2.name === "AbortError") {
            return { method: "cancelled" };
          }
        }
      }
    }
  }

  downloadBlob(blob, filename);
  return { method: !isSecure ? "insecure" : "downloaded" };
}

const DISPLAY_FONT = `"Barlow Condensed", "Impact", "Arial Narrow", system-ui, sans-serif`;
const SANS_FONT = `"Plus Jakarta Sans", "Inter", system-ui, -apple-system, sans-serif`;

const CATEGORY_HYPE = {
  best_batsman: "UNSTOPPABLE WITH THE BAT",
  best_bowler: "LETHAL WITH THE BALL",
  best_allrounder: "TRUE MATCH WINNER",
  best_fielder: "ELECTRIC IN THE FIELD",
  best_team: "CHAMPIONS OF THE MONTH",
};

/** Ensure web fonts (Barlow Condensed / Plus Jakarta Sans) are loaded before painting Canvas text. */
async function waitFonts() {
  try {
    if (typeof document !== "undefined" && document.fonts && document.fonts.ready) {
      await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]);
    }
  } catch {}
}

/** Paint a dramatic EA-Sports / IPL-style stadium atmosphere backdrop for 1080x1920 Stories. */
function drawStadiumAtmosphere(ctx, { isGold = false, ghostWord = "STAR" } = {}) {
  // 1. Deep base gradient
  const bg = ctx.createLinearGradient(0, 0, 0, STORY_H);
  if (isGold) {
    bg.addColorStop(0, "#1c1207");
    bg.addColorStop(0.32, "#0c0e1c");
    bg.addColorStop(0.72, "#070b17");
    bg.addColorStop(1, "#03050a");
  } else {
    bg.addColorStop(0, "#10284c");
    bg.addColorStop(0.35, "#091830");
    bg.addColorStop(0.75, "#050d1d");
    bg.addColorStop(1, "#02050c");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  // 2. Twin diagonal stadium floodlight beams
  ctx.save();
  const beamL = ctx.createLinearGradient(0, 0, STORY_W * 0.65, STORY_H * 0.65);
  beamL.addColorStop(0, isGold ? "rgba(253, 224, 71, 0.22)" : "rgba(125, 185, 255, 0.2)");
  beamL.addColorStop(0.6, isGold ? "rgba(217, 119, 6, 0.05)" : "rgba(56, 114, 196, 0.04)");
  beamL.addColorStop(1, "transparent");
  ctx.fillStyle = beamL;
  ctx.beginPath();
  ctx.moveTo(-60, 0);
  ctx.lineTo(280, 0);
  ctx.lineTo(780, 1180);
  ctx.lineTo(180, 1180);
  ctx.closePath();
  ctx.fill();

  const beamR = ctx.createLinearGradient(STORY_W, 0, STORY_W * 0.35, STORY_H * 0.65);
  beamR.addColorStop(0, isGold ? "rgba(251, 191, 36, 0.2)" : "rgba(147, 197, 253, 0.16)");
  beamR.addColorStop(0.6, isGold ? "rgba(217, 119, 6, 0.04)" : "rgba(56, 114, 196, 0.04)");
  beamR.addColorStop(1, "transparent");
  ctx.fillStyle = beamR;
  ctx.beginPath();
  ctx.moveTo(STORY_W + 60, 0);
  ctx.lineTo(STORY_W - 280, 0);
  ctx.lineTo(300, 1180);
  ctx.lineTo(900, 1180);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3. Central sunburst radial rays behind the card
  ctx.save();
  ctx.translate(STORY_W / 2, STORY_H * 0.48);
  const rayCount = 24;
  for (let i = 0; i < rayCount; i++) {
    ctx.rotate((Math.PI * 2) / rayCount);
    const rg = ctx.createLinearGradient(0, 0, 0, -900);
    rg.addColorStop(0, isGold ? "rgba(253, 224, 71, 0.09)" : "rgba(147, 197, 253, 0.06)");
    rg.addColorStop(0.7, "transparent");
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(18, 0);
    ctx.lineTo(68, -900);
    ctx.lineTo(-68, -900);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 4. Giant ghost sports watermark rows tilted diagonally
  ctx.save();
  ctx.translate(STORY_W / 2, STORY_H * 0.5);
  ctx.rotate(-0.18);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 280px ${DISPLAY_FONT}`;
  ctx.fillStyle = isGold ? "rgba(253, 224, 71, 0.04)" : "rgba(255, 255, 255, 0.03)";
  ctx.fillText(ghostWord, 0, -480);
  ctx.fillText(ghostWord, 0, 0);
  ctx.fillText(ghostWord, 0, 480);
  ctx.restore();

  // 5. Crisp diagonal speed slashes (subtle sports poster energy)
  ctx.save();
  ctx.strokeStyle = isGold ? "rgba(253, 224, 71, 0.16)" : "rgba(147, 197, 253, 0.12)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-40, 440);
  ctx.lineTo(160, 260);
  ctx.moveTo(STORY_W - 180, 1480);
  ctx.lineTo(STORY_W + 40, 1290);
  ctx.stroke();

  ctx.strokeStyle = isGold ? "rgba(253, 224, 71, 0.09)" : "rgba(255, 255, 255, 0.07)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(STORY_W - 220, 340);
  ctx.lineTo(STORY_W + 40, 120);
  ctx.moveTo(-40, 1520);
  ctx.lineTo(220, 1290);
  ctx.stroke();
  ctx.restore();

  // 6. Central glow aura
  const halo = ctx.createRadialGradient(STORY_W / 2, STORY_H * 0.49, 40, STORY_W / 2, STORY_H * 0.49, 640);
  halo.addColorStop(0, isGold ? "rgba(245, 158, 11, 0.42)" : "rgba(37, 99, 235, 0.28)");
  halo.addColorStop(0.55, isGold ? "rgba(180, 83, 9, 0.12)" : "rgba(15, 52, 96, 0.1)");
  halo.addColorStop(1, "transparent");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, STORY_W, STORY_H);

  // 7. Subtle gold/white bokeh light specks (deterministic positions — zero jitter)
  const sparks = [
    [118, 290, 4, 0.55], [964, 310, 5, 0.5], [88, 720, 3, 0.4], [988, 690, 4, 0.45],
    [146, 1180, 5, 0.45], [940, 1240, 3, 0.4], [210, 1510, 3, 0.35], [870, 1480, 4, 0.42],
    [320, 210, 3, 0.5], [760, 195, 3, 0.45], [105, 960, 4, 0.32], [972, 980, 5, 0.38],
    [250, 420, 2.5, 0.6], [835, 410, 2.5, 0.6], [190, 1340, 2.5, 0.5], [900, 1360, 2.5, 0.5],
  ];
  for (const [sx, sy, sr, op] of sparks) {
    const sg = ctx.createRadialGradient(sx, sy, 0, sx, sy, sr * 3.2);
    sg.addColorStop(0, isGold ? `rgba(255, 244, 196, ${op})` : `rgba(219, 234, 254, ${op})`);
    sg.addColorStop(1, "transparent");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, sr * 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Draw metallic gradient text nicely centered. */
function drawMetallicTitle(ctx, text, x, y, font, isGold) {
  ctx.save();
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = isGold ? "rgba(217, 119, 6, 0.45)" : "rgba(0, 0, 0, 0.55)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 6;
  const g = ctx.createLinearGradient(0, y - 48, 0, y + 48);
  if (isGold) {
    g.addColorStop(0, "#fffdf0");
    g.addColorStop(0.45, "#fde68a");
    g.addColorStop(1, "#d97706");
  } else {
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.65, "#e2e8f0");
    g.addColorStop(1, "#94a3b8");
  }
  ctx.fillStyle = g;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/**
 * Generates an Instagram-ready 1080x1920 (9:16) EA-Sports-style Player Card Story PNG.
 * (Web page display stays untouched — this affects only downloaded/shared Story images.)
 */
export async function generatePlayerCardStoryBlob({
  name,
  teamName,
  teamLogoUrl,
  photoUrl,
  roleLine,
  jerseyNumber,
  stats = [],
  isStar = false,
  starLabel = "",
  rankLabel = "",
}) {
  await waitFonts();
  const canvas = document.createElement("canvas");
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d");

  const ghost = jerseyNumber != null ? `#${jerseyNumber}` : "PRO";
  drawStadiumAtmosphere(ctx, { isGold: isStar, ghostWord: ghost });

  // Load images safely
  const [photoImg, logoImg, assoc] = await Promise.all([
    photoUrl ? loadImage(fileUrl(photoUrl)) : Promise.resolve(null),
    teamLogoUrl ? loadImage(fileUrl(teamLogoUrl)) : Promise.resolve(null),
    loadAssociationBranding(),
  ]);

  // Dynamic sporty diagonal speed-slashes behind the card
  ctx.save();
  ctx.translate(STORY_W / 2, 860);
  ctx.rotate((-18 * Math.PI) / 180);
  const slashColor = isStar ? "rgba(212,175,87,0.12)" : "rgba(59,130,246,0.14)";
  const slashAccent = isStar ? "rgba(253,224,71,0.18)" : "rgba(212,175,87,0.15)";
  ctx.fillStyle = slashColor;
  ctx.fillRect(-900, -520, 1800, 96);
  ctx.fillRect(-900, -390, 1800, 26);
  ctx.fillStyle = slashAccent;
  ctx.fillRect(-900, 340, 1800, 22);
  ctx.fillStyle = slashColor;
  ctx.fillRect(-900, 386, 1800, 110);
  ctx.restore();

  // Prominent association logo + name lockup at top
  drawAssociationHeaderPill(ctx, STORY_W / 2, 84, assoc, {
    height: 84,
    logoSize: 56,
    fontSize: 33,
    bg: "rgba(6,19,38,0.78)",
    border: isStar ? "rgba(243,212,120,0.68)" : "rgba(212,175,87,0.58)",
    color: "#ffffff",
    gap: 18,
    padX: 36,
    maxWidth: STORY_W - 100,
  });

  // Eyebrow + Athletic Metallic Title
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = isStar ? "#f3d478" : "#93c5fd";
  ctx.font = `800 22px ${SANS_FONT}`;
  ctx.fillText(isStar ? "★  OFFICIAL HONOUR  ★" : "⚡  OFFICIAL PLAYER SPOTLIGHT  ⚡", STORY_W / 2, 158);
  ctx.restore();

  drawMetallicTitle(
    ctx,
    isStar ? `STAR OF ${String(starLabel || "THE MONTH").toUpperCase()}` : "PLAYER CARD",
    STORY_W / 2,
    218,
    `900 84px ${DISPLAY_FONT}`,
    isStar
  );

  // Sporty tapered accent bar under headline
  const topDiv = ctx.createLinearGradient(220, 0, STORY_W - 220, 0);
  topDiv.addColorStop(0, "transparent");
  topDiv.addColorStop(0.25, isStar ? "#d4af57" : "#3b82f6");
  topDiv.addColorStop(0.5, isStar ? "#fef08a" : "#d4af57");
  topDiv.addColorStop(0.75, isStar ? "#d4af57" : "#3b82f6");
  topDiv.addColorStop(1, "transparent");
  ctx.fillStyle = topDiv;
  ctx.fillRect(220, 270, STORY_W - 440, 4);

  // Beveled Trading Card
  const cardW = 796;
  const cardH = 1136;
  const cx = (STORY_W - cardW) / 2;
  const cy = 312;
  const bevel = 48;

  const traceBevel = (x, y, w, h, b) => {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + w - b, y);
    ctx.lineTo(x + w, y + b);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x + b, y + h);
    ctx.lineTo(x, y + h - b);
    ctx.closePath();
  };

  // Outer card frame shadow + metallic rim
  ctx.save();
  ctx.shadowColor = isStar ? "rgba(217, 119, 6, 0.52)" : "rgba(37, 99, 235, 0.4)";
  ctx.shadowBlur = 78;
  ctx.shadowOffsetY = 24;
  const rim = ctx.createLinearGradient(cx, cy, cx + cardW, cy + cardH);
  if (isStar) {
    rim.addColorStop(0, "#fff8d6");
    rim.addColorStop(0.35, "#f59e0b");
    rim.addColorStop(0.65, "#92400e");
    rim.addColorStop(1, "#fde68a");
  } else {
    rim.addColorStop(0, "#e2e8f0");
    rim.addColorStop(0.45, "#60a5fa");
    rim.addColorStop(1, "#1e3a5f");
  }
  traceBevel(cx, cy, cardW, cardH, bevel);
  ctx.fillStyle = rim;
  ctx.fill();
  ctx.restore();

  // Dark inner gap border
  traceBevel(cx + 8, cy + 8, cardW - 16, cardH - 16, bevel - 4);
  ctx.fillStyle = "#061020";
  ctx.fill();

  const ix = cx + 14;
  const iy = cy + 14;
  const iw = cardW - 28;
  const ih = cardH - 28;

  ctx.save();
  traceBevel(ix, iy, iw, ih, bevel - 8);
  ctx.clip();

  const innerBg = ctx.createLinearGradient(ix, iy, ix, iy + ih);
  innerBg.addColorStop(0, isStar ? "#1d2a47" : "#122a4d");
  innerBg.addColorStop(0.6, "#09182e");
  innerBg.addColorStop(1, "#040a16");
  ctx.fillStyle = innerBg;
  ctx.fillRect(ix, iy, iw, ih);

  // Portrait occupying upper 72% (top-aligned)
  const photoH = Math.round(ih * 0.72);
  if (photoImg) {
    const scale = Math.max(iw / photoImg.width, photoH / photoImg.height);
    const dw = photoImg.width * scale;
    const dh = photoImg.height * scale;
    ctx.drawImage(photoImg, ix + (iw - dw) / 2, iy, dw, dh);
  } else {
    ctx.fillStyle = "#0b1f3a";
    ctx.fillRect(ix, iy, iw, photoH);
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.font = `900 210px ${DISPLAY_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const init = String(firstLastName(name) || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("");
    ctx.fillText(init || "?", ix + iw / 2, iy + photoH / 2);
  }

  // Diagonal glossy light sheen across portrait corner
  ctx.save();
  const sheen = ctx.createLinearGradient(ix, iy, ix + iw * 0.75, iy + photoH * 0.65);
  sheen.addColorStop(0, "rgba(255,255,255,0.16)");
  sheen.addColorStop(0.32, "rgba(255,255,255,0.03)");
  sheen.addColorStop(0.5, "transparent");
  ctx.fillStyle = sheen;
  ctx.fillRect(ix, iy, iw, photoH);
  ctx.restore();

  // Top & bottom scrims
  const topFade = ctx.createLinearGradient(0, iy, 0, iy + 180);
  topFade.addColorStop(0, "rgba(4, 10, 20, 0.88)");
  topFade.addColorStop(1, "transparent");
  ctx.fillStyle = topFade;
  ctx.fillRect(ix, iy, iw, 180);

  const botFade = ctx.createLinearGradient(0, iy + photoH - 290, 0, iy + photoH + 20);
  botFade.addColorStop(0, "transparent");
  botFade.addColorStop(0.75, "rgba(5, 13, 26, 0.94)");
  botFade.addColorStop(1, "#050d1a");
  ctx.fillStyle = botFade;
  ctx.fillRect(ix, iy + photoH - 290, iw, 320);

  // Lower solid deck with subtle diagonal sport lines
  ctx.fillStyle = "#050d1a";
  ctx.fillRect(ix, iy + photoH, iw, ih - photoH);
  ctx.save();
  ctx.strokeStyle = "rgba(255,255,255,0.03)";
  ctx.lineWidth = 10;
  for (let lx = ix - 220; lx < ix + iw + 220; lx += 44) {
    ctx.beginPath();
    ctx.moveTo(lx, iy + photoH);
    ctx.lineTo(lx + 180, iy + ih);
    ctx.stroke();
  }
  ctx.restore();

  // Giant faint jersey watermark behind nameplate
  if (jerseyNumber != null) {
    ctx.save();
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.font = `900 186px ${DISPLAY_FONT}`;
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.fillText(`#${jerseyNumber}`, ix + iw - 24, iy + photoH - 6);
    ctx.restore();
  }

  // Sporty angled accent stripe at top-left of card
  ctx.save();
  ctx.fillStyle = isStar ? "#f59e0b" : "#d4af57";
  ctx.fillRect(ix, iy, 12, 130);
  ctx.restore();

  // Top club header: Team logo + short Team Name (e.g. "BCC KELGHAR") + sporty jersey badge
  const headerY = iy + 36;
  const shortClub = shortTeamName(teamName || "SPARK CLUB") || "SPARK CLUB";
  let textLeftX = ix + 44;
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(ix + 82, headerY + 38, 40, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = isStar ? "#f3d478" : "#d4af57";
    ctx.stroke();
    ctx.clip();
    const lScale = Math.max(80 / logoImg.width, 80 / logoImg.height);
    const lw = logoImg.width * lScale;
    const lh = logoImg.height * lScale;
    ctx.drawImage(logoImg, ix + 82 - lw / 2, headerY + 38 - lh / 2, lw, lh);
    ctx.restore();
    textLeftX = ix + 140;
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 38px ${DISPLAY_FONT}`;
  const maxClubW = jerseyNumber != null ? iw - (textLeftX - ix) - 180 : iw - (textLeftX - ix) - 52;
  let clubTxt = String(shortClub).toUpperCase();
  while (clubTxt.length > 4 && ctx.measureText(clubTxt).width > maxClubW) {
    clubTxt = `${clubTxt.slice(0, -2)}…`;
  }
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.65)";
  ctx.shadowBlur = 10;
  ctx.fillText(clubTxt, textLeftX, headerY + 38);
  ctx.restore();

  if (jerseyNumber != null) {
    ctx.save();
    const jbW = 112;
    const jbH = 66;
    const jbX = ix + iw - jbW - 44;
    const jbY = headerY + 5;
    roundRect(ctx, jbX, jbY, jbW, jbH, 14);
    ctx.fillStyle = isStar ? "rgba(245,158,11,0.22)" : "rgba(6,19,38,0.82)";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isStar ? "#f3d478" : "#d4af57";
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.fillStyle = isStar ? "#fde68a" : "#ffffff";
    ctx.font = `900 44px ${DISPLAY_FONT}`;
    ctx.fillText(`#${jerseyNumber}`, jbX + jbW / 2, jbY + jbH / 2 + 2);
    ctx.restore();
  }

  // Nameplate + athletic role pill
  const nameY = iy + photoH + 14;
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = "rgba(0,0,0,0.5)";
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#ffffff";
  ctx.font = `900 92px ${DISPLAY_FONT}`;
  let pName = String(firstLastName(name) || "PLAYER").toUpperCase();
  while (pName.length > 4 && ctx.measureText(pName).width > iw - 64) {
    pName = `${pName.slice(0, -2)}…`;
  }
  ctx.fillText(pName, ix + iw / 2, nameY);
  ctx.restore();

  if (roleLine) {
    const roleTxt = String(roleLine).toUpperCase();
    ctx.save();
    ctx.font = `800 21px ${SANS_FONT}`;
    const rw = Math.min(iw - 100, ctx.measureText(roleTxt).width + 48);
    const rh = 40;
    const rx = ix + iw / 2 - rw / 2;
    const ry = nameY + 58;
    roundRect(ctx, rx, ry, rw, rh, 20);
    ctx.fillStyle = isStar ? "rgba(245,158,11,0.18)" : "rgba(37,99,235,0.22)";
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = isStar ? "rgba(243,212,120,0.6)" : "rgba(147,197,253,0.45)";
    ctx.stroke();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = isStar ? "#fde68a" : "#bfdbfe";
    ctx.fillText(roleTxt, ix + iw / 2, ry + rh / 2 + 1);
    ctx.restore();
  }

  // Sporty 4-tile stat strip (beveled glass cards with top accent bar)
  const visibleStats = stats.slice(0, 4);
  if (visibleStats.length > 0) {
    const gap = 14;
    const padX = 26;
    const tileW = (iw - padX * 2 - gap * (visibleStats.length - 1)) / visibleStats.length;
    const tileH = 128;
    const tileY = iy + ih - tileH - 28;
    visibleStats.forEach((s, idx) => {
      const tx = ix + padX + idx * (tileW + gap);
      const isHot = Boolean(s.highlight || (isStar && idx === 3) || idx === 0);
      ctx.save();
      roundRect(ctx, tx, tileY, tileW, tileH, 16);
      const tileBg = ctx.createLinearGradient(tx, tileY, tx, tileY + tileH);
      tileBg.addColorStop(0, isHot ? "rgba(212,175,87,0.16)" : "rgba(255,255,255,0.08)");
      tileBg.addColorStop(1, "rgba(15,23,42,0.75)");
      ctx.fillStyle = tileBg;
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = isHot ? "rgba(212,175,87,0.5)" : "rgba(148,163,184,0.22)";
      ctx.stroke();

      // Top accent strip
      roundRect(ctx, tx + 18, tileY, tileW - 36, 4, 2);
      ctx.fillStyle = isHot ? "#d4af57" : "#3b82f6";
      ctx.fill();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = isHot ? "#fde68a" : "#ffffff";
      ctx.font = `900 58px ${DISPLAY_FONT}`;
      ctx.fillText(String(s.value ?? "—"), tx + tileW / 2, tileY + 52);
      ctx.fillStyle = "rgba(203,213,225,0.88)";
      ctx.font = `800 17px ${SANS_FONT}`;
      ctx.fillText(String(s.label).toUpperCase(), tx + tileW / 2, tileY + 98);
      ctx.restore();
    });
  }

  ctx.restore(); // end inner card clip

  // Floating athletic Rank pill above top-left corner of card
  if (rankLabel) {
    ctx.save();
    const rkTxt = `RANKED ${String(rankLabel).toUpperCase()}`;
    ctx.font = `900 22px ${DISPLAY_FONT}`;
    const rkw = ctx.measureText(rkTxt).width + 44;
    const rkh = 44;
    const rkx = cx + 22;
    const rky = cy - rkh / 2 + 4;
    roundRect(ctx, rkx, rky, rkw, rkh, 22);
    ctx.fillStyle = "#d4af57";
    ctx.fill();
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = 12;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#061326";
    ctx.fillText(rkTxt, rkx + rkw / 2, rky + rkh / 2 + 1);
    ctx.restore();
  }

  // Bottom Hype Tagline + Official Association Lockup
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = isStar ? "#fde68a" : "#bfdbfe";
  ctx.font = `800 30px ${DISPLAY_FONT}`;
  ctx.fillText(
    rankLabel ? `RANKED ${String(rankLabel).toUpperCase()}  ·  PROUD TO REPRESENT` : "PROUD TO REPRESENT THE CLUB",
    STORY_W / 2,
    1542
  );

  // Sleek Snicko footer pill
  ctx.restore();
  const snickoLogoPlayer = await loadSnickoLogo();
  drawSnickoFooterPill(ctx, STORY_W / 2, 1646, snickoLogoPlayer, {
    height: 58,
    logoHeight: 21,
    prefix: "POWERED BY",
    domain: "snicko.in",
    bg: "rgba(255,255,255,0.06)",
    border: isStar ? "rgba(212,175,87,0.48)" : "rgba(255,255,255,0.22)",
    fontSize: 19,
    gap: 14,
    padX: 30,
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not create player story card"));
    }, "image/png");
  });
}

const MONTHLY_SHIELD_PTS = [
  [0.5, 0],
  [0.69, 0.035],
  [0.9, 0.05],
  [0.98, 0.105],
  [0.98, 0.83],
  [0.88, 0.91],
  [0.66, 0.955],
  [0.5, 1],
  [0.34, 0.955],
  [0.12, 0.91],
  [0.02, 0.83],
  [0.02, 0.105],
  [0.1, 0.05],
  [0.31, 0.035],
];

const MONTHLY_SHORT = {
  best_batsman: { label: "BEST BATSMAN", short: "BAT" },
  best_bowler: { label: "BEST BOWLER", short: "BWL" },
  best_allrounder: { label: "BEST ALL-ROUNDER", short: "AR" },
  best_fielder: { label: "BEST FIELDER", short: "FLD" },
  best_team: { label: "BEST TEAM", short: "TEAM" },
};

function parseStatChunks(statLine = "") {
  return String(statLine || "")
    .split("·")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((chunk) => {
      const labelFirst = /^([A-Za-z]+)\s+([\d.+%]+.*)$/.exec(chunk);
      if (labelFirst) return { label: labelFirst[1].toUpperCase(), val: labelFirst[2] };
      const valFirst = /^([\d.+%]+)\s+(.+)$/.exec(chunk);
      if (valFirst) return { val: valFirst[1], label: valFirst[2].toUpperCase() };
      const sixes = /^(\d+)[x×](\d+)$/i.exec(chunk);
      if (sixes) return { val: sixes[1], label: `${sixes[2]}S` };
      return { val: chunk, label: "" };
    });
}

function traceShield(ctx, x, y, w, h) {
  ctx.beginPath();
  MONTHLY_SHIELD_PTS.forEach(([px, py], i) => {
    if (i === 0) ctx.moveTo(x + w * px, y + h * py);
    else ctx.lineTo(x + w * px, y + h * py);
  });
  ctx.closePath();
}

/**
 * Generates a hype, EA-Sports / Champions-League-style 1080x1920 (9:16) Instagram Story PNG
 * featuring the notched Gold/Ember MonthlySpecialCard shield design.
 * (Web page card remains untouched — this applies only to downloaded/shared Story images.)
 */
export async function generateMonthlyCardStoryBlob(card) {
  await waitFonts();
  const canvas = document.createElement("canvas");
  canvas.width = STORY_W;
  canvas.height = STORY_H;
  const ctx = canvas.getContext("2d");

  const meta = MONTHLY_SHORT[card?.category] || MONTHLY_SHORT.best_allrounder;
  const hypeLine = CATEGORY_HYPE[card?.category] || "TOP PERFORMER OF THE MONTH";
  const isTeamCard = Boolean(card?.isTeam || card?.category === "best_team");
  const rawName = card?.playerName || card?.teamName || "MONTHLY STAR";
  const playerName = isTeamCard ? shortTeamName(rawName) || rawName : firstLastName(rawName) || rawName;
  const teamName = card?.teamName || "";
  const year = String(card?.seasonYear || new Date().getFullYear());
  const shortYear = year.slice(-2);
  const monthFull = String(card?.monthLabel || card?.monthShort || "").toUpperCase();
  const monthCode = String(card?.monthShort || card?.monthLabel || "").slice(0, 3).toUpperCase();
  const statCells = parseStatChunks(card?.statLine);

  // 1. Dramatic stadium spotlights + sunburst rays + bokeh + ghost wordmark
  drawStadiumAtmosphere(ctx, { isGold: true, ghostWord: meta.short === "TEAM" ? "CHAMP" : "STAR" });

  const [photoImg, logoImg, assoc] = await Promise.all([
    card?.photo ? loadImage(fileUrl(card.photo)) : Promise.resolve(null),
    card?.teamLogo ? loadImage(fileUrl(card.teamLogo)) : Promise.resolve(null),
    loadAssociationBranding(),
  ]);

  // 2. Association line + Hero Congratulations Lockup
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255,255,255,0.76)";
  ctx.font = `700 21px ${SANS_FONT}`;
  ctx.fillText(String(assoc.name || "CRICKET ASSOCIATION").toUpperCase(), STORY_W / 2, 72);
  ctx.fillStyle = "#fde68a";
  ctx.font = `800 25px ${SANS_FONT}`;
  ctx.fillText("★   CONGRATULATIONS   ★", STORY_W / 2, 116);
  ctx.restore();

  const awardHeadline = card?.categoryLabel ? String(card.categoryLabel).toUpperCase() : meta.label;
  drawMetallicTitle(ctx, awardHeadline, STORY_W / 2, 186, `900 88px ${DISPLAY_FONT}`, true);

  // Month stamp bar under title
  const mText = monthFull ? `${monthFull}${monthFull.includes(year) ? "" : ` ${year}`}` : `SEASON ${year}`;
  ctx.save();
  ctx.font = `800 22px ${SANS_FONT}`;
  const mw = ctx.measureText(mText).width + 58;
  ctx.fillStyle = "rgba(212, 175, 87, 0.16)";
  ctx.strokeStyle = "rgba(243, 212, 120, 0.55)";
  ctx.lineWidth = 2;
  roundRect(ctx, STORY_W / 2 - mw / 2, 240, mw, 46, 23);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fef3c7";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(mText, STORY_W / 2, 264);
  ctx.restore();

  // 3. Elevated Notched Gold/Ember Shield Card
  const cardW = 804;
  const cardH = Math.round(cardW * (4.35 / 3)); // exact aspect-[3/4.35] = 1166
  const cx = (STORY_W - cardW) / 2;
  const cy = 324;

  // Double outer prestige halo + shadow
  ctx.save();
  ctx.strokeStyle = "rgba(253, 224, 71, 0.22)";
  ctx.lineWidth = 3;
  traceShield(ctx, cx - 18, cy - 18, cardW + 36, cardH + 36);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.shadowColor = "rgba(245, 158, 11, 0.58)";
  ctx.shadowBlur = 84;
  ctx.shadowOffsetY = 26;
  const rim = ctx.createLinearGradient(cx, cy, cx + cardW, cy + cardH);
  rim.addColorStop(0, "#fffbe6");
  rim.addColorStop(0.28, "#f59e0b");
  rim.addColorStop(0.52, "#92400e");
  rim.addColorStop(0.76, "#fde68a");
  rim.addColorStop(1, "#b45309");
  traceShield(ctx, cx, cy, cardW, cardH);
  ctx.fillStyle = rim;
  ctx.fill();
  ctx.restore();

  // Dark contrast inlay
  const p1 = 11;
  traceShield(ctx, cx + p1, cy + p1, cardW - p1 * 2, cardH - p1 * 2);
  ctx.fillStyle = "#2b1603";
  ctx.fill();

  // Inner face
  const p2 = 17;
  const fx = cx + p2;
  const fy = cy + p2;
  const fw = cardW - p2 * 2;
  const fh = cardH - p2 * 2;

  ctx.save();
  traceShield(ctx, fx, fy, fw, fh);
  ctx.clip();

  const face = ctx.createRadialGradient(fx + fw / 2, fy + fh * 0.25, 40, fx + fw / 2, fy + fh * 0.45, fh * 0.65);
  face.addColorStop(0, "#d97706");
  face.addColorStop(0.65, "#78350f");
  face.addColorStop(1, "#3d1803");
  ctx.fillStyle = face;
  ctx.fillRect(fx, fy, fw, fh);

  // Portrait arena (top 56%)
  const photoH = Math.round(fh * 0.56);
  if (photoImg) {
    const scale = Math.max(fw / photoImg.width, photoH / photoImg.height);
    const dw = photoImg.width * scale;
    const dh = photoImg.height * scale;
    ctx.drawImage(photoImg, fx + (fw - dw) / 2, fy, dw, dh);
  } else {
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fillRect(fx, fy, fw, photoH);
    ctx.fillStyle = "rgba(255,251,235,0.4)";
    ctx.font = `900 200px ${DISPLAY_FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const init = String(playerName).trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() || "").join("");
    ctx.fillText(init || "?", fx + fw / 2, fy + photoH / 2);
  }

  // Glossy diagonal light sheen across portrait
  const sheen = ctx.createLinearGradient(fx, fy, fx + fw * 0.72, fy + photoH * 0.7);
  sheen.addColorStop(0, "rgba(255,251,220,0.2)");
  sheen.addColorStop(0.32, "rgba(255,251,220,0.03)");
  sheen.addColorStop(0.5, "transparent");
  ctx.fillStyle = sheen;
  ctx.fillRect(fx, fy, fw, photoH);

  // Top & bottom portrait fades
  const topV = ctx.createLinearGradient(0, fy, 0, fy + 160);
  topV.addColorStop(0, "rgba(0,0,0,0.62)");
  topV.addColorStop(1, "transparent");
  ctx.fillStyle = topV;
  ctx.fillRect(fx, fy, fw, 160);

  const botV = ctx.createLinearGradient(0, fy + photoH - 220, 0, fy + photoH + 10);
  botV.addColorStop(0, "transparent");
  botV.addColorStop(0.95, "rgba(69, 26, 3, 0.94)");
  botV.addColorStop(1, "rgba(69, 26, 3, 0.98)");
  ctx.fillStyle = botV;
  ctx.fillRect(fx, fy + photoH - 220, fw, 240);

  // Lower metallic ember deck
  const deck = ctx.createLinearGradient(0, fy + photoH, 0, fy + fh);
  deck.addColorStop(0, "rgba(69, 26, 3, 0.97)");
  deck.addColorStop(1, "#140903");
  ctx.fillStyle = deck;
  ctx.fillRect(fx, fy + photoH, fw, fh - photoH);

  // Top-center category ribbon
  ctx.font = `800 22px ${SANS_FONT}`;
  const ribW = Math.min(fw - 180, ctx.measureText(awardHeadline).width + 68);
  const ribH = 46;
  const ribX = fx + (fw - ribW) / 2;
  const ribY = fy + 64;
  ctx.fillStyle = "rgba(42, 19, 3, 0.88)";
  ctx.strokeStyle = "rgba(253, 230, 138, 0.72)";
  ctx.lineWidth = 2.5;
  roundRect(ctx, ribX, ribY, ribW, ribH, 23);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fde68a";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(awardHeadline, fx + fw / 2, ribY + ribH / 2 + 1);

  // Left jersey + role chip
  const chipX = fx + 62;
  const chipY = fy + photoH - 122;
  ctx.fillStyle = "rgba(42, 19, 3, 0.9)";
  ctx.strokeStyle = "rgba(253, 230, 138, 0.6)";
  ctx.lineWidth = 2;
  roundRect(ctx, chipX, chipY, 108, 92, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fffbeb";
  ctx.font = `900 54px ${DISPLAY_FONT}`;
  ctx.fillText(card?.jerseyNumber != null ? String(card.jerseyNumber) : meta.short, chipX + 54, chipY + 37);
  ctx.fillStyle = "#fde68a";
  ctx.font = `800 18px ${SANS_FONT}`;
  ctx.fillText(meta.short, chipX + 54, chipY + 72);

  // Right month stamp + team logo circle
  const rightBaseX = fx + fw - 56;
  if (logoImg) {
    ctx.save();
    const lr = 40;
    const lx = rightBaseX - lr;
    const ly = fy + photoH - 76;
    ctx.beginPath();
    ctx.arc(lx, ly, lr, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#fde68a";
    ctx.stroke();
    ctx.clip();
    const lScale = Math.max((lr * 2) / logoImg.width, (lr * 2) / logoImg.height);
    const lw = logoImg.width * lScale;
    const lh = logoImg.height * lScale;
    ctx.drawImage(logoImg, lx - lw / 2, ly - lh / 2, lw, lh);
    ctx.restore();
  }

  const stampW = 148;
  const stampX = logoImg ? rightBaseX - 96 - stampW : rightBaseX - stampW;
  const stampY = fy + photoH - 102;
  ctx.fillStyle = "rgba(42, 19, 3, 0.9)";
  ctx.strokeStyle = "rgba(253, 230, 138, 0.6)";
  ctx.lineWidth = 2;
  roundRect(ctx, stampX, stampY, stampW, 52, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fef3c7";
  ctx.font = `800 30px ${DISPLAY_FONT}`;
  ctx.fillText(`${monthCode} '${shortYear}`, stampX + stampW / 2, stampY + 27);

  // Gold horizontal divider
  const divY = fy + photoH + 22;
  const divGrad = ctx.createLinearGradient(fx + 70, divY, fx + fw - 70, divY);
  divGrad.addColorStop(0, "transparent");
  divGrad.addColorStop(0.25, "#fde68a");
  divGrad.addColorStop(0.5, "#fff8d6");
  divGrad.addColorStop(0.75, "#fde68a");
  divGrad.addColorStop(1, "transparent");
  ctx.fillStyle = divGrad;
  ctx.fillRect(fx + 70, divY, fw - 140, 3);

  // Bold condensed Player Name + Team Name
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fffbeb";
  ctx.font = `900 88px ${DISPLAY_FONT}`;
  let pTxt = String(playerName).toUpperCase();
  while (pTxt.length > 4 && ctx.measureText(pTxt).width > fw - 90) {
    pTxt = `${pTxt.slice(0, -2)}…`;
  }
  ctx.fillText(pTxt, fx + fw / 2, fy + photoH + 92);

  if (teamName) {
    ctx.fillStyle = "#fde68a";
    ctx.font = `800 32px ${DISPLAY_FONT}`;
    let tTxt = String(shortTeamName(teamName) || teamName).toUpperCase();
    while (tTxt.length > 4 && ctx.measureText(tTxt).width > fw - 120) {
      tTxt = `${tTxt.slice(0, -2)}…`;
    }
    ctx.fillText(tTxt, fx + fw / 2, fy + photoH + 148);
  }

  // 3 big bold stat columns
  if (statCells.length > 0) {
    const sy = fy + photoH + 236;
    const innerW = fw - 160;
    const colW = innerW / statCells.length;
    statCells.forEach((sc, i) => {
      const colX = fx + 80 + colW * i + colW / 2;
      if (i > 0) {
        ctx.fillStyle = "rgba(253, 230, 138, 0.3)";
        ctx.fillRect(fx + 80 + colW * i, sy - 38, 2, 86);
      }
      ctx.fillStyle = "#fffbeb";
      ctx.font = `900 72px ${DISPLAY_FONT}`;
      ctx.fillText(sc.val, colX, sy);
      if (sc.label) {
        ctx.fillStyle = "#fcd34d";
        ctx.font = `800 20px ${SANS_FONT}`;
        ctx.fillText(sc.label, colX, sy + 46);
      }
    });
  }

  ctx.fillStyle = "rgba(253, 230, 138, 0.9)";
  ctx.font = `800 22px ${SANS_FONT}`;
  const shieldFoot = `${String(assoc.name || "ASSOCIATION").toUpperCase()} · ${year}`;
  let shownShieldFoot = shieldFoot;
  while (shownShieldFoot.length > 8 && ctx.measureText(shownShieldFoot).width > fw - 90) {
    shownShieldFoot = `${shownShieldFoot.slice(0, -10)}… · ${year}`;
  }
  ctx.fillText(shownShieldFoot, fx + fw / 2, fy + fh - 102);

  ctx.restore(); // end shield clip

  // 4. Bottom hype callout + Snicko stamp
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fde68a";
  ctx.font = `900 38px ${DISPLAY_FONT}`;
  ctx.fillText(hypeLine, STORY_W / 2, 1580);
  ctx.restore();

  const snickoLogoMonthly = await loadSnickoLogo();
  drawSnickoFooterPill(ctx, STORY_W / 2, 1676, snickoLogoMonthly, {
    height: 60,
    logoHeight: 22,
    prefix: "POWERED BY",
    domain: "snicko.in",
    bg: "rgba(212, 175, 87, 0.12)",
    border: "rgba(243, 212, 120, 0.48)",
    fontSize: 19,
    gap: 14,
    padX: 30,
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error("Could not create monthly card story image"));
    }, "image/png");
  });
}
