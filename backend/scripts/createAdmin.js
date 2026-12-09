
require("dotenv").config();

const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const readline = require("readline");
const User = require("../models/User");

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

const ask = (question) =>
    new Promise((resolve) => rl.question(question, resolve));

const askPassword = () =>
    new Promise((resolve) => {
        process.stdout.write("Admin password (minimum 8 characters): ");

        let password = "";

        const stdin = process.stdin;
        stdin.setRawMode(true);
        stdin.resume();
        stdin.setEncoding("utf8");

        const onData = (key) => {
            if (key === "\u0003") {
                process.stdout.write("\n");
                stdin.setRawMode(false);
                rl.close();
                process.exit(1);
            }

            if (key === "\r" || key === "\n") {
                stdin.setRawMode(false);
                stdin.pause();
                stdin.removeListener("data", onData);
                process.stdout.write("\n");
                resolve(password);
            } else if (key === "\u007f" || key === "\b") {
                password = password.slice(0, -1);
            } else {
                password += key;
            }
        };

        stdin.on("data", onData);
    });

const createAdmin = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);

        console.log("Connected to MongoDB.");

        const name = (await ask("Admin name: ")).trim();
        const email = (await ask("Admin email: ")).trim().toLowerCase();
        const password = await askPassword();

        if (!name || !email || password.length < 8) {
            throw new Error("Invalid details. Check name, email and password length.");
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            throw new Error("An account with this email already exists.");
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        await User.create({
            name,
            email,
            password: hashedPassword,
            role: "ADMIN"
        });

        console.log("Admin account created successfully.");

    } catch (error) {
        console.error("Admin creation failed:", error.message);
    } finally {
        rl.close();
        await mongoose.disconnect();
        process.exit(0);
    }
};

createAdmin();
