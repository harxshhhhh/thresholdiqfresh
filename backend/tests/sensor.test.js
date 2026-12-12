
const { test } = require("node:test");
const assert = require("node:assert/strict");

const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");

process.env.JWT_SECRET = "thresholdiq-automated-test-secret";

const app = require("../app");
const User = require("../models/User");
const Sensor = require("../models/Sensor");
const Threshold = require("../models/Threshold");
const Alert = require("../models/Alert");

const ADMIN_ID = "507f1f77bcf86cd799439011";
const OPERATOR_ID = "507f1f77bcf86cd799439012";

const createToken = (id, role) =>
    jwt.sign({ id, role }, process.env.JWT_SECRET, {
        expiresIn: "1h"
    });

const adminToken = createToken(ADMIN_ID, "ADMIN");
const operatorToken = createToken(OPERATOR_ID, "OPERATOR");

const mockAdmin = {
    _id: ADMIN_ID,
    name: "Test Admin",
    email: "admin@test.com",
    role: "ADMIN"
};

const mockOperator = {
    _id: OPERATOR_ID,
    name: "Test Operator",
    email: "operator@test.com",
    role: "OPERATOR"
};

const mockThreshold = {
    minValue: 20,
    maxValue: 80
};

const mockReadings = [
    {
        _id: "507f1f77bcf86cd799439016",
        deviceId: "DEVICE-001",
        parameter: "Temperature",
        value: 50,
        status: "NORMAL"
    }
];

const mockUser = (t, user) => {
    t.mock.method(User, "findById", () => ({
        select: async () => user
    }));
};

const mockSession = (t, threshold) => {
    const session = {
        withTransaction: async (callback) => callback(),
        endSession: async () => {}
    };

    t.mock.method(mongoose, "startSession", async () => session);

    t.mock.method(Threshold, "findOne", () => ({
        session: async () => threshold
    }));

    return session;
};

const mockSensorAndAlert = (t) => {
    t.mock.method(Sensor, "create", async (documents) =>
        documents.map((document) => ({
            _id: "507f1f77bcf86cd799439014",
            ...document
        }))
    );

    t.mock.method(Alert, "create", async (documents) =>
        documents.map((document) => ({
            _id: "507f1f77bcf86cd799439015",
            ...document
        }))
    );
};

// Mock the paginated Sensor.find() query
const mockSensorFind = (t, readings = mockReadings, total = 1) => {
    const query = {
        populate: () => query,
        sort: () => query,
        skip: () => query,
        limit: async () => readings
    };

    t.mock.method(Sensor, "find", () => query);
    t.mock.method(Sensor, "countDocuments", async () => total);
};

// 1. Normal reading
test("Sensor should store normal reading without generating alert", async (t) => {
    mockUser(t, mockOperator);
    mockSession(t, mockThreshold);
    mockSensorAndAlert(t);

    const response = await request(app)
        .post("/api/sensors/readings")
        .set("Authorization", `Bearer ${operatorToken}`)
        .send({
            deviceId: "DEVICE-001",
            parameter: "Temperature",
            value: 50
        });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.sensor.status, "NORMAL");
    assert.equal(response.body.alert, null);
});

// 2. High reading
test("Sensor should generate HIGH alert when value exceeds maximum", async (t) => {
    mockUser(t, mockOperator);
    mockSession(t, mockThreshold);
    mockSensorAndAlert(t);

    const response = await request(app)
        .post("/api/sensors/readings")
        .set("Authorization", `Bearer ${operatorToken}`)
        .send({
            deviceId: "DEVICE-001",
            parameter: "Temperature",
            value: 100
        });

    assert.equal(response.status, 201);
    assert.equal(response.body.sensor.status, "HIGH");
    assert.equal(response.body.alert.alertType, "HIGH");
});

// 3. Low reading
test("Sensor should generate LOW alert when value is below minimum", async (t) => {
    mockUser(t, mockAdmin);
    mockSession(t, mockThreshold);
    mockSensorAndAlert(t);

    const response = await request(app)
        .post("/api/sensors/readings")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
            deviceId: "DEVICE-001",
            parameter: "Temperature",
            value: 10
        });

    assert.equal(response.status, 201);
    assert.equal(response.body.sensor.status, "LOW");
    assert.equal(response.body.alert.alertType, "LOW");
});

