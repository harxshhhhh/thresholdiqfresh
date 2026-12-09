
const Sensor = require("../models/Sensor");
const Threshold = require("../models/Threshold");
const Alert = require("../models/Alert");

// Submit a sensor reading and evaluate its threshold
const submitReading = async (req, res) => {
    try {
        const { deviceId, parameter, value } = req.body;

        if (
            !deviceId ||
            !parameter ||
            value === undefined ||
            value === null
        ) {
            return res.status(400).json({
                success: false,
                message: "Device ID, parameter and value are required"
            });
        }

        const readingValue = Number(value);

        if (!Number.isFinite(readingValue)) {
            return res.status(400).json({
                success: false,
                message: "Sensor value must be a valid number"
            });
        }

        const normalizedDeviceId = deviceId.trim();
        const normalizedParameter = parameter.trim();

        // Retrieve the saved threshold
        const threshold = await Threshold.findOne({
            deviceId: normalizedDeviceId,
            parameter: normalizedParameter
        });

        if (!threshold) {
            return res.status(404).json({
                success: false,
                message: "No threshold configured for this device and parameter"
            });
        }

        // Evaluate the reading
        let status = "NORMAL";
        let alertType = null;

        if (readingValue < threshold.minValue) {
            status = "LOW";
            alertType = "LOW";
        } else if (readingValue > threshold.maxValue) {
            status = "HIGH";
            alertType = "HIGH";
        }

        // Store sensor reading
        const sensor = await Sensor.create({
            deviceId: normalizedDeviceId,
            parameter: normalizedParameter,
            value: readingValue,
            status,
            submittedBy: req.user._id
        });

        let alert = null;

        // Automatically create an alert for violations
        if (alertType) {
            alert = await Alert.create({
                deviceId: normalizedDeviceId,
                parameter: normalizedParameter,
                value: readingValue,
                alertType,
                minValue: threshold.minValue,
                maxValue: threshold.maxValue,
                triggeredBy: req.user._id
            });
        }

        return res.status(201).json({
            success: true,
            message: alert
                ? `${alertType} alert generated automatically`
                : "Reading stored successfully. Value is within threshold limits",
            sensor,
            alert
        });

    } catch (error) {
        console.error("Sensor submission error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to submit sensor reading"
        });
    }
};

// Retrieve sensor readings
const getSensorReadings = async (req, res) => {
    try {
        const readings = await Sensor.find()
            .populate("submittedBy", "name email")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: readings.length,
            readings
        });

    } catch (error) {
        console.error("Get sensor readings error:", error.message);

        return res.status(500).json({
            success: false,
            message: "Failed to retrieve sensor readings"
        });
    }
};

module.exports = {
    submitReading,
    getSensorReadings
};
