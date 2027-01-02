// Pure HTML5 Canvas generator for downloadable tournament group/knockout bracket posters (PNG).
// Zero html2canvas dependencies or scroll-clipping bugs — works cleanly on phones for full-width trees
// and renders Marathi/Devanagari text natively via the browser's font stack.

import { shortTeamName } from "../components/Scoring/scoreUtils";
import { downloadBlob, drawSnickoFooterPill, loadAssociationBranding, loadSnickoLogo, slugifyFilename } from "./storyShare";

const FONT_STACK = `"Inter", "Noto Sans Devanagari", "Segoe UI", system-ui, -apple-system, sans-serif`;

const clock12 = (t) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
  if (!m) return t || "TBD";
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "am" : "pm"}`;
};

const shortDay = (iso) => {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(String(iso))) return "";
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function fitText(ctx, text, maxWidth) {
  const s = String(text || "");
  if (ctx.measureText(s).width <= maxWidth) return s;
  let out = s;
  while (out.length > 3 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

/** Order rounds left-to-right so each pair of feeder matches sits next to the match they feed into. */
function buildGroupColumns(fixtures) {
  const roundsMap = new Map();
  for (const f of fixtures) {
    const r = Number(f.round) || 1;
    if (!roundsMap.has(r)) roundsMap.set(r, []);
    roundsMap.get(r).push(f);
  }
  const roundNums = [...roundsMap.keys()].sort((a, b) => a - b);
  const maxRound = roundNums[roundNums.length - 1] || 1;

  const ordered = {};
  ordered[maxRound] = (roundsMap.get(maxRound) || []).sort((a, b) => a.matchNo - b.matchNo);
  for (let i = roundNums.length - 2; i >= 0; i -= 1) {
    const r = roundNums[i];
    const nextList = ordered[roundNums[i + 1]] || [];
    const curList = roundsMap.get(r) || [];
    const placed = [];
    const used = new Set();
    for (const nm of nextList) {
      for (const depId of [nm.dep1Id, nm.dep2Id]) {
        const found = curList.find((c) => Number(c.fixtureId) === Number(depId));
        if (found && !used.has(found.fixtureId)) {
          placed.push(found);
          used.add(found.fixtureId);
        }
      }
    }
    for (const c of curList.sort((a, b) => a.matchNo - b.matchNo)) {
      if (!used.has(c.fixtureId)) placed.push(c);
    }
    ordered[r] = placed;
  }

  return roundNums.map((r) => ({
    label: r === maxRound ? "FINAL" : `ROUND ${r}`,
    isFinal: r === maxRound,
    matches: ordered[r] || [],
  }));
}

function buildKnockoutColumns(fixtures) {
  const semis = fixtures.filter((f) => f.stage === "semi").sort((a, b) => a.matchNo - b.matchNo);
  const thirds = fixtures.filter((f) => f.stage === "third_place").sort((a, b) => a.matchNo - b.matchNo);
  const finals = fixtures.filter((f) => f.stage === "final").sort((a, b) => a.matchNo - b.matchNo);
  const cols = [];
  if (semis.length) cols.push({ label: "SEMI-FINALS", isFinal: false, matches: semis });
  if (finals.length || thirds.length) {
    cols.push({
      label: finals.length ? "GRAND FINAL" : "3RD PLACE",
      isFinal: finals.length > 0,
      matches: [...finals, ...thirds],
      hasThird: thirds.length > 0 && finals.length > 0,
    });
  }
  return cols;
}

function drawMatchCard(ctx, m, byId, x, y, w, h, isFinal) {
  const isDone = m.status === "completed";
  const isLive = m.status === "live";

  // Card shadow
  ctx.save();
  ctx.shadowColor = "rgba(11, 31, 58, 0.10)";
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.restore();

  // Outer border
  ctx.strokeStyle = isLive ? "#dc2626" : isFinal ? "#d4af57" : "#cbd5e1";
  ctx.lineWidth = isFinal || isLive ? 2 : 1.25;
  roundRect(ctx, x, y, w, h, 12);
  ctx.stroke();

  // Top meta bar
  const headH = 26;
  ctx.save();
  roundRect(ctx, x, y, w, h, 12);
  ctx.clip();
  ctx.fillStyle = isFinal ? "#0b1f3a" : isLive ? "#dc2626" : "#f1f5f9";
  ctx.fillRect(x, y, w, headH);

  ctx.font = `700 11px ${FONT_STACK}`;
  ctx.textBaseline = "middle";
  ctx.fillStyle = isFinal ? "#f0d17a" : isLive ? "#ffffff" : "#475569";
  const leftTxt = `M${m.matchNo}${m.overs ? ` · ${m.overs} ov` : ""}`;
  ctx.textAlign = "left";
  ctx.fillText(leftTxt, x + 11, y + headH / 2 + 0.5);

  ctx.fillStyle = isFinal ? "#f8fafc" : isLive ? "#fee2e2" : "#334155";
  const rightTxt = `${m.date ? `${shortDay(m.date)} · ` : ""}${clock12(m.time)}`;
  ctx.textAlign = "right";
  ctx.fillText(rightTxt, x + w - 11, y + headH / 2 + 0.5);

  // Two team rows
  const rowH = (h - headH) / 2;
  const resolveSlot = (side) => {
    const team = side === 1 ? m.team1 : m.team2;
    if (team && team.name) {
      return {
        text: shortTeamName(team.name),
        known: true,
        won: isDone && Number(m.winnerTeamId) === Number(team.id),
        lost: isDone && m.winnerTeamId && Number(m.winnerTeamId) !== Number(team.id),
      };
    }
    const depId = side === 1 ? m.dep1Id : m.dep2Id;
    const depType = side === 1 ? m.dep1Type : m.dep2Type;
    const dep = depId ? byId[depId] : null;
    return {
      text: dep ? `${depType === "loser" ? "Loser" : "Winner"} of M${dep.matchNo}` : "TBD",
      known: false,
      won: false,
      lost: false,
    };
  };

  [resolveSlot(1), resolveSlot(2)].forEach((s, i) => {
    const ry = y + headH + i * rowH;
    if (s.won) {
      ctx.fillStyle = "rgba(16, 185, 129, 0.12)";
      ctx.fillRect(x, ry, w, rowH);
    }
    if (i === 1) {
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(x, ry, w, 1);
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.font = s.won
      ? `800 13.5px ${FONT_STACK}`
      : s.known
        ? `600 13.5px ${FONT_STACK}`
        : `italic 500 12.5px ${FONT_STACK}`;
    ctx.fillStyle = s.won ? "#0b1f3a" : s.lost ? "#94a3b8" : s.known ? "#0f172a" : "#64748b";
    ctx.fillText(fitText(ctx, s.text, s.won ? w - 48 : w - 24), x + 12, ry + rowH / 2 + 0.5);

    if (s.won) {
      ctx.fillStyle = "#059669";
      roundRect(ctx, x + w - 32, ry + (rowH - 18) / 2, 20, 18, 4);
      ctx.fill();
      ctx.font = `800 10px ${FONT_STACK}`;
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText("W", x + w - 22, ry + rowH / 2 + 0.5);
    }
  });

  ctx.restore();
}

/** Generate a crisp high-resolution PNG Blob for one group chart or the knockout bracket. */
export async function generateBracketImageBlob({ tournament, title, badge, fixtures, byId, isKnockout = false }) {
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      /* proceed with fallback fonts */
    }
  }

  const columns = isKnockout ? buildKnockoutColumns(fixtures) : buildGroupColumns(fixtures);
  const colW = 264;
  const colGap = 54;
  const cardH = 92;
  const minRowGap = 24;
  const padX = 48;
  const headerH = 132;
  const labelH = 34;
  const footerH = 54;
  const topBodyPad = 24;
  const bottomBodyPad = 30;

  const maxRows = Math.max(1, ...columns.map((c) => c.matches.length));
  const bodyInnerH = Math.max(240, maxRows * cardH + (maxRows - 1) * minRowGap);
  const logicalW = Math.max(780, padX * 2 + columns.length * colW + Math.max(0, columns.length - 1) * colGap);
  const logicalH = headerH + topBodyPad + labelH + bodyInnerH + bottomBodyPad + footerH;

  const scale = 2; // Crisp 2x Retina export for WhatsApp / print
  const canvas = document.createElement("canvas");
  canvas.width = logicalW * scale;
  canvas.height = logicalH * scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);

  // Light canvas backdrop
  ctx.fillStyle = "#f4f7fb";
  ctx.fillRect(0, 0, logicalW, logicalH);

  // Royal navy header banner
  const hGrad = ctx.createLinearGradient(0, 0, logicalW, headerH);
  hGrad.addColorStop(0, "#071529");
  hGrad.addColorStop(0.55, "#0d2546");
  hGrad.addColorStop(1, "#071529");
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, logicalW, headerH);

  // Subtle gold bottom accent seam
  const goldGrad = ctx.createLinearGradient(0, 0, logicalW, 0);
  goldGrad.addColorStop(0, "#b8922f");
  goldGrad.addColorStop(0.5, "#f0d17a");
  goldGrad.addColorStop(1, "#b8922f");
  ctx.fillStyle = goldGrad;
  ctx.fillRect(0, headerH - 4, logicalW, 4);

  // Badge pill on top-left
  ctx.font = `800 12px ${FONT_STACK}`;
  const badgeText = String(badge || title || "SCHEDULE").toUpperCase();
  const badgeW = Math.max(96, ctx.measureText(badgeText).width + 26);
  ctx.fillStyle = goldGrad;
  roundRect(ctx, padX, 24, badgeW, 26, 6);
  ctx.fill();
  ctx.fillStyle = "#071529";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(badgeText, padX + badgeW / 2, 37.5);

  // Tournament name
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = `800 30px ${FONT_STACK}`;
  ctx.fillText(fitText(ctx, tournament?.name || "Tournament Schedule", logicalW - padX * 2 - 190), padX, 76);

  // Subtitle: dates & venue
  const metaParts = [];
  if (tournament?.startDate) {
    const s = shortDay(tournament.startDate);
    const e = tournament.endDate && tournament.endDate !== tournament.startDate ? shortDay(tournament.endDate) : "";
    metaParts.push(e ? `${s} – ${e}` : s);
  }
  if (tournament?.venue) metaParts.push(tournament.venue);
  ctx.font = `600 13.5px ${FONT_STACK}`;
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText(fitText(ctx, metaParts.join("  ·  "), logicalW - padX * 2), padX, 108);

  const [snickoLogo, assoc] = await Promise.all([loadSnickoLogo(), loadAssociationBranding()]);

  // Top-right official Association branding (logo + name + tagline)
  const assocName = String(assoc.name || "Cricket Association").toUpperCase();
  ctx.textBaseline = "middle";
  ctx.textAlign = "right";
  const rightEdge = logicalW - padX;
  const logoSize = assoc.logoImg ? 42 : 0;
  const textRight = assoc.logoImg ? rightEdge - logoSize - 12 : rightEdge;
  if (assoc.logoImg) {
    ctx.save();
    roundRect(ctx, rightEdge - logoSize, 26, logoSize, logoSize, 8);
    ctx.clip();
    ctx.drawImage(assoc.logoImg, rightEdge - logoSize, 26, logoSize, logoSize);
    ctx.restore();
  }
  ctx.font = `800 13.5px ${FONT_STACK}`;
  ctx.fillStyle = "#f0d17a";
  ctx.fillText(fitText(ctx, assocName, 240), textRight, assoc.tagline ? 38 : 47);
  if (assoc.tagline) {
    ctx.font = `600 10px ${FONT_STACK}`;
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText(fitText(ctx, String(assoc.tagline).toUpperCase(), 240), textRight, 55);
  }

  // Compute node positions for every column
  const colPositions = [];
  const startY = headerH + topBodyPad + labelH;
  const totalColsW = columns.length * colW + Math.max(0, columns.length - 1) * colGap;
  const startX = Math.max(padX, (logicalW - totalColsW) / 2);

  columns.forEach((col, cIdx) => {
    const x = startX + cIdx * (colW + colGap);
    // Column label
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = `800 11.5px ${FONT_STACK}`;
    ctx.fillStyle = col.isFinal ? "#9a690a" : "#64748b";
    ctx.fillText(col.label, x + colW / 2, headerH + topBodyPad + 12);

    const n = col.matches.length;
    const step = bodyInnerH / Math.max(1, n);
    const items = col.matches.map((m, rIdx) => {
      const cy = startY + step * (rIdx + 0.5);
      return { m, x, y: cy - cardH / 2, cy };
    });
    colPositions.push({ col, items });
  });

  // Draw connecting elbow lines first (behind cards)
  ctx.lineWidth = 2.25;
  ctx.strokeStyle = isKnockout ? "#d4af57" : "#94a3b8";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let c = 0; c < colPositions.length - 1; c += 1) {
    const left = colPositions[c].items;
    const right = colPositions[c + 1].items;
    right.forEach((target) => {
      const feeders = left.filter(
        (f) => Number(f.m.fixtureId) === Number(target.m.dep1Id) || Number(f.m.fixtureId) === Number(target.m.dep2Id)
      );
      if (!feeders.length) return;
      const midX = target.x - colGap / 2;
      feeders.forEach((f) => {
        ctx.beginPath();
        ctx.moveTo(f.x + colW, f.cy);
        ctx.lineTo(midX, f.cy);
        ctx.lineTo(midX, target.cy);
        ctx.lineTo(target.x, target.cy);
        ctx.stroke();
      });
    });
  }

  // Draw all match cards
  colPositions.forEach(({ col, items }) => {
    items.forEach(({ m, x, y }) => {
      const cardIsFinal = col.isFinal && m.stage !== "third_place";
      drawMatchCard(ctx, m, byId, x, y, colW, cardH, cardIsFinal);
    });
  });

  // Clean footer bar with dark-navy Snicko pill (so white SNIC pops sharply on light background)
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(padX, logicalH - footerH, logicalW - padX * 2, 1);
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.font = `600 11.5px ${FONT_STACK}`;
  ctx.fillStyle = "#64748b";
  ctx.fillText(title || "", padX, logicalH - footerH / 2);

  // Right-aligned dark pill stamp
  ctx.font = `700 10.5px ${FONT_STACK}`;
  const estPrefixW = ctx.measureText("POWERED BY").width;
  const estDomainW = ctx.measureText("·  snicko.in").width;
  const estLogoH = 12;
  const estLogoW = snickoLogo && snickoLogo.height > 0 ? estLogoH * (snickoLogo.width / snickoLogo.height) : 44;
  const estPillW = estPrefixW + 8 + estLogoW + 8 + estDomainW + 28;
  drawSnickoFooterPill(ctx, logicalW - padX - estPillW / 2, logicalH - footerH / 2, snickoLogo, {
    height: 28,
    logoHeight: estLogoH,
    prefix: "POWERED BY",
    domain: "snicko.in",
    bg: "#071529",
    border: "rgba(212, 175, 87, 0.55)",
    fontSize: 10.5,
    gap: 8,
    padX: 14,
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Could not create bracket image."))),
      "image/png",
      1
    );
  });
}

export async function downloadBracketImage(opts) {
  const blob = await generateBracketImageBlob(opts);
  const name = slugifyFilename([opts.tournament?.name || "tournament", opts.badge || opts.title || "bracket"]);
  downloadBlob(blob, `${name}.png`);
}
