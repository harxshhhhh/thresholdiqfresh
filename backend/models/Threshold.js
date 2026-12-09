
const mongoose = require("mongoose");

const thresholdSchema = new mongoose.Schema(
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

        minValue: {
            type: Number,
            required: true
        },

        maxValue: {
            type: Number,
            required: true
        },

        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

// One threshold configuration per device and parameter
thresholdSchema.index(
    { deviceId: 1, parameter: 1 },
    { unique: true }
);

// Validate threshold range
thresholdSchema.pre("validate", function () {
    if (this.minValue >= this.maxValue) {
        this.invalidate(
            "maxValue",
            "Maximum value must be greater than minimum value"
        );
    }
});

module.exports = mongoose.model("Threshold", thresholdSchema);
