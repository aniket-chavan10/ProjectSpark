// Master-admin managed home page carousel slides (photo + Marathi/English title + description)
// and the running notice ticker line shown at the top of the home page.
const db = require("../dbconfigure");
const upload = require("../middlewares/uploadMiddleware");
const { ScoringError } = require("../utils/errors");

const TICKER_KEY = "notice_ticker";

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

/** Public payload for the home page: active slides + ticker (gracefully empty if tables aren't migrated yet). */
exports.getPublicContent = async () => {
  let slides = [];
  let ticker = { text: "", active: false };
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
  return { slides, ticker };
};
