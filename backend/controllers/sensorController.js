
const mongoose = require("mongoose");

const Sensor = require("../models/Sensor");
const Alert = require("../models/Alert");
const Threshold = require("../models/Threshold");
const getPagination = require("../utils/pagination");


// @desc    Submit a sensor reading and evaluate its threshold
// @route   POST /api/sensors/readings
// @access  Private
const submitReading = async (req, res) => {
    const { deviceId, parameter, value, unit } = req.body;

    // Validate required fields. Unit is optional.
    if (
        !deviceId ||
        !parameter ||
        value === undefined ||
        value === null ||
        value === ""
    ) {
        return res.status(400).json({
            success: false,
            message: "Please provide deviceId, parameter and value"
        });
    }

    const numericValue = Number(value);

    if (!Number.isFinite(numericValue)) {
        return res.status(400).json({
            success: false,
            message: "Sensor value must be a valid number"
        });
    }

    let session;
    let savedSensor;
    let generatedAlert;

    try {
        session = await mongoose.startSession();

        await session.withTransaction(async () => {
            // Reset values in case MongoDB retries the transaction.
            savedSensor = null;
            generatedAlert = null;

            const threshold = await Threshold.findOne({
                deviceId,
                parameter
            }).session(session);

            if (!threshold) {
                const error = new Error(
                    "No threshold configured for this device and parameter"
                );

                error.statusCode = 404;
                throw error;
            }

            let status = "NORMAL";
            let alertType = null;

            if (numericValue > threshold.maxValue) {
                status = "HIGH";
                alertType = "HIGH";
            } else if (numericValue < threshold.minValue) {
                status = "LOW";
                alertType = "LOW";
            }

            // Prepare sensor reading.
            const sensorData = {
                deviceId,
                parameter,
                value: numericValue,
                status,
                submittedBy: req.user._id
            };

            // Unit is optional.
            if (unit !== undefined && unit !== null && unit !== "") {
                sensorData.unit = unit;
            }

            const createdSensors = await Sensor.create(
                [sensorData],
                { session }
            );

            savedSensor = createdSensors[0];

            // Generate an alert only when the threshold is crossed.
            if (alertType) {
                const alertData = {
                    deviceId,
                    parameter,
                    value: numericValue,
                    minValue: threshold.minValue,
                    maxValue: threshold.maxValue,
                    alertType,
                    status: "ACTIVE",
                    triggeredBy: req.user._id
                };

                // Preserve optional unit in the alert.
                if (unit !== undefined && unit !== null && unit !== "") {
                    alertData.unit = unit;
                }

                const createdAlerts = await Alert.create(
                    [alertData],
                    { session }
                );

                generatedAlert = createdAlerts[0];
            }
        });

        return res.status(201).json({
            success: true,
            message: generatedAlert
                ? "Sensor reading stored and alert generated successfully"
                : "Sensor reading stored successfully",
            sensor: savedSensor,
            alert: generatedAlert || null
        });

    } catch (error) {
        console.error("Submit reading error:", error);

        return res.status(error.statusCode || 500).json({
            success: false,
            message: error.statusCode
                ? error.message
                : "Failed to submit sensor reading"
        });

    } finally {
        if (session) {
            await session.endSession();
        }
    }
};


// @desc    Get sensor readings with pagination
// @route   GET /api/sensors/readings
// @access  Private
const getSensorReadings = async (req, res) => {
    try {
        const pagination = getPagination(req.query);

        if (!pagination.valid) {
            return res.status(400).json({
                success: false,
                message: pagination.message
            });
        }

        const { page, limit, skip } = pagination;

        const [readings, total, normalCount] = await Promise.all([
            Sensor.find()
                .populate("submittedBy", "name email")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),

            Sensor.countDocuments(),

            Sensor.countDocuments({
                status: "NORMAL"
            })
        ]);

        return res.status(200).json({
            success: true,
            count: readings.length,
            total,
            normalCount,
            page,
            limit,
            totalPages: Math.ceil(total / limit),
            readings
        });

    } catch (error) {
        console.error("Get sensor readings error:", error);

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
