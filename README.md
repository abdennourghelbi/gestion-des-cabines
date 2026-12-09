# Clinix — Offline-First Medical Clinic Management System

**Clinix** (`gestion-des-cabines`) is a full-stack, offline-first clinic management platform engineered for medical practices operating over a Local Area Network (LAN). It digitizes the entire clinical workflow—from patient appointment booking via QR code and waiting-room queue orchestration to electronic medical records (EMR), printable prescriptions, financial accounting, and action auditing—without requiring an internet connection.

> **Language & Localization:** The application interface and domain models are written in **French** (`fr-FR`, `Africa/Algiers` timezone, currency in `DA`), tailored for local clinical deployment.

---

## System Architecture

Clinix uses a multi-client architecture orchestrated with **Docker Compose** on the clinic's main server PC (Doctor's workstation), serving both packaged **Windows Electron desktop clients** and a **mobile-friendly web portal** over the local network:

```mermaid
flowchart LR
    subgraph Clients["LAN & Local Clients"]
        Doc["Doctor Desktop App<br/>(Electron + React)"]
        Sec["Secretary Desktop App<br/>(Electron + React)"]
        Pat["Patient Smartphone<br/>(QR Code / Browser)"]
    end

    subgraph Docker["Docker Compose Stack (Server PC)"]
        FE["clinix_frontend<br/>Nginx :80"]
        Portal["clinix_portal<br/>Nginx :5174"]
        API["clinix_backend<br/>Django + Gunicorn :8000"]
        DB[("clinix_db<br/>PostgreSQL 16")]
    end

    Doc -->|HTTP :8000 / :80| API
    Sec -->|LAN IP :8000 / :80| API
    Pat -->|LAN IP :5174| Portal
    Portal -->|/api/* reverse proxy| API
    FE -->|/api/* reverse proxy| API
    API -->|psycopg2| DB
```

### Deployed Services

| Service / Client | Technology | Port | Role |
| :--- | :--- | :--- | :--- |
| **`clinix_db`** | PostgreSQL 16 Alpine | `5432` (internal) | Persistent storage for patients, appointments, prescriptions, finances, and audit logs (`clinix_postgres_data` volume) |
| **`clinix_backend`** | Django 5.1, DRF, SimpleJWT, Gunicorn | `8000` | REST API, JWT authentication, business rules, signal-based audit logging, and media serving |
| **`clinix_frontend`** | React 19, TypeScript, Vite, Nginx 1.27 | `80` | Web serving & `/api/*` reverse proxy for doctor/secretary dashboards |
| **`clinix_portal`** | React 19, TypeScript, Vite, React Router 7, Nginx 1.27 | `5174` | Public QR-code booking portal (`/prendre-rdv`), live appointment tracker (`/tracker/:id`), and anonymized queue screen (`/liste-rdv`) |
| **Desktop Clients** | Electron 42 + `electron-builder` (NSIS) | — | Standalone Windows installers for **Clinix - Cabinet Médical** and **Clinix - Secrétaire** configured via `config.json` |

---

## Key Features

### 1. Doctor Workspace (`MEDECIN`)
- **Live Waiting Room Queue:** Real-time queue synchronization (5-second polling) showing checked-in patients, consultation state transitions (`EN_ATTENTE` → `PRESENT` → `EN_CONSULT` → `TERMINE`), and one-click consultation completion with billing amount entry.
- **Electronic Medical Records (EMR):** Patient registry with search and date filtering, anthropometric data (height, weight), medical history (`antecedents`), and chronological consultation records (`Consultation`) with dynamic vital-sign metrics (`ConsultationMetric`).
- **Prescriptions & Personal Catalogs:** Reusable personal catalogs for medications (`Medicament`) and lab analyses (`Analyse`), plus a printable prescription builder (`Ordonnance`) with native Electron/browser print support.
- **Financial Analytics & Reporting:** Interactive `Recharts` visualizations, expense tracking (`Depense` across 7 categories), revenue vs. expense breakdown, net profit calculation, and outstanding patient debt tracking.
- **Audit Trail & Staff Oversight:** Automatic activity logging (`ActivityLog`) capturing `CREATE`, `UPDATE`, `DELETE`, `CANCEL`, and `RESCHEDULE` events alongside secretary productivity metrics.

