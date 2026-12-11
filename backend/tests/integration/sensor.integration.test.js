const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const jwt = require("jsonwebtoken");
const request = require("supertest");

const {
    connectTestDB,
    disconnectTestDB
} = require("../helpers/testDb");

const app = require("../../app");

const User = require("../../models/User");
const Sensor = require("../../models/Sensor");
const Alert = require("../../models/Alert");
const Threshold = require("../../models/Threshold");

const devicePrefix = `SENSOR-TEST-${randomUUID()}`;

const deviceIds = {
    normal: `${devicePrefix}-NORMAL`,
    high: `${devicePrefix}-HIGH`,
    low: `${devicePrefix}-LOW`,
    rollback: `${devicePrefix}-ROLLBACK`
};

let testUser;
let token;

const createThreshold = async (deviceId) => {
    return Threshold.create({
        deviceId,
        parameter: "Temperature",
        minValue: 25,
        maxValue: 75,
        updatedBy: testUser._id
    });
};

before(async () => {
    await connectTestDB();

    await Promise.all([
        User.init(),
        Sensor.init(),
        Alert.init(),
        Threshold.init()
    ]);

    testUser = await User.create({
        name: "Sensor Integration Tester",
        email: `sensor-${randomUUID()}@thresholdiq.test`,
        password: "temporary-test-password-hash",
        role: "OPERATOR"
    });

    token = jwt.sign(
        { id: testUser._id },
        process.env.JWT_SECRET,
        { expiresIn: "10m" }
    );

    await Promise.all([
        createThreshold(deviceIds.normal),
        createThreshold(deviceIds.high),
        createThreshold(deviceIds.low),
        createThreshold(deviceIds.rollback)
    ]);
});

after(async () => {
    try {
        await Promise.all([
            Sensor.deleteMany({
                deviceId: { $in: Object.values(deviceIds) }
            }),
            Alert.deleteMany({
                deviceId: { $in: Object.values(deviceIds) }
            }),
            Threshold.deleteMany({
                deviceId: { $in: Object.values(deviceIds) }
            })
        ]);

        if (testUser?._id) {
            await User.deleteOne({ _id: testUser._id });
        }

        console.log("Temporary sensor integration data cleaned up");
    } finally {
        await disconnectTestDB();
    }
});

test("Sensor API should reject requests without authentication", async () => {
    const response = await request(app)
        .post("/api/sensors/readings")
        .send({
            deviceId: deviceIds.normal,
            parameter: "Temperature",
            value: 50
        });

    assert.equal(response.status, 401);
    assert.equal(response.body.success, false);
});

test("Sensor API should store a NORMAL reading without creating an alert", async () => {
    const response = await request(app)
        .post("/api/sensors/readings")
        .set("Authorization", `Bearer ${token}`)
        .send({
            deviceId: deviceIds.normal,
            parameter: "Temperature",
            value: 50
        });

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.sensor.status, "NORMAL");
    assert.equal(response.body.alert, null);

    const savedSensor = await Sensor.findById(response.body.sensor._id);

    assert.ok(savedSensor);
    assert.equal(savedSensor.value, 50);

    const alertCount = await Alert.countDocuments({
        deviceId: deviceIds.normal
    });

    assert.equal(alertCount, 0);
});

test("Sensor API should create a HIGH alert when the value exceeds the maximum", async () => {
    const response = await request(app)
        .post("/api/sensors/readings")
        .set("Authorization", `Bearer ${token}`)
        .send({
            deviceId: deviceIds.high,
            parameter: "Temperature",
            value: 90
        });

    assert.equal(response.status, 201);
    assert.equal(response.body.sensor.status, "HIGH");
    assert.ok(response.body.alert);
    assert.equal(response.body.alert.alertType, "HIGH");
    assert.equal(response.body.alert.status, "ACTIVE");

    const savedAlert = await Alert.findById(response.body.alert._id);

    assert.ok(savedAlert);
    assert.equal(savedAlert.value, 90);
});

test("Sensor API should create a LOW alert when the value is below the minimum", async () => {
    const response = await request(app)
        .post("/api/sensors/readings")
        .set("Authorization", `Bearer ${token}`)
        .send({
            deviceId: deviceIds.low,
            parameter: "Temperature",
            value: 10
        });

    assert.equal(response.status, 201);
    assert.equal(response.body.sensor.status, "LOW");
    assert.ok(response.body.alert);
    assert.equal(response.body.alert.alertType, "LOW");
    assert.equal(response.body.alert.status, "ACTIVE");

    const savedAlert = await Alert.findById(response.body.alert._id);

    assert.ok(savedAlert);
    assert.equal(savedAlert.value, 10);
});

test("Sensor API should retrieve readings for an authenticated operator", async () => {
    const response = await request(app)
        .get("/api/sensors/readings")
        .set("Authorization", `Bearer ${token}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.ok(Array.isArray(response.body.readings));

    const testReading = response.body.readings.find(
        reading => reading.deviceId === deviceIds.normal
    );

    assert.ok(testReading);
});

test("Sensor transaction should roll back the reading if alert creation fails", async (t) => {
    t.mock.method(Alert, "create", async () => {
        throw new Error("Simulated alert creation failure");
    });

    const response = await request(app)
        .post("/api/sensors/readings")
        .set("Authorization", `Bearer ${token}`)
        .send({
            deviceId: deviceIds.rollback,
            parameter: "Temperature",
            value: 90
        });

    assert.equal(response.status, 500);
    assert.equal(response.body.success, false);

    const sensorCount = await Sensor.countDocuments({
        deviceId: deviceIds.rollback
    });

    const alertCount = await Alert.countDocuments({
        deviceId: deviceIds.rollback
    });

    assert.equal(sensorCount, 0);
    assert.equal(alertCount, 0);
});
