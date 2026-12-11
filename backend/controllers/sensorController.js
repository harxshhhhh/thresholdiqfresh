
const mongoose = require("mongoose");
const Sensor = require("../models/Sensor");
const Threshold = require("../models/Threshold");
const Alert = require("../models/Alert");

// Submit a sensor reading and evaluate its threshold
const submitReading = async (req, res) => {
    const session = await mongoose.startSession();

    try {
        const { deviceId, parameter, value } = req.body;

        if (
            typeof deviceId !== "string" ||
            typeof parameter !== "string" ||
            !deviceId.trim() ||
            !parameter.trim() ||
            value === undefined ||
            value === null ||
            value === ""
        ) {
            return res.status(400).json({
                success: false,
                message: "Valid device ID, parameter and value are required"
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

        let sensor;
        let alert = null;
        let alertType = null;

        await session.withTransaction(async () => {
            // Retrieve the saved threshold within the transaction
            const threshold = await Threshold.findOne({
                deviceId: normalizedDeviceId,
                parameter: normalizedParameter
            }).session(session);

            if (!threshold) {
                const error = new Error(
                    "No threshold configured for this device and parameter"
                );
                error.statusCode = 404;
                throw error;
            }

            // Evaluate the reading
            let status = "NORMAL";

            if (readingValue < threshold.minValue) {
                status = "LOW";
                alertType = "LOW";
            } else if (readingValue > threshold.maxValue) {
                status = "HIGH";
                alertType = "HIGH";
            }

            // Save the sensor reading
            const sensorDocs = await Sensor.create(
                [{
                    deviceId: normalizedDeviceId,
                    parameter: normalizedParameter,
                    value: readingValue,
                    status,
                    submittedBy: req.user._id
                }],
                { session }
            );

            sensor = sensorDocs[0];

            // Create an alert when the threshold is violated
            if (alertType) {
                const alertDocs = await Alert.create(
                    [{
                        deviceId: normalizedDeviceId,
                        parameter: normalizedParameter,
                        value: readingValue,
                        alertType,
                        minValue: threshold.minValue,
                        maxValue: threshold.maxValue,
                        triggeredBy: req.user._id
                    }],
                    { session }
                );

                alert = alertDocs[0];
            }
        });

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

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Failed to submit sensor reading"
        });

    } finally {
        await session.endSession();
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
