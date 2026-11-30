# System architecture

## Goals

Build a modular industrial inspection platform that separates presentation, API orchestration, computer vision inference, and persistence.

## Runtime components

### Frontend

React and Vite provide the dashboard, inspection workflow, live-camera controls, history views, and report generation UI. Tailwind CSS provides the responsive industrial interface. Recharts renders analytics.

### Backend API

FastAPI exposes REST endpoints for health checks, image upload, inspection requests, inspection history, analytics, and reports. It validates requests, stores metadata, and delegates inference to the computer vision service.

### Computer vision service

The service will load approved model artifacts, preprocess images, run inference, normalize outputs, and return structured predictions including status, defect categories, confidence, and localization metadata.

### Persistence

MongoDB will store inspection records, image references or object storage keys, timestamps, product identifiers, model metadata, defect results, and confidence scores.

## Model strategy

MVTec AD is an anomaly detection dataset with defect-free training images and labeled defective test images. It is not a conventional multi-class object detection dataset. Therefore, a one-class anomaly detector is a more appropriate initial architecture than forcing YOLO to classify every defect type.

Candidate approaches include a pretrained feature extractor with a normalizing-flow or patch-distribution model, or a reconstruction-based model such as a carefully implemented autoencoder or EfficientAD-style architecture. The selected approach must be trained and evaluated before production claims are made. YOLO can later be added for explicit component or product localization when a suitable labeled dataset exists.

## Data flow

1. The user uploads an image or starts a camera stream.
2. The frontend sends the image or frame reference to the API.
3. FastAPI validates the request and forwards it to the inference service.
4. The service preprocesses the image, computes anomaly evidence, and optionally localizes anomalous regions.
5. The API persists the inspection record and returns prediction metadata.
6. The dashboard renders overlays, confidence, status, analytics, and history.

## Safety and honesty requirements

The application must clearly distinguish simulated/demo results from real model predictions. Missing model weights must produce an explicit unavailable state rather than fabricated confidence scores.
