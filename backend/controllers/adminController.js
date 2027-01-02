const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const db = require("../dbconfigure");

// Controller: Login Admin
const loginAdmin = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const sql = `
    SELECT 
      a.id AS admin_id, 
      a.admin_name, 
      a.email, 
      a.password, 
      a.role, 
      a.must_change_password,
      t.id AS team_id
    FROM admins a
    JOIN teams t ON a.team_name = t.team_name
    WHERE a.email = ?
  `;

  try {
    const [results] = await db.query(sql, [email]);

    if (results.length === 0) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const admin = results[0];

    const isPasswordValid = bcrypt.compareSync(password, admin.password);
    if (!isPasswordValid) {
      return res.status(401).json({ error: "Invalid email or password" });
    }

    const mustChangePassword = Boolean(Number(admin.must_change_password));

    const token = jwt.sign(
      {
        id: admin.admin_id,
        role: admin.role,
        team_id: admin.team_id,
        must_change_password: mustChangePassword,
      },
      process.env.JWT_SECRET,
      { expiresIn: "12h" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      maxAge: 12 * 3600000,
    });

    res.status(200).json({
      message: "Login successful",
      token,
      role: admin.role,
      team_id: admin.team_id,
      must_change_password: mustChangePassword,
    });
  } catch (error) {
    res.status(500).json({ error: "Error accessing the database", details: error.message });
  }
};

// Controller: Get All Admins and Teams
const getAllAdminsAndTeams = async (req, res) => {
  const sql = `
    SELECT a.id AS admin_id, a.admin_name, a.email, a.role, a.profile_picture AS admin_photo,
           t.id AS team_id, t.team_name, t.logo
    FROM admins a
    LEFT JOIN teams t ON a.id = t.admin_id
  `;

  try {
    const [results] = await db.query(sql);
    res.status(200).json(results);
  } catch (error) {
    res.status(500).json({ error: "Error fetching data", details: error.message });
  }
};

// Controller: Update Team Logo  (PUT /api/admin/teams/logo, multipart field "logo")
const updateTeamLogo = async (req, res) => {
  const adminId = req.user?.id;

  if (!adminId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded", message: "Choose a picture first." });
  }

  const upload = require("../middlewares/uploadMiddleware");
  const logoPath = upload.storedPath(req.file); // "uploads/<file>", forward slashes on every system

  try {
    const [[before]] = await db.query("SELECT logo FROM teams WHERE admin_id = ? LIMIT 1", [adminId]);
    const [result] = await db.query("UPDATE teams SET logo = ? WHERE admin_id = ?", [logoPath, adminId]);

    if (result.affectedRows === 0) {
      upload.removeStored(logoPath);
      return res.status(404).json({ error: "No team associated with this admin", message: "No team is linked to this login." });
    }
    if (before && before.logo) upload.removeStored(before.logo); // the picture it replaces

    res.status(200).json({
      message: "Logo updated successfully",
      logo: logoPath,
    });
  } catch (error) {
    upload.removeStored(logoPath);
    res.status(500).json({ error: "Error updating team logo", message: "Could not save the logo.", details: error.message });
  }
};

// Controller: Get Admin by ID
const getAdminById = async (req, res) => {
  const adminId = req.user?.id;

  if (!adminId) {
    return res.status(400).json({ error: "Admin ID is missing" });
  }

  const sql = `
    SELECT a.id AS admin_id, a.admin_name, a.email, a.role, a.profile_picture AS admin_photo,
           t.id AS team_id, t.team_name, t.logo
    FROM admins a
    LEFT JOIN teams t ON a.id = t.admin_id
    WHERE a.id = ?
  `;

  try {
    const [results] = await db.query(sql, [adminId]);

    if (results.length === 0) {
      return res.status(404).json({ error: "Admin not found" });
    }

    res.status(200).json(results[0]);
  } catch (error) {
    res.status(500).json({ error: "Error fetching data", details: error.message });
  }
};

// Controller: Update Team Cover Banner  (PUT /api/admin/teams/cover, multipart field "cover")
const updateTeamCover = async (req, res) => {
  const adminId = req.user?.id;

  if (!adminId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded", message: "Choose a cover photo first." });
  }

  const upload = require("../middlewares/uploadMiddleware");
  const coverPath = upload.storedPath(req.file);

  try {
    const [[before]] = await db.query("SELECT cover_image FROM teams WHERE admin_id = ? LIMIT 1", [adminId]);
    const [result] = await db.query("UPDATE teams SET cover_image = ? WHERE admin_id = ?", [coverPath, adminId]);

    if (result.affectedRows === 0) {
      upload.removeStored(coverPath);
      return res.status(404).json({ error: "No team associated with this admin", message: "No team is linked to this login." });
    }
    if (before && before.cover_image) upload.removeStored(before.cover_image);

    res.status(200).json({
      message: "Cover photo updated successfully",
      coverImage: coverPath,
    });
  } catch (error) {
    upload.removeStored(coverPath);
    res.status(500).json({ error: "Error updating team cover photo", message: "Could not save the cover photo.", details: error.message });
  }
};

// Controller: Update Admin Profile Photo  (PUT /api/admin/profile/photo, multipart field "photo")
const updateAdminPhoto = async (req, res) => {
  const adminId = req.user?.id;

  if (!adminId) {
    return res.status(401).json({ error: "Unauthorized" });
  }

  if (!req.file) {
    return res.status(400).json({ error: "No file uploaded", message: "Choose a photo first." });
  }

  const upload = require("../middlewares/uploadMiddleware");
  const photoPath = upload.storedPath(req.file);

  try {
    const [[before]] = await db.query("SELECT profile_picture FROM admins WHERE id = ? LIMIT 1", [adminId]);
    const [result] = await db.query("UPDATE admins SET profile_picture = ? WHERE id = ?", [photoPath, adminId]);

    if (result.affectedRows === 0) {
      upload.removeStored(photoPath);
      return res.status(404).json({ error: "Admin not found", message: "Admin account not found." });
    }
    if (before && before.profile_picture) upload.removeStored(before.profile_picture);

    res.status(200).json({
      message: "Admin photo updated successfully",
      photo: photoPath,
    });
  } catch (error) {
    upload.removeStored(photoPath);
    res.status(500).json({ error: "Error updating admin photo", message: "Could not save the photo.", details: error.message });
  }
};

module.exports = {
  loginAdmin,
  getAllAdminsAndTeams,
  updateTeamLogo,
  updateTeamCover,
  updateAdminPhoto,
  getAdminById,
};
