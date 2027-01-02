const express = require('express');
const router = express.Router();
const controller = require('../controllers/ballEventController');
const verifyAdminToken = require('../middlewares/authMiddleware');

router.post('/event', verifyAdminToken, controller.registerBallEvent);
router.post('/undo', verifyAdminToken, controller.undoLastBallEvent);
router.post('/retire', verifyAdminToken, controller.retireBatsman);
router.post('/change-striker', verifyAdminToken, controller.changeStriker);

module.exports = router;