// 4. Missing required fields
test("Sensor should reject missing required fields", async (t) => {
    mockUser(t, mockOperator);
    mockSession(t, mockThreshold);

    const response = await request(app)
        .post("/api/sensors/readings")
        .set("Authorization", `Bearer ${operatorToken}`)
        .send({
            deviceId: "",
            parameter: "Temperature",
            value: 50
        });

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
});

// 5. Invalid numeric value
test("Sensor should reject invalid numeric value", async (t) => {
    mockUser(t, mockOperator);
    mockSession(t, mockThreshold);

    const response = await request(app)
        .post("/api/sensors/readings")
        .set("Authorization", `Bearer ${operatorToken}`)
        .send({
            deviceId: "DEVICE-001",
            parameter: "Temperature",
            value: "invalid"
        });

    assert.equal(response.status, 400);
});

// 6. Missing threshold
test("Sensor should return 404 when threshold is not configured", async (t) => {
    mockUser(t, mockOperator);
    mockSession(t, null);

    const response = await request(app)
        .post("/api/sensors/readings")
        .set("Authorization", `Bearer ${operatorToken}`)
        .send({
            deviceId: "DEVICE-UNKNOWN",
            parameter: "Temperature",
            value: 50
        });

    assert.equal(response.status, 404);
    assert.equal(response.body.success, false);
});

// 7. Missing authentication
test("Sensor submission should reject missing authentication", async () => {
    const response = await request(app)
        .post("/api/sensors/readings")
        .send({
            deviceId: "DEVICE-001",
            parameter: "Temperature",
            value: 50
        });

    assert.equal(response.status, 401);
});

// 8. Both roles can submit readings
for (const [role, token, user] of [
    ["ADMIN", adminToken, mockAdmin],
    ["OPERATOR", operatorToken, mockOperator]
]) {
    test(`${role} should be allowed to submit readings`, async (t) => {
        mockUser(t, user);
        mockSession(t, mockThreshold);
        mockSensorAndAlert(t);

        const response = await request(app)
            .post("/api/sensors/readings")
            .set("Authorization", `Bearer ${token}`)
            .send({
                deviceId: "DEVICE-001",
                parameter: "Temperature",
                value: 50
            });

        assert.equal(response.status, 201);
        assert.equal(response.body.sensor.status, "NORMAL");
    });
}

// 9. Both roles can retrieve readings
for (const [role, token, user] of [
    ["ADMIN", adminToken, mockAdmin],
    ["OPERATOR", operatorToken, mockOperator]
]) {
    test(`${role} should retrieve sensor readings`, async (t) => {
        mockUser(t, user);
        mockSensorFind(t);

        const response = await request(app)
            .get("/api/sensors/readings")
            .set("Authorization", `Bearer ${token}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.count, 1);
        assert.equal(response.body.readings.length, 1);
        assert.equal(response.body.readings[0].deviceId, "DEVICE-001");
    });
}

// 10. Pagination metadata
test("Sensor retrieval should return pagination metadata", async (t) => {
    mockUser(t, mockOperator);
    mockSensorFind(t, mockReadings, 25);

    const response = await request(app)
        .get("/api/sensors/readings?page=2&limit=10")
        .set("Authorization", `Bearer ${operatorToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.page, 2);
    assert.equal(response.body.limit, 10);
    assert.equal(response.body.total, 25);
    assert.equal(response.body.totalPages, 3);
});

// 11. Invalid page
test("Sensor retrieval should reject invalid pagination", async (t) => {
    mockUser(t, mockOperator);

    const response = await request(app)
        .get("/api/sensors/readings?page=-1")
        .set("Authorization", `Bearer ${operatorToken}`);

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
});

// 12. Limit above maximum
test("Sensor retrieval should reject limits above 100", async (t) => {
    mockUser(t, mockOperator);

    const response = await request(app)
        .get("/api/sensors/readings?limit=200")
        .set("Authorization", `Bearer ${operatorToken}`);

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
});
