const express = require("express");
const router = express.Router();
const {
  registerMasterAdmin,
  loginMasterAdmin,
  getAllVillages,
  updateVillageStatus,
  updateMasterAdminPassword,
} = require("../controllers/masteradminController");


const verifyMasterAdminToken = require("../middlewares/masterAdminAuth");
// Route to register a new master admin (requires an existing master admin)
router.post("/register", verifyMasterAdminToken, registerMasterAdmin);

// Route to authenticate master admin (login)
router.post("/login", loginMasterAdmin);

// Route to update the signed-in master admin's password
router.put("/password", verifyMasterAdminToken, updateMasterAdminPassword);

// Route to approve or reject a village request (with village id in path)
router.get("/villages", verifyMasterAdminToken, getAllVillages);

router.put("/villages/update/:id", verifyMasterAdminToken, updateVillageStatus);


module.exports = router;
