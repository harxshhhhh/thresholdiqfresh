
const express = require("express");
const cors = require("cors");

const authRoutes = require("./routes/authRoutes");
const thresholdRoutes = require("./routes/thresholdRoutes");
const sensorRoutes = require("./routes/sensorRoutes");
const alertRoutes = require("./routes/alertRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/thresholds", thresholdRoutes);
app.use("/api/sensors", sensorRoutes);
app.use("/api/alerts", alertRoutes);

// Health check
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "ThresholdIQ API is running"
    });
});

module.exports = app;
