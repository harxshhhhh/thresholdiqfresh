
require("dotenv").config();

const app = require("./app");
const connectDB = require("./config/db");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        // Validate JWT secret before starting
        if (
            !process.env.JWT_SECRET ||
            Buffer.byteLength(process.env.JWT_SECRET, "utf8") < 32
        ) {
            throw new Error(
                "JWT_SECRET must be configured with at least 32 bytes"
            );
        }

        await connectDB();

        app.listen(PORT, () => {
            console.log(`ThresholdIQ server running on port ${PORT}`);
        });

    } catch (error) {
        console.error("Server startup failed:", error.message);
        process.exit(1);
    }
};

startServer();