### 2. Secretary Workspace (`SECRETAIRE`)
- **Appointment & Calendar Management:** Daily/monthly calendar views, appointment creation, cancellation, and rescheduling.
- **Drag-and-Drop Queue Control:** Interactive waiting-room ordering (`LiveQueue`) with instant position persistence (`reorder-queue`).
- **Installment Payment & Cash Register:** Support for partial or full consultation payments (`PaiementTranche`) via cash (`ESPECE`), card (`CARTE`), or check (`CHEQUE`), with role-scoped daily cash register totals and transaction history.

### 3. Patient Self-Service QR Portal (`front-web`)
- **QR Code Booking (`/prendre-rdv`):** Patients connected to the clinic's Wi-Fi scan a printed QR code to view available 30-minute slots (`09:00`–`17:00`) and book appointments tagged `[QR]`.
- **Live Queue Tracker (`/tracker/:id`):** Real-time status updates, queue number tracking, and self-service rescheduling/cancellation.
- **Waiting Room Display (`/liste-rdv`):** Anonymized live queue board (e.g., `Surname F.`) protecting patient privacy on shared screens.

---

## Technical Highlights

- **Database-Level Concurrency & Integrity:** Uses PostgreSQL partial `UniqueConstraint` rules in `appointments/models.py` to prevent double-booked time slots (excluding cancelled appointments) and enforce at most one active `EN_CONSULT` session per doctor per day.
- **Query Optimization:** Leverages `select_related`, `prefetch_related`, and database-level `Sum` annotations (`annotated_montant_paye`) to avoid N+1 query overhead when computing payment balances across appointment lists, combined with persistent PostgreSQL connections (`CONN_MAX_AGE = 600`).
- **Transparent Audit Logging:** Combines a custom `ThreadLocalUserMiddleware` (`backend/core/middleware.py`) with Django model signals (`backend/users/signals.py`) so every sensitive clinical or financial mutation is automatically attributed to the responsible user.
- **Zero-Config LAN Resolution:** The web portal resolves API requests relative to `window.location.hostname` behind Nginx's `/api/` reverse proxy, eliminating hardcoded IP issues and CORS failures on patient smartphones.
- **Runtime-Configurable Desktop Builds:** Packaged Electron clients load `SERVER_URL` from an external `config.json` adjacent to the executable (`app.getPath('exe')`), allowing the same installer to target `localhost` (Doctor PC) or a static LAN IP (Secretary PC).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Python 3.12, Django 5.1.1, Django REST Framework 3.15.2, SimpleJWT 5.3.1, Gunicorn 22.0.0, WhiteNoise 6.7.0, Pillow 10.4.0 |
| **Database** | PostgreSQL 16 (`psycopg2-binary`) |
| **Staff Frontend & Desktop** | React 19, TypeScript 6, Vite 8, Electron 42, `electron-builder`, Recharts 3, Lucide React, React Hot Toast |
| **Patient Web Portal** | React 19, TypeScript 6, Vite 8, React Router DOM 7, Axios |
| **Infrastructure & Ops** | Docker, Docker Compose (`3.9`), Nginx 1.27 Alpine, Windows `.bat` / `.vbs` deployment scripts |

---

## Repository Structure

```text
gestion-des-cabines/
├── backend/                     # Django REST API & business logic
│   ├── appointments/            # Appointments, LiveQueue, EMR, Prescriptions, Public QR APIs
│   ├── core/                    # Project settings, URL routing, ThreadLocalUserMiddleware
│   ├── finance/                 # Expenses (Depense), installment payments (PaiementTranche), stats/reports
│   ├── patients/                # Base patient/consultation schemas
│   ├── users/                   # Custom email-based User, Medecin, Secretaire, ActivityLog & signals
│   ├── Dockerfile               # Multi-stage Python 3.12 + Gunicorn image
│   └── requirements.txt
├── frontend/                    # Doctor & Secretary React + Electron application
│   ├── src/
│   │   ├── api/                 # Typed API clients (auth, appointments, finance)
│   │   ├── components/          # Dashboards, PrescriptionTab, FinanceView, ActivityLogView, Catalogs
│   │   └── types/               # Shared TypeScript interfaces
│   ├── main.cjs                 # Electron main process (runtime config.json, native print IPC, CSP)
│   ├── preload.cjs              # Sandboxed IPC bridge
│   ├── electron-builder.secretaire.json
│   ├── nginx.conf
│   ├── Dockerfile
│   └── package.json
├── front-web/                   # Public QR-code Patient Portal & Waiting Room display
│   ├── src/pages/               # PublicBooking, LiveTracker
│   ├── src/ListeRdv.tsx         # Anonymized live queue display
│   ├── nginx.conf
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml           # Full 4-container LAN production stack
├── guide_installation_terrain.md# On-site LAN & static IP deployment guide (French)
├── LANCER_CLINIX.bat            # Windows server startup helper
├── ARRETER_CLINIX.bat           # Graceful container shutdown helper
└── INSTALL_SECRETAIRE.bat       # Secretary workstation setup script
```

