# Cloud Cost Optimization (FinOps) Dashboard

Full-stack web application (`Node.js + Express` backend API and `React + Vite + Tailwind CSS` frontend) for monitoring multi-cloud expenditure, identifying idle or underutilized cloud assets, and simulating 70% rightsizing savings across AWS, Azure, and GCP.

## Project Structure

```text
finops-dashboard/
├── backend/
│   ├── mockData.js
│   ├── package.json
│   └── server.js
└── frontend/
    ├── index.html
    ├── package.json
    ├── postcss.config.js
    ├── tailwind.config.js
    ├── vite.config.js
    └── src/
        ├── App.jsx
        ├── index.css
        └── main.jsx
```

## Quick Start

### 1. Run the Backend API
```bash
cd finops-dashboard/backend
npm install
npm start
```
The Express server runs at `http://localhost:5000` with `/api/resources`.

### 2. Run the React Frontend
```bash
cd finops-dashboard/frontend
npm install
npm run dev
```
Open the local Vite URL printed in the terminal (default `http://localhost:5173`).
