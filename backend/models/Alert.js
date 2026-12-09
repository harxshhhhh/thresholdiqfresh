
const mongoose = require("mongoose");

const alertSchema = new mongoose.Schema(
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

        alertType: {
            type: String,
            enum: ["LOW", "HIGH"],
            required: true
        },

        minValue: {
            type: Number,
            required: true
        },

        maxValue: {
            type: Number,
            required: true
        },

        status: {
            type: String,
            enum: ["ACTIVE", "ACKNOWLEDGED", "RESOLVED"],
            default: "ACTIVE"
        },

        triggeredBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        acknowledgedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },

        resolvedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Alert", alertSchema);
