
const API_BASE_URL = "https://thresholdiq-backend.onrender.com/api";

// Get saved authentication token
function getToken() {
    return localStorage.getItem("thresholdiq_token");
}

// Build pagination query parameters
function getPaginationQuery(page = 1, limit = 10) {
    const params = new URLSearchParams({
        page: String(page),
        limit: String(limit)
    });

    return `?${params.toString()}`;
}

// Common API request handler
async function apiRequest(endpoint, options = {}) {
    const token = getToken();

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Something went wrong");
        }

        return data;

    } catch (error) {
        console.error("API Error:", error.message);
        throw error;
    }
}

// ==============================
// Authentication APIs
// ==============================

async function registerAccount(userData) {
    return apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify(userData)
    });
}

async function loginAccount(credentials) {
    return apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify(credentials)
    });
}

// ==============================
// Threshold APIs
// ==============================

async function getThresholds(page = 1, limit = 10) {
    return apiRequest(
        `/thresholds${getPaginationQuery(page, limit)}`
    );
}

async function createThreshold(thresholdData) {
    return apiRequest("/thresholds", {
        method: "POST",
        body: JSON.stringify(thresholdData)
    });
}

async function updateThreshold(id, thresholdData) {
    return apiRequest(`/thresholds/${id}`, {
        method: "PUT",
        body: JSON.stringify(thresholdData)
    });
}

async function deleteThreshold(id) {
    return apiRequest(`/thresholds/${id}`, {
        method: "DELETE"
    });
}

// ==============================
// Sensor APIs
// ==============================

async function submitSensorReading(readingData) {
    return apiRequest("/sensors/readings", {
        method: "POST",
        body: JSON.stringify(readingData)
    });
}

async function getSensorReadings(page = 1, limit = 10) {
    return apiRequest(
        `/sensors/readings${getPaginationQuery(page, limit)}`
    );
}

// ==============================
// Alert APIs
// ==============================

async function getAlerts(page = 1, limit = 10) {
    return apiRequest(
        `/alerts${getPaginationQuery(page, limit)}`
    );
}

async function acknowledgeAlert(id) {
    return apiRequest(`/alerts/${id}/acknowledge`, {
        method: "PATCH"
    });
}

async function resolveAlert(id) {
    return apiRequest(`/alerts/${id}/resolve`, {
        method: "PATCH"
    });
}
