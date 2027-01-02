// Uploaded pictures (player photos, team logos, tournament banners, sponsor logos).
// - Production (when S3_BUCKET is set): stored in AWS S3 under uploads/<file>, returning a public HTTPS URL.
//   Uses the EC2 IAM Role automatically (no AWS access keys needed on EC2).
// - Local dev (when S3_BUCKET is unset): stored in backend/uploads and served by index.js at /uploads/<file>.
//
// The local folder is resolved from this file, not from where `node` was started.
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const UPLOAD_DIR = process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.join(__dirname, "..", "uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const S3_BUCKET = String(process.env.S3_BUCKET || "").trim();
const AWS_REGION = String(process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION || "ap-south-1").trim();
const S3_PUBLIC_BASE_URL = String(
  process.env.S3_PUBLIC_BASE_URL || (S3_BUCKET ? `https://${S3_BUCKET}.s3.${AWS_REGION}.amazonaws.com` : "")
)
  .trim()
  .replace(/\/+$/, "");
const isS3Enabled = Boolean(S3_BUCKET);

let s3Client = null;
let PutObjectCommand = null;
let DeleteObjectCommand = null;

if (isS3Enabled) {
  const s3Pkg = require("@aws-sdk/client-s3");
  PutObjectCommand = s3Pkg.PutObjectCommand;
  DeleteObjectCommand = s3Pkg.DeleteObjectCommand;
  s3Client = new s3Pkg.S3Client({ region: AWS_REGION });
}

const makeFilename = (originalname) => {
  const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
  return uniqueSuffix + path.extname(originalname).toLowerCase();
};

const storage = isS3Enabled
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (req, file, cb) => cb(null, UPLOAD_DIR),
      filename: (req, file, cb) => cb(null, makeFilename(file.originalname)),
    });

const IMAGE = /jpeg|jpg|png|gif|webp/;

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const okName = IMAGE.test(path.extname(file.originalname).toLowerCase());
    const okType = IMAGE.test(file.mimetype);
    if (okName && okType) cb(null, true);
    else cb(new Error("Only image files are allowed (jpg, png, gif or webp)"));
  },
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
});

const uploadBufferToS3 = async (file) => {
  const filename = makeFilename(file.originalname);
  const key = `uploads/${filename}`;
  await s3Client.send(
    new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
      CacheControl: "public, max-age=31536000, immutable",
    })
  );
  file.filename = filename;
  file.key = key;
  file.location = `${S3_PUBLIC_BASE_URL}/${key}`;
  file.storedPath = file.location;
  return file;
};

/** Extract the S3 object key if `stored` belongs to our configured S3 bucket/base URL. */
const s3KeyFromUrl = (stored) => {
  if (!isS3Enabled || !stored) return null;
  const s = String(stored).trim();
  const prefix = `${S3_PUBLIC_BASE_URL}/`;
  if (s.startsWith(prefix)) {
    const key = s.slice(prefix.length);
    return key.startsWith("uploads/") ? key : null;
  }
  return null;
};

/** What goes into the database for an uploaded file (full HTTPS URL on S3, or "uploads/<file>" locally). */
const storedPath = (file) => {
  if (!file) return null;
  if (file.storedPath) return file.storedPath;
  if (file.location) return file.location;
  return file.filename ? `uploads/${file.filename}` : null;
};

/** Remove a file we stored earlier (local disk or our S3 bucket). Never throws or deletes outside uploads/. */
const removeStored = (stored) => {
  try {
    if (!stored) return;
    if (/^https?:/i.test(stored)) {
      const key = s3KeyFromUrl(stored);
      if (key && s3Client) {
        s3Client
          .send(new DeleteObjectCommand({ Bucket: S3_BUCKET, Key: key }))
          .catch((err) => console.warn("Could not remove the old S3 upload:", err.message));
      }
      return;
    }
    const name = path.basename(String(stored).replace(/\\/g, "/"));
    const full = path.join(UPLOAD_DIR, name);
    if (full.startsWith(UPLOAD_DIR + path.sep) && fs.existsSync(full)) fs.unlinkSync(full);
  } catch (err) {
    console.warn("Could not remove the old upload:", err.message);
  }
};

/**
 * A single-file upload whose mistakes (wrong type, too large) answer with a clear 400 instead of a server error:
 *   router.put("/logo", auth, upload.safe("logo"), handler)
 */
upload.safe = (field) => (req, res, next) =>
  upload.single(field)(req, res, async (err) => {
    if (err) {
      const message = err.code === "LIMIT_FILE_SIZE" ? "The picture is too large (the limit is 5 MB)." : err.message;
      return res.status(400).json({ success: false, error: message, message });
    }
    if (isS3Enabled && req.file) {
      try {
        await uploadBufferToS3(req.file);
      } catch (uploadErr) {
        console.error("S3 upload failed:", uploadErr);
        const message = "Could not upload the picture to storage.";
        return res.status(500).json({ success: false, error: message, message });
      }
    }
    return next();
  });

upload.UPLOAD_DIR = UPLOAD_DIR;
upload.isS3Enabled = isS3Enabled;
upload.storedPath = storedPath;
upload.removeStored = removeStored;

module.exports = upload;
