
const mongoose = require("mongoose");
const Threshold = require("../models/Threshold");
const getPagination = require("../utils/pagination");

// Validate threshold ID
const isValidThresholdId = (id) => {
    return mongoose.Types.ObjectId.isValid(id) &&
        /^[a-fA-F0-9]{24}$/.test(id);
};

// Validate threshold values
const validateThresholdValues = (minValue, maxValue) => {
    if (
        minValue === undefined ||
        maxValue === undefined ||
        minValue === null ||
        maxValue === null ||
        minValue === "" ||
        maxValue === ""
    ) {
        return {
            valid: false,
            message: "Minimum and maximum values are required"
        };
    }

    const min = Number(minValue);
    const max = Number(maxValue);

    if (!Number.isFinite(min) || !Number.isFinite(max)) {
        return {
            valid: false,
            message: "Minimum and maximum must be valid numbers"
        };
    }

    if (min >= max) {
        return {
            valid: false,
            message: "Minimum value must be smaller than maximum value"
        };
    }

    return {
        valid: true,
        min,
        max
    };
};

// Create a new threshold
const createThreshold = async (req, res) => {
    try {
        const { deviceId, parameter, minValue, maxValue } = req.body || {};

        if (
            typeof deviceId !== "string" ||
            typeof parameter !== "string" ||
            !deviceId.trim() ||
            !parameter.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid device ID and parameter are required"
            });
        }

        if (
            deviceId.trim().length > 100 ||
            parameter.trim().length > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Device ID and parameter must not exceed 100 characters"
            });
        }

        const validation = validateThresholdValues(minValue, maxValue);

        if (!validation.valid) {
            return res.status(400).json({
                success: false,
                message: validation.message
            });
        }

        const threshold = await Threshold.create({
            deviceId: deviceId.trim(),
            parameter: parameter.trim(),
            minValue: validation.min,
            maxValue: validation.max,
            updatedBy: req.user._id
        });

        return res.status(201).json({
            success: true,
            message: "Threshold created successfully",
            threshold
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Threshold already exists for this device and parameter"
            });
        }

        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid threshold data"
            });
        }

        console.error("Create threshold error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create threshold"
        });
    }
};

// Get thresholds with pagination
const getThresholds = async (req, res) => {
    try {
        const pagination = getPagination(req.query);

        if (!pagination.valid) {
            return res.status(400).json({
                success: false,
                message: pagination.message
            });
        }

        const { page, limit, skip } = pagination;

        const [thresholds, total] = await Promise.all([
            Threshold.find()
                .populate("updatedBy", "name email")
                .sort({ updatedAt: -1 })
                .skip(skip)
                .limit(limit),

            Threshold.countDocuments()
        ]);

        return res.status(200).json({
            success: true,
            count: thresholds.length,
            total,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            thresholds
        });

    } catch (error) {
        console.error("Get thresholds error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve thresholds"
        });
    }
};

// Update an existing threshold
const updateThreshold = async (req, res) => {
    try {
        const { id } = req.params;
        const { minValue, maxValue } = req.body || {};

        if (!isValidThresholdId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid threshold ID"
            });
        }

        const validation = validateThresholdValues(minValue, maxValue);

        if (!validation.valid) {
            return res.status(400).json({
                success: false,
                message: validation.message
            });
        }

        const threshold = await Threshold.findByIdAndUpdate(
            id,
            {
                minValue: validation.min,
                maxValue: validation.max,
                updatedBy: req.user._id
            },
            {
                new: true,
                runValidators: true
            }
        );

        if (!threshold) {
            return res.status(404).json({
                success: false,
                message: "Threshold not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Threshold updated successfully",
            threshold
        });

    } catch (error) {
        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).json({
                success: false,
                message: "Invalid threshold data"
            });
        }

        console.error("Update threshold error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to update threshold"
        });
    }
};

// Delete a threshold
const deleteThreshold = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidThresholdId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid threshold ID"
            });
        }

        const threshold = await Threshold.findByIdAndDelete(id);

        if (!threshold) {
            return res.status(404).json({
                success: false,
                message: "Threshold not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "Threshold deleted successfully"
        });

    } catch (error) {
        console.error("Delete threshold error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to delete threshold"
        });
    }
};

module.exports = {
    createThreshold,
    getThresholds,
    updateThreshold,
    deleteThreshold
};
