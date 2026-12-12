
// ==========================================
// ThresholdIQ - Main Application Controller
// ==========================================

let currentUser = JSON.parse(
    localStorage.getItem("thresholdiq_user") || "null"
);

// DOM helper
const $ = (id) => document.getElementById(id);

// Independent pagination state for each dashboard section
const PAGE_SIZE = 10;

const paginationState = {
    thresholds: { page: 1, totalPages: 1 },
    alerts: { page: 1, totalPages: 1 },
    readings: { page: 1, totalPages: 1 }
};

// ==========================================
// Authentication and UI
// ==========================================

function showMessage(elementId, message, success = false) {
    const element = $(elementId);

    element.textContent = message;
    element.style.color = success ? "#16a36a" : "#dc4655";
}

function showLogin() {
    $("authSection").classList.remove("hidden");
    $("dashboardSection").classList.add("hidden");
    $("logoutBtn").classList.add("hidden");
    $("userName").textContent = "";
}

function showDashboard() {
    $("authSection").classList.add("hidden");
    $("dashboardSection").classList.remove("hidden");
    $("logoutBtn").classList.remove("hidden");

    $("userName").textContent =
        `${currentUser.name} (${currentUser.role})`;

    const isAdmin = currentUser.role === "ADMIN";

    $("dashboardTitle").textContent = isAdmin
        ? "Administrator Dashboard"
        : "Operator Dashboard";

    $("dashboardSubtitle").textContent = isAdmin
        ? "Manage thresholds, sensors and alerts."
        : "Monitor sensor readings and manage alerts.";

    $("adminPanel").classList.toggle("hidden", !isAdmin);
    $("operatorPanel").classList.toggle("hidden", isAdmin);
}

// ==========================================
// Pagination Controls
// ==========================================

function updatePaginationControls(section, response) {
    const state = paginationState[section];

    const totalPages = Math.max(
        1,
        Number(response.totalPages) || 1
    );

    state.totalPages = totalPages;

    const page = Math.min(
        Math.max(1, Number(response.page) || state.page),
        totalPages
    );

    state.page = page;

    const prefix = section === "readings"
        ? "reading"
        : section === "thresholds"
            ? "threshold"
            : "alert";

    const previousButton = $(`${prefix}Prev`);
    const nextButton = $(`${prefix}Next`);
    const pageInfo = $(`${prefix}PageInfo`);

    if (pageInfo) {
        pageInfo.textContent = `Page ${page} of ${totalPages}`;
    }

    if (previousButton) {
        previousButton.disabled = page <= 1;
    }

    if (nextButton) {
        nextButton.disabled = page >= totalPages;
    }
}

function changePage(section, direction) {
    const state = paginationState[section];
    const nextPage = state.page + direction;

    if (nextPage < 1 || nextPage > state.totalPages) {
        return;
    }

    state.page = nextPage;
    loadDashboard();
}

function bindPaginationControls() {
    const controls = [
        ["thresholdPrev", "thresholds", -1],
        ["thresholdNext", "thresholds", 1],
        ["alertPrev", "alerts", -1],
        ["alertNext", "alerts", 1],
        ["readingPrev", "readings", -1],
        ["readingNext", "readings", 1]
    ];

    controls.forEach(([elementId, section, direction]) => {
        const button = $(elementId);

        if (button) {
            button.addEventListener("click", () => {
                changePage(section, direction);
            });
        }
    });
}

// ==========================================
// Login
// ==========================================

$("loginForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    try {
        const credentials = {
            email: $("loginEmail").value.trim(),
            password: $("loginPassword").value
        };

        const response = await loginAccount(credentials);

        localStorage.setItem("thresholdiq_token", response.token);
        localStorage.setItem(
            "thresholdiq_user",
            JSON.stringify(response.user)
        );

        currentUser = response.user;

        resetPagination();

        $("loginForm").reset();

        showDashboard();
        await loadDashboard();

    } catch (error) {
        showMessage("authMessage", error.message);
    }
});

// ==========================================
// Registration
// ==========================================

$("registerForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    try {
        const userData = {
            name: $("registerName").value.trim(),
            email: $("registerEmail").value.trim(),
            password: $("registerPassword").value
        };

        await registerAccount(userData);

        showMessage(
            "authMessage",
            "Registration successful! Please login.",
            true
        );

        $("registerForm").reset();

        $("registerForm").classList.add("hidden");
        $("loginForm").classList.remove("hidden");

        $("registerTab").classList.remove("active");
        $("loginTab").classList.add("active");

        $("loginEmail").value = userData.email;

    } catch (error) {
        showMessage("authMessage", error.message);
    }
});

// ==========================================
// Authentication Tabs
// ==========================================

$("loginTab").addEventListener("click", () => {
    $("loginForm").classList.remove("hidden");
    $("registerForm").classList.add("hidden");

    $("loginTab").classList.add("active");
    $("registerTab").classList.remove("active");

    showMessage("authMessage", "");
});

