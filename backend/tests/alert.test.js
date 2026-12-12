
const { test } = require("node:test");
const assert = require("node:assert/strict");

const request = require("supertest");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "thresholdiq-automated-test-secret";

const app = require("../app");
const User = require("../models/User");
const Alert = require("../models/Alert");

const ADMIN_ID = "507f1f77bcf86cd799439011";
const OPERATOR_ID = "507f1f77bcf86cd799439012";
const ALERT_ID = "507f1f77bcf86cd799439013";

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

const mockAlert = {
    _id: ALERT_ID,
    deviceId: "DEVICE-001",
    parameter: "Temperature",
    value: 100,
    alertType: "HIGH",
    status: "ACTIVE"
};

// Mock authenticated user lookup
const mockUser = (t, user) => {
    t.mock.method(User, "findById", () => ({
        select: async () => user
    }));
};

// Mock paginated alert query
const mockAlertFind = (t) => {
    const query = {
        populate: () => query,
        sort: () => query,
        skip: () => query,
        limit: async () => [mockAlert]
    };

    t.mock.method(Alert, "find", () => query);
    t.mock.method(Alert, "countDocuments", async () => 1);
};

// 1. Admin retrieves alerts
test("ADMIN should retrieve alerts", async (t) => {
    mockUser(t, mockAdmin);
    mockAlertFind(t);

    const response = await request(app)
        .get("/api/alerts")
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.count, 1);
    assert.equal(response.body.alerts.length, 1);
});

// 2. Operator retrieves alerts
test("OPERATOR should retrieve alerts", async (t) => {
    mockUser(t, mockOperator);
    mockAlertFind(t);

    const response = await request(app)
        .get("/api/alerts")
        .set("Authorization", `Bearer ${operatorToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.count, 1);
});

// 3. Missing authentication
test("Alert retrieval should reject missing authentication", async () => {
    const response = await request(app)
        .get("/api/alerts");

    assert.equal(response.status, 401);
});

// 4. Successfully acknowledge active alert
test("ADMIN should acknowledge an active alert", async (t) => {
    mockUser(t, mockAdmin);

    t.mock.method(Alert, "findOneAndUpdate", async () => ({
        ...mockAlert,
        status: "ACKNOWLEDGED"
    }));

    const response = await request(app)
        .patch(`/api/alerts/${ALERT_ID}/acknowledge`)
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.alert.status, "ACKNOWLEDGED");
});

// 5. Operator can acknowledge alert
test("OPERATOR should acknowledge an active alert", async (t) => {
    mockUser(t, mockOperator);

    t.mock.method(Alert, "findOneAndUpdate", async () => ({
        ...mockAlert,
        status: "ACKNOWLEDGED"
    }));

    const response = await request(app)
        .patch(`/api/alerts/${ALERT_ID}/acknowledge`)
        .set("Authorization", `Bearer ${operatorToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.alert.status, "ACKNOWLEDGED");
});

// 6. Reject invalid acknowledgement ID
test("Acknowledgement should reject invalid alert ID", async (t) => {
    mockUser(t, mockAdmin);

    const response = await request(app)
        .patch("/api/alerts/invalid-id/acknowledge")
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 400);
});

// 7. Reject acknowledgement of existing non-active alert
test("Acknowledgement should reject an already acknowledged alert", async (t) => {
    mockUser(t, mockAdmin);

    t.mock.method(Alert, "findOneAndUpdate", async () => null);
    t.mock.method(Alert, "exists", async () => ({
        _id: ALERT_ID
    }));

    const response = await request(app)
        .patch(`/api/alerts/${ALERT_ID}/acknowledge`)
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 409);
    assert.equal(
        response.body.message,
        "Alert is no longer active"
    );
});

// 8. Reject acknowledgement of nonexistent alert
test("Acknowledgement should return 404 for missing alert", async (t) => {
    mockUser(t, mockAdmin);

    t.mock.method(Alert, "findOneAndUpdate", async () => null);
    t.mock.method(Alert, "exists", async () => null);

    const response = await request(app)
        .patch(`/api/alerts/${ALERT_ID}/acknowledge`)
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 404);
});

// 9. Successfully resolve acknowledged alert
test("ADMIN should resolve an acknowledged alert", async (t) => {
    mockUser(t, mockAdmin);

    t.mock.method(Alert, "findOneAndUpdate", async () => ({
        ...mockAlert,
        status: "RESOLVED"
    }));

    const response = await request(app)
        .patch(`/api/alerts/${ALERT_ID}/resolve`)
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.alert.status, "RESOLVED");
});

// 10. Operator can resolve acknowledged alert
test("OPERATOR should resolve an acknowledged alert", async (t) => {
    mockUser(t, mockOperator);

    t.mock.method(Alert, "findOneAndUpdate", async () => ({
        ...mockAlert,
        status: "RESOLVED"
    }));

    const response = await request(app)
        .patch(`/api/alerts/${ALERT_ID}/resolve`)
        .set("Authorization", `Bearer ${operatorToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.alert.status, "RESOLVED");
});

// 11. Reject invalid resolution ID
test("Resolution should reject invalid alert ID", async (t) => {
    mockUser(t, mockAdmin);

    const response = await request(app)
        .patch("/api/alerts/invalid-id/resolve")
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 400);
});

// 12. Reject resolving an active alert
test("Resolution should reject an active alert", async (t) => {
    mockUser(t, mockAdmin);

    t.mock.method(Alert, "findOneAndUpdate", async () => null);
    t.mock.method(Alert, "exists", async () => ({
        _id: ALERT_ID
    }));

    const response = await request(app)
        .patch(`/api/alerts/${ALERT_ID}/resolve`)
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 409);
    assert.equal(
        response.body.message,
        "Only acknowledged alerts can be resolved"
    );
});

// 13. Reject resolving a nonexistent alert
test("Resolution should return 404 for missing alert", async (t) => {
    mockUser(t, mockAdmin);

    t.mock.method(Alert, "findOneAndUpdate", async () => null);
    t.mock.method(Alert, "exists", async () => null);

    const response = await request(app)
        .patch(`/api/alerts/${ALERT_ID}/resolve`)
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 404);
});

// 14. Verify pagination metadata
test("Alert retrieval should return pagination metadata", async (t) => {
    mockUser(t, mockAdmin);
    mockAlertFind(t);

    const response = await request(app)
        .get("/api/alerts?page=1&limit=10")
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.page, 1);
    assert.equal(response.body.limit, 10);
    assert.equal(response.body.total, 1);
    assert.equal(response.body.totalPages, 1);
});

// 15. Reject invalid pagination
test("Alert retrieval should reject invalid pagination", async (t) => {
    mockUser(t, mockAdmin);

    const response = await request(app)
        .get("/api/alerts?page=-1")
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
});

// 16. Reject pagination limit above 100
test("Alert retrieval should reject limits above 100", async (t) => {
    mockUser(t, mockAdmin);

    const response = await request(app)
        .get("/api/alerts?limit=200")
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
});
