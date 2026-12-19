# ZARVON AI

A premium futuristic dark creative workspace built with React and Vite.

## Current foundation
- Responsive dashboard and studio navigation
- Image, 3D, video and fictional character studio interfaces
- Story and prompt drafting utility
- Interactive 360-degree GLB/GLTF preview
- Private workspace authentication
- **ZARVON Self Model Lab:** train a small feed-forward neural classifier in the browser from a numeric CSV dataset, run predictions, and export trained weights as JSON.

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## Self Model Lab (first working milestone)
Open **Self Model Lab** in the dashboard. Upload a CSV with a header row, numeric feature columns, and one categorical target column. Select the target and train. The browser trains a small neural network (one hidden layer) locally; no external AI API or Tripo account is used. You can test predictions and export the trained model JSON. A copy is saved in that browser's local storage.

This is a genuine but small classification model. It is not a generative text, image, 3D or video model. Browser training is suitable for small datasets and experiments, not large foundation-model training.

## Roadmap for native generative models
1. Dataset ingestion, validation, versioning and consent/provenance checks.
2. GPU-backed training jobs and durable model artifact storage.
3. Evaluation, checkpointing, experiment tracking and model registry.
4. Separate native generative model projects for text, image, 3D and video.
5. Inference APIs with authentication, quotas and monitoring.

A website alone cannot train large generative models. Those require GPU compute, substantial curated datasets, storage and a model-serving environment. The current Self Model Lab is the first local training milestone; it does not pretend that 3D/video generation is already implemented.

## Vercel
The frontend deploys on Vercel. Large model training should run on a separate GPU worker/service rather than a Vercel serverless function.

## Private workspace protection
- Signed HttpOnly SameSite=Strict session cookie; 6-hour expiry.
- Private access code and session secret are server-side environment variables.
- Basic throttling is in-memory per serverless instance; add shared global rate limiting before wider public access.

Required Vercel variables:
- `ZARVON_ACCESS_CODE`
- `ZARVON_SESSION_SECRET`

Never commit secrets to GitHub. No Tripo API key is required or used by the Self Model Lab.
