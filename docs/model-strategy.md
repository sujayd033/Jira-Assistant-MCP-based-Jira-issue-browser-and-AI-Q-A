# Model strategy and limitations

## Dataset

MVTec AD contains industrial product and texture categories with defect-free training images and test images containing various defect types. The dataset is designed for unsupervised anomaly detection and localization.

## Recommended initial approach

Use a one-class industrial anomaly detection pipeline:

1. Train only on defect-free images from a selected MVTec AD category.
2. Extract local and global image features using a pretrained backbone.
3. Model the distribution of normal features.
4. At inference, compute anomaly scores and identify high-scoring patches.
5. Calibrate a threshold using validation data and report precision, recall, F1-score, AUROC, and localization metrics where labels support them.

A reconstruction-based autoencoder is useful as an educational baseline but may struggle with subtle defects and can reconstruct anomalies. A feature-distribution or normalizing-flow approach is generally a stronger industrial baseline. EfficientAD and PatchCore-style methods are relevant production-oriented references, but their implementations and licenses must be reviewed before adoption.

## YOLO role

YOLO is appropriate for supervised object detection when the dataset provides bounding-box labels for products, components, scratches, cracks, or other objects. MVTec AD pixel-level defect masks do not directly provide the supervised box labels YOLO needs. YOLO should not be presented as the primary MVTec AD anomaly detector unless a suitable converted dataset and evaluation protocol are created.

## Required evaluation

Report category-wise and aggregate:

- Image-level AUROC and average precision
- Pixel-level AUROC and PRO where available
- Precision, recall, and F1 at the selected operating threshold
- Confusion matrix at the selected threshold
- Inference latency and model size

## Current status

No weights have been trained or downloaded in this workspace. The dashboard and inspection screens are Phase 1 UI work and use simulated values explicitly. Training instructions will be added with the `training/` pipeline.
