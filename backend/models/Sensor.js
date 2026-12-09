
const mongoose = require("mongoose");

const sensorSchema = new mongoose.Schema(
    {
        deviceId: {
            type: String,
            required: true,
            trim: true
        },

        parameter: {
            type: String,
            required: true,
            trim: true
        },

        value: {
            type: Number,
            required: true
        },

        status: {
            type: String,
            enum: ["NORMAL", "LOW", "HIGH"],
            default: "NORMAL"
        },

        submittedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        recordedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Sensor", sensorSchema);

