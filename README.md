
# ThresholdIQ
## Threshold-Based Alert Management System

ThresholdIQ is a full-stack web application designed to monitor numeric sensor readings and automatically generate alerts whenever configured threshold limits are violated.

The system provides role-based access for administrators and operators, persistent database storage, and an alert management workflow.

## 1. Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | JSON Web Token (JWT) |
| Password Security | bcryptjs |
| Version Control | Git and GitHub |

## 2. User Roles and Permissions

### ADMIN
- Log in through the administrator account.
- Create, view, update and delete threshold configurations.
- View sensor readings.
- View all generated alerts.
- Acknowledge and resolve alerts.

### OPERATOR
- Register and log in.
- Submit numeric sensor readings.
- View configured thresholds.
- View sensor reading history.
- View generated alerts.
- Acknowledge and resolve alerts.

**Note:** Public registration creates OPERATOR accounts. Administrator accounts are provisioned separately.

## 3. Core Features

- User registration and login.
- JWT-based authentication.
- Role-based authorization.
- Dynamic threshold configuration.
- Sensor reading submission and storage.
- Automatic LOW and HIGH alert generation.
- Normal reading identification.
- Alert acknowledgement and resolution.
- MongoDB persistence.
- Responsive dashboard.
- Dark and light theme support.

## 4. Alert Evaluation Logic

The backend compares each submitted sensor value against the saved threshold for the corresponding device and parameter.

| Condition | Reading Status | Alert |
|---|---|---|
| Value below minimum | LOW | LOW alert |
| Value within limits | NORMAL | No alert |
| Value above maximum | HIGH | HIGH alert |

### Alert Lifecycle

ACTIVE → ACKNOWLEDGED → RESOLVED

Only acknowledged alerts can be resolved.

## 5. Project Structure

```text
ThresholdIQ/
│
├── backend/
│   ├── config/
│   │   └── db.js
│   ├── controllers/
│   │   ├── alertController.js
│   │   ├── authController.js
│   │   ├── sensorController.js
│   │   └── thresholdController.js
│   ├── middleware/
│   │   └── authMiddleware.js
│   ├── models/
│   │   ├── Alert.js
│   │   ├── Sensor.js
│   │   ├── Threshold.js
│   │   └── User.js
│   ├── routes/
│   │   ├── alertRoutes.js
│   │   ├── authRoutes.js
│   │   ├── sensorRoutes.js
│   │   └── thresholdRoutes.js
│   ├── scripts/
│   │   └── createAdmin.js
│   ├── .env
│   ├── package.json
│   └── server.js
│
├── frontend/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── api.js
│   │   └── app.js
│   └── index.html
│
├── .gitignore
└── README.md
```

## 6. Database Collections

The application uses MongoDB with the following collections:

### Users
Stores user account information, including name, email, hashed password and role.

### Thresholds
Stores device ID, parameter, minimum value, maximum value and the administrator who configured the threshold.

### Sensors
Stores device readings, parameter, numeric value, evaluation status, submitting user and recording timestamp.

### Alerts
Stores alert type, device ID, parameter, triggering value, threshold snapshot, alert status and acknowledgement/resolution information.

## 7. API Endpoints

Base URL: `http://localhost:5000/api`

### Authentication

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Register an Operator |
| POST | `/auth/login` | User login |

### Threshold Management

| Method | Endpoint | Access |
|---|---|---|
| POST | `/thresholds` | ADMIN |
| GET | `/thresholds` | ADMIN, OPERATOR |
| PUT | `/thresholds/:id` | ADMIN |
| DELETE | `/thresholds/:id` | ADMIN |

### Sensor Management

| Method | Endpoint | Access |
|---|---|---|
| POST | `/sensors/readings` | ADMIN, OPERATOR |
| GET | `/sensors/readings` | ADMIN, OPERATOR |

### Alert Management

| Method | Endpoint | Access |
|---|---|---|
| GET | `/alerts` | ADMIN, OPERATOR |
| PATCH | `/alerts/:id/acknowledge` | ADMIN, OPERATOR |
| PATCH | `/alerts/:id/resolve` | ADMIN, OPERATOR |

All protected endpoints require a valid JWT bearer token.

## 8. Environment Configuration

Create a `.env` file inside the backend directory.

Configure the following variables:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secure_jwt_secret
```

Never upload `.env` or expose database credentials and JWT secrets publicly.

## 9. Installation and Execution

### Prerequisites

- Node.js and npm
- MongoDB Atlas account or accessible MongoDB database
- Git
- Visual Studio Code

### Step 1: Clone the Repository

```bash
git clone https://github.com/harxshhhhh/thresholdiqfresh.git
cd thresholdiqfresh
```

### Step 2: Install Backend Dependencies

```bash
cd backend
npm install
```

### Step 3: Configure Environment Variables

Create the backend `.env` file and configure the MongoDB URI and JWT secret.

### Step 4: Start the Backend

```bash
npm run dev
```

The backend runs on:

`http://localhost:5000`

### Step 5: Launch the Frontend

Open `frontend/index.html` using the VS Code Live Server extension.

The frontend communicates with the backend at:

`http://localhost:5000/api`

## 10. Testing

The following functionality has been tested:

- User registration and login.
- Admin and Operator authorization.
- Threshold creation, retrieval, updating and deletion.
- Sensor reading submission.
- Automatic LOW and HIGH alert generation.
- Normal reading handling.
- Alert acknowledgement and resolution.
- Invalid alert transition rejection.
- Unauthenticated API access rejection.
- Frontend and backend integration.
- Dashboard data persistence after refresh.
- Dark and light theme switching.

## 11. Deployment Information

- GitHub Repository: https://github.com/harxshhhhh/thresholdiqfresh
- Frontend Deployment: https://thresholdiq-frontend.onrender.com?utm_source=chatgpt.com
- Backend Deployment: https://thresholdiq-backend.onrender.com?utm_source=chatgpt.com
- Hosting: Render
- Database: MongoDB Atlas

## 12. Project Status

Core backend and frontend functionality implemented and tested.

Deployment and final submission preparation are pending.
