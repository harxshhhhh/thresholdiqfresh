
const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");

const envPath = path.resolve(__dirname, "../../.env.test");

dotenv.config({ path: envPath });

const connectTestDB = async () => {
    const uri = process.env.MONGO_URI;

    if (!uri) {
        throw new Error("Test database URI is missing");
    }

    const databaseName = decodeURIComponent(
        new URL(uri).pathname.replace(/^\/+/, "")
    );

    if (databaseName !== "test") {
        throw new Error(
            `Unsafe database connection blocked: expected "test", received "${databaseName}"`
        );
    }

    if (!process.env.JWT_SECRET) {
        throw new Error("Test JWT secret is missing");
    }

    await mongoose.connect(uri, {
        serverSelectionTimeoutMS: 10000
    });

    console.log("Connected to isolated test database:", databaseName);
};

const disconnectTestDB = async () => {
    await mongoose.disconnect();
};

module.exports = {
    connectTestDB,
    disconnectTestDB
};
