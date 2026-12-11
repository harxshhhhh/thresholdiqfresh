
const { test } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");

const app = require("../app");

test("GET / should return the ThresholdIQ API health response", async () => {
    const response = await request(app).get("/");

    assert.equal(response.status, 200);

    assert.deepEqual(response.body, {
        success: true,
        message: "ThresholdIQ API is running"
    });
});
