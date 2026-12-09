
const express = require("express");
const router = express.Router();

const {
    getAlerts,
    acknowledgeAlert,
    resolveAlert
} = require("../controllers/alertController");

const { protect, authorize } = require("../middleware/authMiddleware");

// Admin and Operator: View alerts
router.get(
    "/",
    protect,
    authorize("ADMIN", "OPERATOR"),
    getAlerts
);

// Admin and Operator: Acknowledge an alert
router.patch(
    "/:id/acknowledge",
    protect,
    authorize("ADMIN", "OPERATOR"),
    acknowledgeAlert
);

// Admin and Operator: Resolve an acknowledged alert
router.patch(
    "/:id/resolve",
    protect,
    authorize("ADMIN", "OPERATOR"),
    resolveAlert
);

module.exports = router;
