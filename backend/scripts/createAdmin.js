
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const readline = require("readline");
const User = require("../models/User");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const ask = (question) => {
    return new Promise((resolve) => {
        rl.question(question, resolve);
    });
};

const askPassword = () => {
    return new Promise((resolve) => {
        const stdin = process.stdin;
        const stdout = process.stdout;

        // Fall back to a normal prompt when raw terminal input is unavailable.
        if (typeof stdin.setRawMode !== "function" || !stdin.isTTY) {
            rl.question("Admin password: ", resolve);
            return;
        }

        stdout.write("Admin password: ");

        let password = "";

        const onData = (char) => {
            const input = char.toString();

            if (input === "\u0003") {
                stdin.removeListener("data", onData);
                stdin.setRawMode(false);
                stdout.write("\n");
                process.exitCode = 1;
                rl.close();
                return;
            }

            if (input === "\r" || input === "\n") {
                stdin.removeListener("data", onData);
                stdin.setRawMode(false);
                stdout.write("\n");
                resolve(password);
                return;
            }

            if (input === "\u007f" || input === "\b") {
                password = password.slice(0, -1);
                return;
            }

            if (input >= " ") {
                password += input;
            }
        };

        stdin.setRawMode(true);
        stdin.resume();
        stdin.on("data", onData);
    });
};

const createAdmin = async () => {
    let exitCode = 0;

    try {
        if (!process.env.MONGO_URI) {
            throw new Error("MONGO_URI is not configured.");
        }

        await mongoose.connect(process.env.MONGO_URI);

        console.log("Connected to MongoDB.");

        const name = (await ask("Admin name: ")).trim();
        const email = (await ask("Admin email: ")).trim().toLowerCase();
        const password = await askPassword();

        // Validate administrator details.
        if (
            name.length < 2 ||
            name.length > 80 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
            email.length > 254 ||
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            throw new Error(
                "Invalid details. Name must be 2–80 characters, email must be valid, and password must be 8–72 bytes."
            );
        }

        // Check whether the email already exists.
        const existingUser = await User.findOne({ email });

        if (existingUser) {
            throw new Error("An account with this email already exists.");
        }

        // Hash the password before saving.
        const hashedPassword = await bcrypt.hash(password, 12);

        // Create administrator account.
        await User.create({
            name,
            email,
            password: hashedPassword,
            role: "ADMIN"
        });

        console.log("Admin account created successfully.");

    } catch (error) {
        console.error("Admin creation failed:", error.message);
        exitCode = 1;

    } finally {
        rl.close();

        try {
            if (mongoose.connection.readyState !== 0) {
                await mongoose.disconnect();
            }
        } catch (error) {
            console.error("Database disconnection failed:", error.message);
            exitCode = 1;
        }

        process.exitCode = exitCode;
    }
};

createAdmin();
