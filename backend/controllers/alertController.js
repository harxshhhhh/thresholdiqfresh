
const Alert = require("../models/Alert");

// Get all alerts
const getAlerts = async (req, res) => {
    try {
        const alerts = await Alert.find()
            .populate("triggeredBy", "name email")
            .populate("acknowledgedBy", "name email")
            .populate("resolvedBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: alerts.length,
            alerts
        });

    } catch (error) {
        console.error("Get alerts error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve alerts"
        });
    }
};

// Acknowledge an active alert
const acknowledgeAlert = async (req, res) => {
    try {
        const alert = await Alert.findById(req.params.id);

        if (!alert) {
            return res.status(404).json({
                success: false,
                message: "Alert not found"
            });
        }

        if (alert.status !== "ACTIVE") {
            return res.status(400).json({
                success: false,
                message: "Only active alerts can be acknowledged"
            });
        }

        alert.status = "ACKNOWLEDGED";
        alert.acknowledgedBy = req.user._id;

        await alert.save();

        return res.status(200).json({
            success: true,
            message: "Alert acknowledged successfully",
            alert
        });

    } catch (error) {
        console.error("Acknowledge alert error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to acknowledge alert"
        });
    }
};

// Resolve an acknowledged alert
const resolveAlert = async (req, res) => {
    try {
        const alert = await Alert.findById(req.params.id);

        if (!alert) {
            return res.status(404).json({
                success: false,
                message: "Alert not found"
            });
        }

        if (alert.status !== "ACKNOWLEDGED") {
            return res.status(400).json({
                success: false,
                message: "Only acknowledged alerts can be resolved"
            });
        }

        alert.status = "RESOLVED";
        alert.resolvedBy = req.user._id;

        await alert.save();

        return res.status(200).json({
            success: true,
            message: "Alert resolved successfully",
            alert
        });

    } catch (error) {
        console.error("Resolve alert error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to resolve alert"
        });
    }
};

module.exports = {
    getAlerts,
    acknowledgeAlert,
    resolveAlert
};
