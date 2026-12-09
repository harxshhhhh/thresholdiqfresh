
const express = require("express");
const router = express.Router();

const {
    submitReading,
    getSensorReadings
} = require("../controllers/sensorController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Admin and Operator can submit sensor readings
router.post(
    "/readings",
    protect,
    authorize("ADMIN", "OPERATOR"),
    submitReading
);

// Admin and Operator can view sensor readings
router.get(
    "/readings",
    protect,
    authorize("ADMIN", "OPERATOR"),
    getSensorReadings
);

module.exports = router;
