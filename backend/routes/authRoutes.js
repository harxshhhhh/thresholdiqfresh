
const express = require("express");
const router = express.Router();

const {
    registerUser,
    loginUser
} = require("../controllers/authController");

const authLimiter = require("../middleware/rateLimitMiddleware");

// User registration
router.post("/register", authLimiter, registerUser);

// User login
router.post("/login", authLimiter, loginUser);

module.exports = router;
