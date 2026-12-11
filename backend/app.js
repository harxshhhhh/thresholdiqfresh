
const express = require("express");
const cors = require("cors");

// Import API routes
const authRoutes = require("./routes/authRoutes");
const thresholdRoutes = require("./routes/thresholdRoutes");
const sensorRoutes = require("./routes/sensorRoutes");
const alertRoutes = require("./routes/alertRoutes");

const app = express();

// Allowed frontend origins
const allowedOrigins = [
    "https://thresholdiq-frontend.onrender.com",
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173"
];

// CORS configuration
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error("Origin not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

// Limit incoming JSON request size
app.use(express.json({ limit: "10kb" }));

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

// Handle CORS and other application errors
app.use((err, req, res, next) => {
    if (err.message === "Origin not allowed by CORS") {
        return res.status(403).json({
            success: false,
            message: "Access denied: origin not allowed"
        });
    }

    if (err.type === "entity.too.large") {
        return res.status(413).json({
            success: false,
            message: "Request body is too large"
        });
    }

    console.error("Application error:", err.message);

    return res.status(500).json({
        success: false,
        message: "Internal server error"
    });
});

module.exports = app;
