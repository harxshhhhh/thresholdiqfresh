
const { test } = require("node:test");
const assert = require("node:assert/strict");

const request = require("supertest");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "thresholdiq-automated-test-secret";

const app = require("../app");
const User = require("../models/User");
const Threshold = require("../models/Threshold");

const ADMIN_ID = "507f1f77bcf86cd799439011";
const OPERATOR_ID = "507f1f77bcf86cd799439012";
const THRESHOLD_ID = "507f1f77bcf86cd799439013";

const createToken = (id, role) => {
    return jwt.sign(
        { id, role },
        process.env.JWT_SECRET,
        { expiresIn: "1h" }
    );
};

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

const validThreshold = {
    _id: THRESHOLD_ID,
    deviceId: "DEVICE-TEST-001",
    parameter: "Temperature",
    minValue: 20,
    maxValue: 80,
    updatedBy: ADMIN_ID
};

// Helper: mock authenticated user lookup
const mockAuthenticatedUser = (t, user) => {
    t.mock.method(User, "findById", () => ({
        select: async () => user
    }));
};

// Helper: mock paginated threshold retrieval
const mockThresholdFind = (t, thresholds = [validThreshold], total = 1) => {
    const query = {
        populate: () => query,
        sort: () => query,
        skip: () => query,
        limit: async () => thresholds
    };

    t.mock.method(Threshold, "find", () => query);
    t.mock.method(Threshold, "countDocuments", async () => total);
};

// 1. Admin successfully creates threshold
test("ADMIN should create a threshold successfully", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);

    t.mock.method(Threshold, "create", async (data) => ({
        ...data,
        _id: THRESHOLD_ID
    }));

    const response = await request(app)
        .post("/api/thresholds")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
            deviceId: " DEVICE-TEST-001 ",
            parameter: " Temperature ",
            minValue: 20,
            maxValue: 80
        });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.threshold.deviceId, "DEVICE-TEST-001");
    assert.equal(response.body.threshold.parameter, "Temperature");
    assert.equal(response.body.threshold.minValue, 20);
    assert.equal(response.body.threshold.maxValue, 80);
});

// 2. Operator cannot create threshold
test("OPERATOR should not be allowed to create a threshold", async (t) => {
    mockAuthenticatedUser(t, mockOperator);

    const response = await request(app)
        .post("/api/thresholds")
        .set("Authorization", `Bearer ${operatorToken}`)
        .send({
            deviceId: "DEVICE-TEST-001",
            parameter: "Temperature",
            minValue: 20,
            maxValue: 80
        });

    assert.equal(response.status, 403);
    assert.equal(response.body.success, false);
});

// 3. Missing authentication
test("Threshold creation should reject missing authentication", async () => {
    const response = await request(app)
        .post("/api/thresholds")
        .send({
            deviceId: "DEVICE-TEST-001",
            parameter: "Temperature",
            minValue: 20,
            maxValue: 80
        });

    assert.equal(response.status, 401);
});

// 4. Reject missing threshold fields
test("Threshold creation should reject missing fields", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);

    const response = await request(app)
        .post("/api/thresholds")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
            deviceId: "",
            parameter: "Temperature",
            minValue: 20,
            maxValue: 80
        });

    assert.equal(response.status, 400);
});

// 5. Reject invalid numeric values
test("Threshold creation should reject non-numeric values", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);

    const response = await request(app)
        .post("/api/thresholds")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
            deviceId: "DEVICE-TEST-001",
            parameter: "Temperature",
            minValue: "invalid",
            maxValue: 80
        });

    assert.equal(response.status, 400);
});

// 6. Reject minimum greater than maximum
test("Threshold creation should reject invalid ranges", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);

    const response = await request(app)
        .post("/api/thresholds")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
            deviceId: "DEVICE-TEST-001",
            parameter: "Temperature",
            minValue: 100,
            maxValue: 50
        });

    assert.equal(response.status, 400);
});

