<p align="center">
  <img src="assets/visionline-logo.svg" width="84" alt="VisionLine logo" />
</p>

<h1 align="center">VisionLine Factory Intelligence</h1>

<p align="center">
  <strong>AI-powered smart factory monitoring and quality inspection platform</strong><br />
  Computer vision, industrial dashboards, inspection history, and reporting workflows for modern manufacturing teams.
</p>

<p align="center">
  <a href="https://github.com/sujayd033/cv-inspection-project/actions/workflows/frontend.yml">
    <img alt="Frontend CI" src="https://github.com/sujayd033/cv-inspection-project/actions/workflows/frontend.yml/badge.svg" />
  </a>
  <img alt="Frontend" src="https://img.shields.io/badge/Frontend-React%2019%20%C2%B7%20Vite%208%20%C2%B7%20Tailwind%204-8b5cf6" />
  <img alt="Backend" src="https://img.shields.io/badge/Backend-FastAPI%20%C2%B7%20MongoDB-0f766e" />
  <img alt="Model" src="https://img.shields.io/badge/Model-Anomaly%20Detection%20%C2%B7%20MVTec%20AD-7c3aed" />
  <img alt="Status" src="https://img.shields.io/badge/Status-Phase%201%20Dashboard%20UI-f59e0b" />
</p>

<p align="center">
  <a href="#quick-start">Quick start</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#what-is-implemented">What is implemented</a> ·
  <a href="#model-strategy">Model strategy</a> ·
  <a href="#roadmap">Roadmap</a> ·
  <a href="#documentation">Documentation</a>
</p>

> [!NOTE]
> **Honest project status:** Phase 1 delivers the project structure and a production-style React dashboard. No model has been trained yet, so dashboard metrics, inspection results, and camera controls are explicitly labeled as simulated until the FastAPI inference service and MongoDB persistence are connected.

## Why this project

VisionLine is designed to demonstrate practical industrial AI engineering: clean frontend architecture, API boundaries, computer vision pipelines, anomaly detection, inspection traceability, and reporting. It is intentionally honest about model readiness instead of presenting demo values as real predictions.

## What is implemented

| Area | Status | Details |
| --- | --- | --- |
| Factory dashboard | Implemented | KPI cards, Recharts activity chart, defect distribution, line-health metrics |
| AI quality inspection UI | Implemented | Multi-image upload, drag-and-drop, preview cards, simulated inspection state |
| Live camera UI | Implemented | Start/stop controls, stream status, frame summary placeholders |
| Inspection history | Implemented | Searchable/filterable sample records table |
| Reports UI | Implemented | CSV/PDF report cards with backend dependency states |
| FastAPI backend | Planned | Health, upload, inspection, history, analytics, reports endpoints |
| MongoDB persistence | Planned | Inspection records, timestamps, model metadata, confidence scores |
| Computer vision pipeline | Planned | MVTec AD preprocessing, anomaly scoring, localization, evaluation |

## Architecture

```mermaid
flowchart LR
  Operator([Factory operator]) --> UI[React dashboard]
  UI --> API[FastAPI service]
  API --> CV[Computer vision pipeline]
  CV --> Model[(Trained anomaly model)]
  API --> DB[(MongoDB inspection records)]
  API --> Reports[CSV / PDF reports]
  Camera[Line camera / webcam] --> API
```

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, Tailwind CSS 4, React Router, Recharts, Lucide |
| Backend | Python, FastAPI, Pydantic |
| Computer vision | OpenCV, PyTorch, scikit-image/OpenCV preprocessing, anomaly detection |
| Database | MongoDB |
| Dataset | MVTec AD industrial anomaly detection dataset |
| CI | GitHub Actions frontend lint/build workflow |

## Project structure

```text
.
├── frontend/          # React + Vite + Tailwind dashboard
├── backend/           # FastAPI APIs and service integration
├── models/            # Model manifests and trained artifacts
├── datasets/          # Dataset configuration and downloaded data
├── training/          # Training, evaluation, and experiment scripts
├── utils/             # Shared preprocessing/reporting utilities
├── docs/              # Architecture, model strategy, API, deployment docs
├── assets/            # README and repository assets
└── .github/           # CI workflows
```

## Quick start

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173`.

### Verification

```powershell
cd frontend
npm run lint
npm run build
```

### Backend

The FastAPI backend is the next implementation phase. Planned commands will be documented in `backend/README.md` once the service, environment variables, and MongoDB connection flow are implemented.

## Model strategy

MVTec AD is an industrial anomaly detection dataset, not a conventional supervised defect-classification dataset. The recommended initial approach is a one-class anomaly detector trained on defect-free images, with anomaly scores, localization masks, calibrated thresholds, and category-wise evaluation.

YOLO is useful for supervised object/component detection when bounding-box labels exist, but it is not the primary MVTec AD anomaly detector. See [`docs/model-strategy.md`](docs/model-strategy.md) for the detailed rationale and limitations.

## Roadmap

- [x] Phase 1: project structure and frontend dashboard
- [x] Purple industrial UI theme and responsive navigation
- [x] Frontend lint/build CI workflow
- [ ] Phase 2: FastAPI backend and MongoDB integration
- [ ] Phase 3: MVTec AD dataset preparation and anomaly model training
- [ ] Phase 4: real image upload inference and defect overlays
- [ ] Phase 5: live webcam inspection stream
- [ ] Phase 6: analytics, inspection history, CSV/PDF reports
- [ ] Phase 7: deployment, monitoring, and production hardening

## Documentation

- [`docs/architecture.md`](docs/architecture.md) — system architecture and data flow
- [`docs/model-strategy.md`](docs/model-strategy.md) — MVTec AD modeling approach and limitations
- [`frontend/README.md`](frontend/README.md) — frontend commands and current scope
- [`README.md`](README.md) — project overview

## Development notes

- Simulated data is intentionally labeled throughout the UI.
- No trained weights are committed; model artifacts belong in `models/` and are ignored by `.gitignore`.
- Dataset downloads and raw data are ignored by `.gitignore`; document the download process instead of committing large data.
- Keep API boundaries clean so the frontend can move from simulated data to real inference without redesigning the UI.
