
const mongoose = require("mongoose");
const Alert = require("../models/Alert");
const getPagination = require("../utils/pagination");

// @desc    Get alerts with pagination
// @route   GET /api/alerts
// @access  Private
const getAlerts = async (req, res) => {
    try {
        const pagination = getPagination(req.query);

        if (!pagination.valid) {
            return res.status(400).json({
                success: false,
                message: pagination.message
            });
        }

        const { page, limit, skip } = pagination;

        const [alerts, total, activeCount] = await Promise.all([
            Alert.find()
                .populate("triggeredBy", "name email")
                .populate("acknowledgedBy", "name email")
                .populate("resolvedBy", "name email")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),

            Alert.countDocuments(),

            Alert.countDocuments({
                status: "ACTIVE"
            })
        ]);

        return res.status(200).json({
            success: true,
            count: alerts.length,
            total,
            activeCount,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            alerts
        });

    } catch (error) {
        console.error("Get alerts error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve alerts"
        });
    }
};


// @desc    Acknowledge an active alert
// @route   PATCH /api/alerts/:id/acknowledge
// @access  Private
const acknowledgeAlert = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid alert ID"
            });
        }

        // Atomic transition: ACTIVE -> ACKNOWLEDGED
        const alert = await Alert.findOneAndUpdate(
            {
                _id: id,
                status: "ACTIVE"
            },
            {
                $set: {
                    status: "ACKNOWLEDGED",
                    acknowledgedBy: req.user._id,
                    acknowledgedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!alert) {
            const existingAlert = await Alert.exists({ _id: id });

            if (!existingAlert) {
                return res.status(404).json({
                    success: false,
                    message: "Alert not found"
                });
            }

            return res.status(409).json({
                success: false,
                message: "Alert is no longer active"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Alert acknowledged successfully",
            alert
        });

    } catch (error) {
        console.error("Acknowledge alert error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to acknowledge alert"
        });
    }
};


// @desc    Resolve an acknowledged alert
// @route   PATCH /api/alerts/:id/resolve
// @access  Private
const resolveAlert = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid alert ID"
            });
        }

        // Atomic transition: ACKNOWLEDGED -> RESOLVED
        const alert = await Alert.findOneAndUpdate(
            {
                _id: id,
                status: "ACKNOWLEDGED"
            },
            {
                $set: {
                    status: "RESOLVED",
                    resolvedBy: req.user._id,
                    resolvedAt: new Date()
                }
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!alert) {
            const existingAlert = await Alert.exists({ _id: id });

            if (!existingAlert) {
                return res.status(404).json({
                    success: false,
                    message: "Alert not found"
                });
            }

            return res.status(409).json({
                success: false,
                message: "Only acknowledged alerts can be resolved"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Alert resolved successfully",
            alert
        });

    } catch (error) {
        console.error("Resolve alert error:", error);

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
