
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

const User = require("../../models/User");
const Threshold = require("../../models/Threshold");

const {
    connectTestDB,
    disconnectTestDB
} = require("../helpers/testDb");

const testDeviceId = `TEST-${randomUUID()}`;

let testUserId;

before(async () => {
    await connectTestDB();

    await Threshold.init();

    const user = await User.create({
        name: "Threshold Integration Tester",
        email: `threshold-${randomUUID()}@thresholdiq.test`,
        password: "temporary-test-password-hash",
        role: "ADMIN"
    });

    testUserId = user._id;
});

after(async () => {
    try {
        await Threshold.deleteMany({
            deviceId: testDeviceId
        });

        if (testUserId) {
            await User.deleteOne({ _id: testUserId });
        }

        console.log("Temporary threshold test data cleaned up");
    } finally {
        await disconnectTestDB();
    }
});

test("MongoDB should create and retrieve a threshold", async () => {
    const threshold = await Threshold.create({
        deviceId: testDeviceId,
        parameter: "Temperature",
        minValue: 25,
        maxValue: 75,
        updatedBy: testUserId
    });

    assert.ok(threshold._id);
    assert.equal(threshold.deviceId, testDeviceId);
    assert.equal(threshold.minValue, 25);
    assert.equal(threshold.maxValue, 75);

    const savedThreshold = await Threshold.findOne({
        deviceId: testDeviceId,
        parameter: "Temperature"
    });

    assert.ok(savedThreshold);
    assert.equal(savedThreshold.updatedBy.toString(), testUserId.toString());
});

test("MongoDB should reject an invalid threshold range", async () => {
    await assert.rejects(
        Threshold.create({
            deviceId: testDeviceId,
            parameter: "Humidity",
            minValue: 80,
            maxValue: 20,
            updatedBy: testUserId
        }),
        error => error.name === "ValidationError"
    );
});

test("MongoDB should prevent duplicate device and parameter thresholds", async () => {
    await assert.rejects(
        Threshold.create({
            deviceId: testDeviceId,
            parameter: "Temperature",
            minValue: 30,
            maxValue: 90,
            updatedBy: testUserId
        }),
        error => error.code === 11000
    );
});
