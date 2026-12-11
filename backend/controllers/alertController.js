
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

// Acknowledge an active alert atomically
const acknowledgeAlert = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[a-fA-F0-9]{24}$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid alert ID"
            });
        }

        const alert = await Alert.findOneAndUpdate(
            {
                _id: id,
                status: "ACTIVE"
            },
            {
                $set: {
                    status: "ACKNOWLEDGED",
                    acknowledgedBy: req.user._id
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!alert) {
            const exists = await Alert.exists({ _id: id });

            return res.status(exists ? 409 : 404).json({
                success: false,
                message: exists
                    ? "Alert is no longer active"
                    : "Alert not found"
            });
        }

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

// Resolve an acknowledged alert atomically
const resolveAlert = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^[a-fA-F0-9]{24}$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid alert ID"
            });
        }

        const alert = await Alert.findOneAndUpdate(
            {
                _id: id,
                status: "ACKNOWLEDGED"
            },
            {
                $set: {
                    status: "RESOLVED",
                    resolvedBy: req.user._id
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!alert) {
            const exists = await Alert.exists({ _id: id });

            return res.status(exists ? 409 : 404).json({
                success: false,
                message: exists
                    ? "Only acknowledged alerts can be resolved"
                    : "Alert not found"
            });
        }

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