// 7. Duplicate threshold
test("Threshold creation should reject duplicate records", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);

    t.mock.method(Threshold, "create", async () => {
        const error = new Error("Duplicate threshold");
        error.code = 11000;
        throw error;
    });

    const response = await request(app)
        .post("/api/thresholds")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
            deviceId: "DEVICE-TEST-001",
            parameter: "Temperature",
            minValue: 20,
            maxValue: 80
        });

    assert.equal(response.status, 409);
});

// 8. Admin and Operator can view thresholds
for (const [role, token, user] of [
    ["ADMIN", adminToken, mockAdmin],
    ["OPERATOR", operatorToken, mockOperator]
]) {
    test(`${role} should retrieve thresholds`, async (t) => {
        mockAuthenticatedUser(t, user);
        mockThresholdFind(t);

        const response = await request(app)
            .get("/api/thresholds")
            .set("Authorization", `Bearer ${token}`);

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);
        assert.equal(response.body.count, 1);
        assert.equal(response.body.thresholds.length, 1);
    });
}

// 9. Operator cannot update threshold
test("OPERATOR should not be allowed to update thresholds", async (t) => {
    mockAuthenticatedUser(t, mockOperator);

    const response = await request(app)
        .put(`/api/thresholds/${THRESHOLD_ID}`)
        .set("Authorization", `Bearer ${operatorToken}`)
        .send({
            minValue: 25,
            maxValue: 85
        });

    assert.equal(response.status, 403);
});

// 10. Admin successfully updates threshold
test("ADMIN should update a threshold successfully", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);

    t.mock.method(Threshold, "findByIdAndUpdate", async (id, data) => ({
        ...validThreshold,
        ...data
    }));

    const response = await request(app)
        .put(`/api/thresholds/${THRESHOLD_ID}`)
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
            minValue: 25,
            maxValue: 85
        });

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.threshold.minValue, 25);
    assert.equal(response.body.threshold.maxValue, 85);
});

// 11. Reject invalid threshold ID during update
test("Threshold update should reject invalid ID", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);

    const response = await request(app)
        .put("/api/thresholds/invalid-id")
        .set("Authorization", `Bearer ${adminToken}`)
        .send({
            minValue: 25,
            maxValue: 85
        });

    assert.equal(response.status, 400);
});

// 12. Operator cannot delete threshold
test("OPERATOR should not be allowed to delete thresholds", async (t) => {
    mockAuthenticatedUser(t, mockOperator);

    const response = await request(app)
        .delete(`/api/thresholds/${THRESHOLD_ID}`)
        .set("Authorization", `Bearer ${operatorToken}`);

    assert.equal(response.status, 403);
});

// 13. Admin successfully deletes threshold
test("ADMIN should delete a threshold successfully", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);

    t.mock.method(Threshold, "findByIdAndDelete", async () => validThreshold);

    const response = await request(app)
        .delete(`/api/thresholds/${THRESHOLD_ID}`)
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
});

// 14. Reject invalid threshold ID during deletion
test("Threshold deletion should reject invalid ID", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);

    const response = await request(app)
        .delete("/api/thresholds/invalid-id")
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 400);
});

// 15. Pagination metadata
test("Threshold retrieval should return pagination metadata", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);
    mockThresholdFind(t, [validThreshold], 25);

    const response = await request(app)
        .get("/api/thresholds?page=2&limit=10")
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.page, 2);
    assert.equal(response.body.limit, 10);
    assert.equal(response.body.total, 25);
    assert.equal(response.body.totalPages, 3);
});

// 16. Invalid pagination
test("Threshold retrieval should reject invalid pagination", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);

    const response = await request(app)
        .get("/api/thresholds?page=-1")
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
});

// 17. Limit above maximum
test("Threshold retrieval should reject limits above 100", async (t) => {
    mockAuthenticatedUser(t, mockAdmin);

    const response = await request(app)
        .get("/api/thresholds?limit=200")
        .set("Authorization", `Bearer ${adminToken}`);

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);
});