$("registerTab").addEventListener("click", () => {
    $("registerForm").classList.remove("hidden");
    $("loginForm").classList.add("hidden");

    $("registerTab").classList.add("active");
    $("loginTab").classList.remove("active");

    showMessage("authMessage", "");
});

// ==========================================
// Logout
// ==========================================

$("logoutBtn").addEventListener("click", () => {
    localStorage.removeItem("thresholdiq_token");
    localStorage.removeItem("thresholdiq_user");

    currentUser = null;
    resetPagination();

    showLogin();
});

// ==========================================
// Dashboard Data
// ==========================================

function resetPagination() {
    Object.values(paginationState).forEach((state) => {
        state.page = 1;
        state.totalPages = 1;
    });
}

async function loadDashboard() {
    try {
        const [thresholdData, alertData, readingData] =
            await Promise.all([
                getThresholds(
                    paginationState.thresholds.page,
                    PAGE_SIZE
                ),
                getAlerts(
                    paginationState.alerts.page,
                    PAGE_SIZE
                ),
                getSensorReadings(
                    paginationState.readings.page,
                    PAGE_SIZE
                )
            ]);

        const thresholds = thresholdData.thresholds || [];
        const alerts = alertData.alerts || [];
        const readings = readingData.readings || [];

        updatePaginationControls("thresholds", thresholdData);
        updatePaginationControls("alerts", alertData);
        updatePaginationControls("readings", readingData);

        // Statistics use complete backend counts.
        $("totalReadings").textContent =
            readingData.total ?? readings.length;

        $("activeAlerts").textContent =
            alertData.activeCount
            ?? alerts.filter(
                alert => alert.status === "ACTIVE"
                    || alert.status === "active"
            ).length;

        $("normalReadings").textContent =
            readingData.normalCount
            ?? readings.filter(
                reading => reading.status === "NORMAL"
            ).length;

        $("totalThresholds").textContent =
            thresholdData.total ?? thresholds.length;

        renderThresholds(thresholds);
        renderAlerts(alerts);
        renderReadings(readings);

    } catch (error) {
        console.error("Dashboard loading error:", error.message);
        alert("Unable to load dashboard: " + error.message);
    }
}

// ==========================================
// Threshold Management
// ==========================================

$("thresholdForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    try {
        const thresholdData = {
            deviceId: $("thresholdDeviceId").value.trim(),
            parameter: $("thresholdParameter").value.trim(),
            minValue: Number($("minValue").value),
            maxValue: Number($("maxValue").value)
        };

        if (thresholdData.minValue >= thresholdData.maxValue) {
            throw new Error(
                "Minimum value must be smaller than maximum value."
            );
        }

        await createThreshold(thresholdData);

        $("thresholdForm").reset();

        showMessage(
            "thresholdMessage",
            "Threshold saved successfully.",
            true
        );

        paginationState.thresholds.page = 1;
        await loadDashboard();

    } catch (error) {
        showMessage("thresholdMessage", error.message);
    }
});

function renderThresholds(thresholds) {
    const table = $("thresholdTable");
    table.innerHTML = "";

    if (thresholds.length === 0) {
        table.innerHTML =
            '<tr><td colspan="5">No thresholds configured.</td></tr>';
        return;
    }

    thresholds.forEach((threshold) => {
        const row = document.createElement("tr");

        const device = document.createElement("td");
        device.textContent = threshold.deviceId;

        const parameter = document.createElement("td");
        parameter.textContent = threshold.parameter;

        const minimum = document.createElement("td");
        minimum.textContent = threshold.minValue;

        const maximum = document.createElement("td");
        maximum.textContent = threshold.maxValue;

        const actions = document.createElement("td");

        if (currentUser.role === "ADMIN") {
            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";

            deleteButton.addEventListener("click", () => {
                deleteThresholdRecord(threshold._id);
            });

            actions.appendChild(deleteButton);
        } else {
            actions.textContent = "View only";
        }

        row.append(device, parameter, minimum, maximum, actions);
        table.appendChild(row);
    });
}

async function deleteThresholdRecord(id) {
    if (!confirm("Are you sure you want to delete this threshold?")) {
        return;
    }

    try {
        await deleteThreshold(id);

        paginationState.thresholds.page = 1;

        await loadDashboard();
        alert("Threshold deleted successfully.");

    } catch (error) {
        alert(error.message);
    }
}

// ==========================================
// Sensor Reading Submission
// ==========================================

$("readingForm").addEventListener("submit", async (event) => {
    event.preventDefault();

    try {
        const readingData = {
            deviceId: $("readingDeviceId").value.trim(),
            parameter: $("readingParameter").value.trim(),
            value: Number($("readingValue").value)
        };

        if (!Number.isFinite(readingData.value)) {
            throw new Error("Enter a valid numeric sensor value.");
        }

        const response = await submitSensorReading(readingData);

        $("readingForm").reset();

        showMessage(
            "readingMessage",
            response.message || "Reading submitted successfully.",
            true
        );

        paginationState.readings.page = 1;
        paginationState.alerts.page = 1;

        await loadDashboard();

    } catch (error) {
        showMessage("readingMessage", error.message);
    }
});

