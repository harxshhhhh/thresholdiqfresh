
const express = require("express");
const router = express.Router();

const {
    createThreshold,
    getThresholds,
    updateThreshold,
    deleteThreshold
} = require("../controllers/thresholdController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Admin: Create threshold
router.post(
    "/",
    protect,
    authorize("ADMIN"),
    createThreshold
);

// Admin and Operator: View thresholds
router.get(
    "/",
    protect,
    authorize("ADMIN", "OPERATOR"),
    getThresholds
);

// Admin: Update threshold
router.put(
    "/:id",
    protect,
    authorize("ADMIN"),
    updateThreshold
);

// Admin: Delete threshold
router.delete(
    "/:id",
    protect,
    authorize("ADMIN"),
    deleteThreshold
);

module.exports = router;
