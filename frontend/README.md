# VisionLine Frontend

React dashboard for the smart factory monitoring and quality inspection platform.

## Stack

- React 19
- Vite 8
- Tailwind CSS 4
- React Router
- Recharts
- Lucide icons

## Commands

```powershell
cd frontend
npm install
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173`.

Other useful commands:

```powershell
npm run lint
npm run build
npm run preview
```

## Current scope

The frontend currently includes the dashboard shell, analytics page, inspection upload UI, live-camera simulation controls, inspection history, and report cards. Metrics and inspection results are explicitly labeled as simulated until the FastAPI inference service and MongoDB persistence are connected.
