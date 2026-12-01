# VaultFlow — Personal Finance Tracker

A full-stack personal finance management web application built with **React**, **Tailwind CSS**, **Chart.js**, **Python Flask**, and **SQLite**.

## Key Features
- **Landing Page**: Modern fintech introduction, live metric preview, and one-click demo access.
- **Authentication & Account Isolation**: Registration, secure login/logout using Flask HTTP-only sessions + `pbkdf2:sha256` password hashing, and password reset flow (`/forgot-password`).
- **Interactive Dashboard**: Total balance, monthly income/expenses, savings rate, 6-month cashflow bar chart, category expense doughnut chart, savings goals tracker, and budget guardrails.
- **Finance Management**: Full transaction CRUD with search/type/category/month filters, custom categories, monthly budget limits with overspending alerts, financial trend reports, and **one-click CSV export**.

## Tech Stack
| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS v4, React Router |
| Charts | Chart.js & react-chartjs-2 |
| Backend | Python Flask, Flask-CORS, Werkzeug Security |
| Database | SQLite (`backend/instance/finance.db`) |

## Local Development

### 1. Start the Flask Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```
The API server starts on `http://127.0.0.1:5001` and automatically initializes SQLite with a ready-to-use demo account (`demo@fintrack.edu` / `Demo@1234`).

### 2. Start the React Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Vite proxies `/api/*` requests directly to `http://127.0.0.1:5001`.

### 3. Run Backend Tests
```bash
backend/.venv/bin/pytest -v backend/tests/test_api.py
```

### 4. Production Build (Single-Server Render Deployment)
Build the React app into `frontend/dist/`, then run Flask with Gunicorn:
```bash
cd frontend && npm run build
cd ../backend && gunicorn -w 2 -b 0.0.0.0:5001 "app:create_app()"
```
Flask automatically serves `frontend/dist` when present.