// ==========================================
// Alert Severity Colours
// ==========================================

function getSeverityClass(severity) {
    const value = String(severity || "").toUpperCase();

    if (value === "HIGH") {
        return "severity-badge severity-high";
    }

    if (value === "LOW") {
        return "severity-badge severity-low";
    }

    if (value === "NORMAL") {
        return "severity-badge severity-normal";
    }

    return "severity-badge";
}

// ==========================================
// Alert Management
// ==========================================

function renderAlerts(alerts) {
    const table = $("alertTable");
    table.innerHTML = "";

    if (alerts.length === 0) {
        table.innerHTML =
            '<tr><td colspan="6">No alerts available.</td></tr>';
        return;
    }

    alerts.forEach((alert) => {
        const row = document.createElement("tr");

        const device = document.createElement("td");
        device.textContent = alert.deviceId;

        const parameter = document.createElement("td");
        parameter.textContent = alert.parameter || "-";

        const value = document.createElement("td");
        value.textContent = alert.value;

        const type = document.createElement("td");

        const severityBadge = document.createElement("span");
        const severity = alert.alertType || alert.severity || "-";

        severityBadge.className = getSeverityClass(severity);
        severityBadge.textContent = severity;

        type.appendChild(severityBadge);

        const status = document.createElement("td");
        status.textContent = alert.status;

        const actions = document.createElement("td");

        if (alert.status === "ACTIVE") {
            const acknowledgeButton =
                document.createElement("button");

            acknowledgeButton.textContent = "Acknowledge";

            acknowledgeButton.addEventListener("click", () => {
                updateAlertStatus(
                    alert._id,
                    "acknowledge"
                );
            });

            actions.appendChild(acknowledgeButton);

        } else if (alert.status === "ACKNOWLEDGED") {
            const resolveButton =
                document.createElement("button");

            resolveButton.textContent = "Resolve";

            resolveButton.addEventListener("click", () => {
                updateAlertStatus(
                    alert._id,
                    "resolve"
                );
            });

            actions.appendChild(resolveButton);

        } else {
            actions.textContent = "Completed";
        }

        if (
            alert.status === "active"
            || alert.status === "resolved"
        ) {
            actions.textContent = "Legacy alert";
        }

        row.append(device, parameter, value, type, status, actions);
        table.appendChild(row);
    });
}

async function updateAlertStatus(id, action) {
    try {
        if (action === "acknowledge") {
            await acknowledgeAlert(id);
        } else if (action === "resolve") {
            await resolveAlert(id);
        }

        await loadDashboard();

    } catch (error) {
        alert(error.message);
    }
}

// ==========================================
// Sensor Reading History
// ==========================================

function renderReadings(readings) {
    const table = $("readingTable");
    table.innerHTML = "";

    if (readings.length === 0) {
        table.innerHTML =
            '<tr><td colspan="5">No sensor readings available.</td></tr>';
        return;
    }

    readings.forEach((reading) => {
        const row = document.createElement("tr");

        const device = document.createElement("td");
        device.textContent = reading.deviceId;

        const parameter = document.createElement("td");
        parameter.textContent = reading.parameter || "-";

        const value = document.createElement("td");
        value.textContent = reading.value;

        const status = document.createElement("td");

        const statusBadge = document.createElement("span");
        statusBadge.className = getSeverityClass(reading.status);
        statusBadge.textContent = reading.status;

        status.appendChild(statusBadge);

        const recordedAt = document.createElement("td");
        recordedAt.textContent = new Date(
            reading.recordedAt || reading.createdAt
        ).toLocaleString();

        row.append(device, parameter, value, status, recordedAt);
        table.appendChild(row);
    });
}

// ==========================================
// Dark Mode
// ==========================================

const savedTheme = localStorage.getItem("thresholdiq_theme");

if (savedTheme === "dark") {
    document.body.classList.add("dark-mode");
    $("themeToggle").textContent = "☀️";
}

$("themeToggle").addEventListener("click", () => {
    document.body.classList.toggle("dark-mode");

    const darkMode = document.body.classList.contains("dark-mode");

    localStorage.setItem(
        "thresholdiq_theme",
        darkMode ? "dark" : "light"
    );

    $("themeToggle").textContent = darkMode ? "☀️" : "🌙";
});

// ==========================================
// Application Initialization
// ==========================================

async function initializeApp() {
    bindPaginationControls();

    if (!getToken() || !currentUser) {
        showLogin();
        return;
    }

    showDashboard();
    await loadDashboard();
}

initializeApp();
