# VisionLine Factory Intelligence

AI-powered smart factory monitoring and quality inspection platform.

## Phase 1 status

Phase 1 establishes the production-style project structure and the React/Tailwind dashboard. The frontend uses clearly labeled simulated sample data until the FastAPI inference service and MongoDB persistence are connected.

## Architecture

```text
React dashboard
  -> FastAPI REST/WebSocket API
    -> image preprocessing and model inference service
      -> trained anomaly detection weights
    -> MongoDB inspection records
```

## Folder structure

- `frontend/`: React, Vite, Tailwind CSS, Recharts dashboard
- `backend/`: FastAPI APIs and service integration
- `models/`: trained model artifacts and manifests
- `datasets/`: local dataset configuration and downloaded data
- `training/`: dataset preparation, training, and evaluation scripts
- `utils/`: shared preprocessing and reporting utilities
- `docs/`: architecture, dataset, training, API, and deployment documentation

## Run the frontend

```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173`.

## Important modeling note

No model has been trained in this workspace yet. Do not treat dashboard values or inspection outputs as real predictions. Train and evaluate a model using the MVTec AD pipeline documented in `docs/model-strategy.md` before enabling production inference.

## Next phases

1. Add FastAPI health, upload, inspection, history, analytics, and report endpoints.
2. Add MongoDB persistence with clear fallback behavior for local development.
3. Add image preprocessing, anomaly scoring, defect localization, and evaluation metrics.
4. Connect upload and live camera inspection flows to real inference.
5. Add CSV/PDF report generation and deployment configuration.
