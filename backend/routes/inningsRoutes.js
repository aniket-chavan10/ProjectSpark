const express = require("express");
const router = express.Router();
const inningsController = require("../controllers/inningsController");
const verifyAdminToken = require("../middlewares/authMiddleware");

router.post("/switch-innings", verifyAdminToken, inningsController.switchInnings);

module.exports = router;