---

## Getting Started

### Option 1: Full Stack via Docker Compose (Recommended)

**Prerequisites:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) (with WSL2 enabled on Windows).

1. **Clone the repository:**
   ```bash
   git clone https://github.com/<your-username>/gestion-des-cabines.git
   cd gestion-des-cabines
   ```

2. **Create `.env.prod` in the project root** (this file is gitignored and required by `docker-compose.yml`):
   ```env
   POSTGRES_DB=clinique_db
   POSTGRES_USER=postgres
   POSTGRES_PASSWORD=your_secure_password
   DJANGO_SECRET_KEY=your_django_secret_key
   DJANGO_DEBUG=False
   DJANGO_ALLOWED_HOSTS=*
   ```

3. **Build and launch all services:**
   ```bash
   docker compose up -d --build
   ```
   The backend container automatically waits for PostgreSQL to become healthy, applies database migrations, and starts Gunicorn.

4. **Access the applications:**
   - **Staff Web App (Doctor / Secretary):** `http://localhost` (or `http://<SERVER_LAN_IP>` from another PC on the LAN)
   - **Django REST API & Admin:** `http://localhost:8000/api/` · `http://localhost:8000/admin/`
   - **Patient QR Booking Portal:** `http://<SERVER_LAN_IP>:5174/prendre-rdv`
   - **Public Waiting Room Display:** `http://<SERVER_LAN_IP>:5174/liste-rdv`

For step-by-step on-site clinic setup (router DHCP IP reservation, QR code generation, and client workstation setup), see [guide_installation_terrain.md](guide_installation_terrain.md).

---

### Option 2: Local Development Setup

#### Backend (Django)
Requires Python 3.12+ and a local PostgreSQL instance.
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

#### Staff Frontend & Electron Desktop App (`frontend`)
Requires Node.js 20+.
```bash
cd frontend
npm install
npm run dev        # Web dev server (Vite)
npm run start      # Concurrent Vite + Electron desktop dev mode
```

To package standalone Windows NSIS installers:
```bash
npm run dist:medecin      # Builds "Clinix - Cabinet Médical"
npm run dist:secretaire   # Builds "Clinix - Secrétaire"
```

#### Patient Web Portal (`front-web`)
```bash
cd front-web
npm install
npm run dev        # Runs Vite exposed on LAN (--host)
```

---

## API Endpoints Overview

| Prefix | Module | Capabilities |
| :--- | :--- | :--- |
| `/api/users/` | `users` | Doctor registration, JWT login/refresh, secretary creation, profile updates, activity logs, secretary KPIs |
| `/api/appointments/` | `appointments` | Appointment CRUD, live queue & reordering, consultation completion, patient EMR, vitals metrics, medication/analysis catalogs, prescriptions, and public QR endpoints (`/public/*`) |
| `/api/finance/` | `finance` | Expense management (`depenses/`), role-scoped financial statistics (`stats/`), and date-range profit/debt reports (`report/`) |

---

## Roadmap & Potential Improvements

- **Automated Test Suite:** Add unit and integration tests across `users`, `appointments`, and `finance` (currently scaffolded with empty `tests.py` files) plus end-to-end UI tests.
- **Real-Time Push Updates:** Replace 5s/10s HTTP polling with WebSockets (Django Channels) for instant waiting-room synchronization.
- **Automated Encrypted Backups:** Schedule automated `pg_dump` snapshots of the `clinix_postgres_data` volume to external/local backup media.
- **Hardened CORS & TLS:** Add optional local HTTPS (mkcert / self-signed Nginx TLS) and strict LAN subnet configuration for production clinics.
