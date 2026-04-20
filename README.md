# AI-Powered Context-Aware Smart Access Control System

A complete distributed, production-grade system with Mobile-Centric Identity, an AI Decision Engine, and a Real-time Digital Twin Simulation.

Status: **Complete**

---

## 1. Full System Architecture Explanation

The architecture is divided into 4 main decoupled but fully integrated microservices, orchestrated via REST and WebSockets.

### Event Flow:
1. **User action:** The user explicitly requests access via the **Flutter Mobile App**. Context parameters (time of day, device proximity via BLE/GPS simulation, and trusted device MAC binding) are sent.
2. **Backend Authentication:** The **Node.js (Express)** backend verifies the active JWT token to assert the user's role (Owner/Guest/Admin/Unknown).
3. **AI Inference:** The Backend forwards the contextual security matrix to the **Python AI Engine (Flask + Scikit-learn)**.
4. **AI Decision Logic:** The ML model evaluates the pattern to predict standard behavior vs. anomalous access. It outputs a decision (`ALLOW`, `DENY`, `ALERT`, `LIMITED`) alongside a mathematically determined confidence score and Feature feature-based Explainable AI (XAI) reason.
5. **Orchestration & Validation:** The Backend executes a corresponding Home Automation scenario (e.g., unlocking the door, dimming lights, silencing alarms) and permanently writes the event to **MongoDB**.
6. **Real-time Synchronization:** A **WebSocket Server** broadcasts the state delta to all connected clients.
7. **Digital Twin Representation:** The **React Dashboard** instantly visualizes the new state with animations, alerts, and detailed terminal trails.

---

## 2. Folder Structure

```
/Users/arnav/RNTBCI
├── backend/                  # Node.js + Express Backend
│   ├── package.json
│   ├── .env
│   └── src/
│       ├── server.js         # Entry point & Express setup
│       ├── middleware/       # JWT Auth & Role-based Access Control
│       ├── models/           # Mongoose schemas (User, Device, AccessLog, Alert)
│       ├── routes/           # REST endpoints (auth, access, logs)
│       ├── services/         # Device state manager and scenario execution
│       └── websocket/        # Real-time WebSocket manager
│
├── ai-engine/                # Python + Flask AI Decision Engine
│   ├── app.py                # Flask API server exposing prediction
│   ├── model_engine.py       # Scikit-learn decision tree & XAI logic
│   └── requirements.txt      # Python dependencies
│
├── digital-twin/             # React (Vite) Visual Simulation & Dashboard
│   ├── package.json
│   ├── index.html
│   ├── vite.config.js
│   ├── .env
│   └── src/
│       ├── main.jsx          # React initialization
│       ├── App.jsx           # Main shell and component routing
│       ├── index.css         # Control Régie 88 Military-grade Design System
│       ├── animations.css    # Complex SVG and CSS Animations
│       ├── api/api.js        # Typed HTTP/REST client
│       ├── components/       # Digital Twin, Logs, auth components
│       └── hooks/            # useWebSocket real-time hook
│
└── mobile-app/               # Flutter Mobile Client
    ├── pubspec.yaml          
    └── lib/
        └── main.dart         # Flutter state, WS, and Dashboard screens
```

---

## 3. MongoDB Schema Design

The central datastore acts as the source of truth for all modules.

1. **`users` Collection**: Stores Identities, JWT credentials, Roles (owner, admin, guest) and trusted device bindings (`deviceId`). Manages OTP parameters.
2. **`devices` Collection**: Dynamic state representing hardware (`type: 'door'`, `locked: true`).
3. **`access_logs` Collection**: Read-only ledger of historical decisions containing the exact `context`, returned AI `decision`, XAI `explanation`, ML `confidence` score, and any resulting hardware actions.
4. **`alerts` Collection**: Independent stream of high-priority operational exceptions (e.g., camera failure) or `DENY/ALERT` anomalies.

---

## 4. API Contract

### AI Engine (Python -> Backend)
**`POST http://localhost:5001/predict`**
*   **Request:**
    ```json
    {
      "user_role": "owner",
      "time_of_day": "day",
      "proximity": "near",
      "trusted_device": true
    }
    ```
*   **Response:**
    ```json
    {
      "decision": 1,
      "decision_label": "ALLOW",
      "confidence": 0.85,
      "explanation": "User is registered OWNER with full system access | Access attempted during DAY hours | TRUSTED device | DECISION: ALLOW",
      "probabilities": { "ALLOW": 0.85, "DENY": 0.1, "ALERT": 0.05, "LIMITED": 0 }
    }
    ```

### Main Backend API (Frontend/Mobile -> Node)
*   **`POST /api/auth/login`**: Send `{email, password}` -> Get `JWT token`.
*   **`POST /api/access/request`**: Protected by JWT. Simulates the user tapping "Unlock" on mobile. Runs the AI loop.
*   **`POST /api/access/simulate-failure`**: Triggers OTP fallback scenario.
*   **`GET /api/logs`**: Retrieves all access events.

---

## 5. Step-by-Step Setup Instructions

### Prerequisites
*   Node.js v18+ & npm
*   Python 3.9+
*   MongoDB running locally (port 27017)
*   Flutter SDK

### 1. Backend Service
```bash
cd backend
npm install
npm start
# Server runs on http://localhost:3000
# WebSocket runs on ws://localhost:3000
```

### 2. Digital Twin (React)
```bash
cd digital-twin
npm install
npm run dev
# Dashboard runs on http://localhost:5173
```

### 3. AI Engine (Python)
```bash
cd ai-engine
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python app.py
# AI service runs on http://localhost:5001
```

### 4. Mobile App (Flutter)
```bash
cd mobile-app
flutter pub get
flutter run -d macos # Or an emulator
```

---

## 6. Demo Script for Presentation

**Scenario 1: Normal Authorized Entry (Owner)**
1. Open the Digital Twin and the Mobile App side-by-side.
2. In the Mobile App, tap **"TAP TO UNLOCK"** (sends Owner context + trusted device).
3. **Observe the Twin:** The AI engine fires (terminal logs show `ALLOW` with 95% confidence). The door unlocks (Green), lights turn ON (Yellow), and the alarm disarms.
4. **Conclusion:** Contextual ML verifies standard logic perfectly.

**Scenario 2: Anomaly Detection (Intruder)**
1. In the Digital Twin, go to the "Simulation" tab.
2. Change the parameters to: `Role: Unknown`, `Time: Night`, `Proximity: Near`, `Trusted Device: False` and click "Execute Simulation".
3. **Observe:** The AI correctly blocks access. The terminal flags `Threat: HIGH`. The system automatically triggers the Perimeter Alarm (blinking red), locks all doors, and generates a critical alert notification on the screen.

**Scenario 3: Fallback Redundancies (Camera Failure -> OTP)**
1. In the top-right of the dashboard, click the specific "Camera" icon to trigger a manual failure override (`simulate-failure`).
2. **Observe:** A global broadcast immediately renders the camera OFFLINE on the graph.
3. Automatically, an OTP overlay locks the screen securely in a fallback authentication protocol, protecting against spoofing if the main hardware logic goes down.
