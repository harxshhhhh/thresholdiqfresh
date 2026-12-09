
const Threshold = require("../models/Threshold");

// Create a new threshold
const createThreshold = async (req, res) => {
    try {
        const { deviceId, parameter, minValue, maxValue } = req.body;

        if (
            !deviceId ||
            !parameter ||
            minValue === undefined ||
            maxValue === undefined
        ) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        const min = Number(minValue);
        const max = Number(maxValue);

        if (
            !Number.isFinite(min) ||
            !Number.isFinite(max) ||
            min >= max
        ) {
            return res.status(400).json({
                success: false,
                message: "Minimum must be a valid number smaller than maximum"
            });
        }

        const threshold = await Threshold.create({
            deviceId: deviceId.trim(),
            parameter: parameter.trim(),
            minValue: min,
            maxValue: max,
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

        console.error("Create threshold error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to create threshold"
        });
    }
};

// Get all thresholds
const getThresholds = async (req, res) => {
    try {
        const thresholds = await Threshold.find()
            .populate("updatedBy", "name email")
            .sort({ updatedAt: -1 });

        return res.status(200).json({
            success: true,
            count: thresholds.length,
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
        const { minValue, maxValue } = req.body;

        if (minValue === undefined || maxValue === undefined) {
            return res.status(400).json({
                success: false,
                message: "Minimum and maximum values are required"
            });
        }

        const min = Number(minValue);
        const max = Number(maxValue);

        if (
            !Number.isFinite(min) ||
            !Number.isFinite(max) ||
            min >= max
        ) {
            return res.status(400).json({
                success: false,
                message: "Minimum must be a valid number smaller than maximum"
            });
        }

        const threshold = await Threshold.findByIdAndUpdate(
            req.params.id,
            {
                minValue: min,
                maxValue: max,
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
        const threshold = await Threshold.findByIdAndDelete(req.params.id);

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
