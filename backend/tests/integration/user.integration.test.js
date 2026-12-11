
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");

const User = require("../../models/User");
const {
    connectTestDB,
    disconnectTestDB
} = require("../helpers/testDb");

let createdUserId;

const testEmail = `integration-${randomUUID()}@thresholdiq.test`;

before(async () => {
    await connectTestDB();
});

after(async () => {
    try {
        if (createdUserId) {
            await User.deleteOne({ _id: createdUserId });
            console.log("Temporary test user cleaned up");
        }
    } finally {
        await disconnectTestDB();
    }
});

test("MongoDB should create and retrieve a test user", async () => {
    const user = await User.create({
        name: "Integration Test User",
        email: testEmail,
        password: "temporary-test-password-hash",
        role: "OPERATOR"
    });

    createdUserId = user._id;

    assert.ok(user._id);
    assert.equal(user.email, testEmail);
    assert.equal(user.role, "OPERATOR");

    const savedUser = await User.findById(user._id)
        .select("+password");

    assert.ok(savedUser);
    assert.equal(savedUser.name, "Integration Test User");
    assert.equal(savedUser.email, testEmail);
    assert.equal(savedUser.password, "temporary-test-password-hash");
});
