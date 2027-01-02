// Master-admin managed home page carousel slides (photo + Marathi/English title + description)
// and the running notice ticker line shown at the top of the home page.
const db = require("../dbconfigure");
const upload = require("../middlewares/uploadMiddleware");
const { ScoringError } = require("../utils/errors");

const TICKER_KEY = "notice_ticker";
const BRANDING_KEY = "association_branding";
const DEFAULT_BRANDING = {
  name: "Cricket Association",
  tagline: "Official Portal",
  logo: null,
  showPoweredBy: true,
};

const shapeSlide = (r) => ({
  id: Number(r.id),
  image: r.image || null,
  title: r.title || "",
  description: r.description || "",
  sortOrder: Number(r.sort_order) || 0,
  active: Boolean(Number(r.active)),
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

exports.listSlides = async () => {
  const [rows] = await db.query(
    `SELECT * FROM home_slides ORDER BY sort_order ASC, id DESC`
  );
  return rows.map(shapeSlide);
};

exports.createSlide = async (body = {}, imagePath = null) => {
  const title = String(body.title || "").trim().slice(0, 180);
  const description = String(body.description || "").trim().slice(0, 600);
  const sortOrder = Number.isFinite(Number(body.sortOrder)) ? parseInt(body.sortOrder, 10) : 0;
  const active = body.active === false || body.active === "false" || body.active === "0" ? 0 : 1;

  if (!imagePath && !title) {
    throw new ScoringError("Please upload a slide photo or enter a title", 400);
  }

  const [res] = await db.query(
    `INSERT INTO home_slides (image, title, description, sort_order, active)
     VALUES (?, ?, ?, ?, ?)`,
    [imagePath || null, title || "", description || "", sortOrder, active]
  );
  return { id: res.insertId };
};

exports.updateSlide = async (id, body = {}, imagePath = null) => {
  const slideId = Number(id);
  const [[existing]] = await db.query(`SELECT * FROM home_slides WHERE id = ? LIMIT 1`, [slideId]);
  if (!existing) {
    if (imagePath) upload.removeStored(imagePath);
    throw new ScoringError("Slide not found", 404);
  }

  const title = body.title !== undefined ? String(body.title || "").trim().slice(0, 180) : existing.title;
  const description =
    body.description !== undefined ? String(body.description || "").trim().slice(0, 600) : existing.description;
  const sortOrder =
    body.sortOrder !== undefined && body.sortOrder !== ""
      ? parseInt(body.sortOrder, 10) || 0
      : existing.sort_order;
  const active =
    body.active !== undefined
      ? body.active === false || body.active === "false" || body.active === "0"
        ? 0
        : 1
      : existing.active;
  const nextImage = imagePath || existing.image;

  await db.query(
    `UPDATE home_slides SET image = ?, title = ?, description = ?, sort_order = ?, active = ? WHERE id = ?`,
    [nextImage, title, description, sortOrder, active, slideId]
  );

  if (imagePath && existing.image && existing.image !== imagePath) {
    upload.removeStored(existing.image);
  }

  return { id: slideId };
};

exports.deleteSlide = async (id) => {
  const slideId = Number(id);
  const [[existing]] = await db.query(`SELECT image FROM home_slides WHERE id = ? LIMIT 1`, [slideId]);
  if (!existing) throw new ScoringError("Slide not found", 404);
  await db.query(`DELETE FROM home_slides WHERE id = ?`, [slideId]);
  if (existing.image) upload.removeStored(existing.image);
  return { removed: slideId };
};

exports.getTicker = async () => {
  const [rows] = await db.query(
    `SELECT setting_value, is_active, updated_at FROM site_settings WHERE setting_key = ? LIMIT 1`,
    [TICKER_KEY]
  );
  if (!rows.length) {
    return { text: "", active: false, updatedAt: null };
  }
  return {
    text: rows[0].setting_value || "",
    active: Boolean(Number(rows[0].is_active)),
    updatedAt: rows[0].updated_at || null,
  };
};

exports.saveTicker = async (body = {}) => {
  const text = String(body.text ?? "").trim().slice(0, 500);
  const active = Boolean(body.active) && text.length > 0 ? 1 : 0;

  await db.query(
    `INSERT INTO site_settings (setting_key, setting_value, is_active)
     VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), is_active = VALUES(is_active)`,
    [TICKER_KEY, text, active]
  );
  return { text, active: Boolean(active) };
};

exports.getBranding = async () => {
  try {
    const [rows] = await db.query(
      `SELECT setting_value, updated_at FROM site_settings WHERE setting_key = ? LIMIT 1`,
      [BRANDING_KEY]
    );
    if (!rows.length || !rows[0].setting_value) {
      return { ...DEFAULT_BRANDING, updatedAt: null };
    }
    const parsed = JSON.parse(rows[0].setting_value);
    return {
      name: String(parsed?.name || "").trim() || DEFAULT_BRANDING.name,
      tagline: String(parsed?.tagline ?? DEFAULT_BRANDING.tagline).trim(),
      logo: parsed?.logo || null,
      showPoweredBy: parsed?.showPoweredBy !== false,
      updatedAt: rows[0].updated_at || null,
    };
  } catch {
    return { ...DEFAULT_BRANDING, updatedAt: null };
  }
};

exports.saveBranding = async (body = {}, logoPath = null) => {
  const current = await exports.getBranding();
  const name =
    body.name !== undefined
      ? String(body.name || "").trim().slice(0, 80) || DEFAULT_BRANDING.name
      : current.name;
  const tagline =
    body.tagline !== undefined
      ? String(body.tagline || "").trim().slice(0, 80)
      : current.tagline;
  const showPoweredBy =
    body.showPoweredBy !== undefined
      ? body.showPoweredBy === true || body.showPoweredBy === "true" || body.showPoweredBy === "1" || body.showPoweredBy === 1
      : current.showPoweredBy;

  const removeLogo =
    body.removeLogo === true || body.removeLogo === "true" || body.removeLogo === "1";

  let nextLogo = current.logo || null;
  if (logoPath) {
    nextLogo = logoPath;
  } else if (removeLogo) {
    nextLogo = null;
  }

  const payload = { name, tagline, logo: nextLogo, showPoweredBy };
  await db.query(
    `INSERT INTO site_settings (setting_key, setting_value, is_active)
     VALUES (?, ?, 1)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), is_active = 1`,
    [BRANDING_KEY, JSON.stringify(payload)]
  );

  if ((logoPath || removeLogo) && current.logo && current.logo !== nextLogo) {
    upload.removeStored(current.logo);
  }

  return payload;
};

/** Public payload for the home page: active slides + ticker + association branding. */
exports.getPublicContent = async () => {
  let slides = [];
  let ticker = { text: "", active: false };
  let branding = { ...DEFAULT_BRANDING };
  try {
    const [rows] = await db.query(
      `SELECT * FROM home_slides WHERE active = 1 ORDER BY sort_order ASC, id DESC LIMIT 10`
    );
    slides = rows.map(shapeSlide);
  } catch {
    slides = [];
  }
  try {
    ticker = await exports.getTicker();
  } catch {
    ticker = { text: "", active: false };
  }
  try {
    branding = await exports.getBranding();
  } catch {
    branding = { ...DEFAULT_BRANDING };
  }
  return { slides, ticker, branding };
};
