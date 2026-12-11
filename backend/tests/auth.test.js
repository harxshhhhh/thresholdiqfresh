const { test } = require("node:test");
const assert = require("node:assert/strict");

const request = require("supertest");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// Test-only secret. Never use this in production.
process.env.JWT_SECRET = "thresholdiq-automated-test-secret";

const app = require("../app");
const User = require("../models/User");

// 1. Successful operator registration
test("POST /api/auth/register should register an operator", async (t) => {
    const mockUser = {
        _id: "test-user-001",
        name: "Test Operator",
        email: "operator@test.com",
        role: "OPERATOR"
    };

    t.mock.method(User, "findOne", async () => null);
    t.mock.method(User, "create", async (data) => ({
        ...mockUser,
        ...data
    }));

    const response = await request(app)
        .post("/api/auth/register")
        .send({
            name: "Test Operator",
            email: " OPERATOR@Test.com ",
            password: "TestPassword123"
        });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.user.role, "OPERATOR");
    assert.equal(response.body.user.email, "operator@test.com");
    assert.ok(response.body.token);
    assert.equal(response.body.user.password, undefined);

    const decoded = jwt.verify(
        response.body.token,
        process.env.JWT_SECRET,
        { algorithms: ["HS256"] }
    );

    assert.equal(decoded.role, "OPERATOR");
});

// 2. Invalid registration email
test("POST /api/auth/register should reject invalid email", async (t) => {
    t.mock.method(User, "findOne", async () => null);

    const response = await request(app)
        .post("/api/auth/register")
        .send({
            name: "Test Operator",
            email: "invalid-email",
            password: "TestPassword123"
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
});

// 3. Duplicate email registration
test("POST /api/auth/register should reject duplicate email", async (t) => {
    t.mock.method(User, "findOne", async () => ({
        email: "operator@test.com"
    }));

    const response = await request(app)
        .post("/api/auth/register")
        .send({
            name: "Test Operator",
            email: "operator@test.com",
            password: "TestPassword123"
        });

    assert.equal(response.status, 409);
    assert.equal(response.body.message, "Email already registered");
});

// 4. Successful login
test("POST /api/auth/login should authenticate a valid user", async (t) => {
    const hashedPassword = await bcrypt.hash(
        "TestPassword123",
        4
    );

    const mockUser = {
        _id: "test-user-002",
        name: "Test Operator",
        email: "operator@test.com",
        password: hashedPassword,
        role: "OPERATOR"
    };

    t.mock.method(User, "findOne", () => ({
        select: async () => mockUser
    }));

    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: " OPERATOR@Test.com ",
            password: "TestPassword123"
        });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.user.role, "OPERATOR");
    assert.ok(response.body.token);
    assert.equal(response.body.user.password, undefined);
});

// 5. Incorrect password
test("POST /api/auth/login should reject incorrect password", async (t) => {
    const hashedPassword = await bcrypt.hash(
        "CorrectPassword123",
        4
    );

    const mockUser = {
        _id: "test-user-003",
        name: "Test Operator",
        email: "operator@test.com",
        password: hashedPassword,
        role: "OPERATOR"
    };

    t.mock.method(User, "findOne", () => ({
        select: async () => mockUser
    }));

    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: "operator@test.com",
            password: "WrongPassword123"
        });

    assert.equal(response.status, 401);
    assert.equal(response.body.message, "Invalid email or password");
});

// 6. Nonexistent account
test("POST /api/auth/login should reject nonexistent user", async (t) => {
    t.mock.method(User, "findOne", () => ({
        select: async () => null
    }));

    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: "unknown@test.com",
            password: "TestPassword123"
        });

    assert.equal(response.status, 401);
    assert.equal(response.body.message, "Invalid email or password");
});

// 7. Registration should reject passwords exceeding 72 UTF-8 bytes
test("Registration should reject passwords exceeding 72 UTF-8 bytes", async (t) => {
    const oversizedPassword = "😀".repeat(19);

    assert.ok(
        Buffer.byteLength(oversizedPassword, "utf8") > 72
    );

    const response = await request(app)
        .post("/api/auth/register")
        .send({
            name: "Test Operator",
            email: "longpassword@test.com",
            password: oversizedPassword
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
});

// 8. Login should reject passwords exceeding 72 UTF-8 bytes
test("Login should reject passwords exceeding 72 UTF-8 bytes", async () => {
    const oversizedPassword = "😀".repeat(19);

    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: "operator@test.com",
            password: oversizedPassword
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
});

// 9. Protected routes should reject unsupported JWT algorithms
test("Protected routes should reject JWT tokens signed with HS384", async () => {
    const unsupportedToken = jwt.sign(
        { id: "507f1f77bcf86cd799439011" },
        process.env.JWT_SECRET,
        { algorithm: "HS384" }
    );

    const response = await request(app)
        .get("/api/sensors/readings")
        .set("Authorization", `Bearer ${unsupportedToken}`);

    assert.equal(response.status, 401);
    assert.equal(response.body.success, false);
});

// 10. Protected routes should reject JWT tokens without a user ID
test("Protected routes should reject JWT tokens without a user ID", async () => {
    const invalidToken = jwt.sign(
        { role: "OPERATOR" },
        process.env.JWT_SECRET,
        { algorithm: "HS256" }
    );

    const response = await request(app)
        .get("/api/sensors/readings")
        .set("Authorization", `Bearer ${invalidToken}`);

    assert.equal(response.status, 401);
    assert.equal(response.body.success, false);
});
