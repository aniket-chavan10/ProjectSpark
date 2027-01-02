// routes/liveMatchRoutes.js
const express = require("express");
const router = express.Router();
const liveMatchController = require("../controllers/liveMatchController");
const verifyAdminToken = require("../middlewares/authMiddleware");


router.post("/set-initial-players", verifyAdminToken, liveMatchController.setInitialPlayers);
router.post("/set-new-batsman", verifyAdminToken, liveMatchController.setNewBatsman);
router.post("/set-new-bowler", verifyAdminToken, liveMatchController.setNewBowler);
router.post("/change-batsman", verifyAdminToken, liveMatchController.changeBatsman);
router.post("/change-bowler", verifyAdminToken, liveMatchController.changeBowler);
router.get('/:matchId/details', liveMatchController.getMatchDetails);

module.exports = router;
