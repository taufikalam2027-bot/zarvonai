# ZARVON AI

A premium, private creative workspace and the early foundation of an independently developed AI platform.

## Current working foundation
- Chat-style ZARVON workspace with a local starter assistant for basic creative ideas, prompt structures, tool guidance and safe arithmetic calculations.
- If the hosted chat connection is unavailable, the app falls back to its own transparent local rules-based assistant; it does not pretend this is a trained language model.
- The local calculator parses arithmetic expressions without `eval` or executing user-supplied code.
- A plus (+) create menu in chat for Image, Video, 3D, Character, Story & Prompt, Self Model Lab and My Creations.
- Responsive React/Vite dashboard with name-only public sign-in for members and a separate password-protected owner/admin role.
- Creative workspaces for image, 3D, video, character and story planning.
- Interactive 360-degree GLB/GLTF viewer for user-uploaded 3D assets.
- **Self Model Lab:** train a small feed-forward classification network on numeric CSV data.
- Model training runs in a dedicated browser Web Worker, keeping the interface responsive.
- A class-balanced holdout split provides a validation estimate separate from training accuracy.
- Trained model weights can be exported as JSON and are restored from the same browser's local storage.

## AI chat engine (Gemini)

The chat interface now calls a server-side Vercel Function at `/api/chat`. The provider key is never sent to the browser. The function uses Google's Gemini 3.8 Flash model and keeps recent conversation turns in the request; it does not train on conversations or create permanent memory.

Required Vercel environment variable:
- `GOOGLE_API_KEY` — a Google Gemini API key stored as a Secret for Production (and Preview/Development if needed). Do not use a `VITE_` prefix and never commit the key.

After adding the Secret, redeploy the project. The chat API requires a signed-in ZARVON session and applies basic per-instance request limits. Provider quotas and pricing depend on the Google account/project and current plan.

## Run locally
```bash
npm install
npm run dev
```

## Self Model Lab
Upload a CSV with a header row, numeric feature columns and one categorical target column. Choose the target and train. Each target class needs at least two examples; the current trainer requires at least 20 rows. The model is a small experimental classifier with one hidden layer. Validation accuracy is only an estimate and is not proof that a model will perform well on new real-world data.

## What is not implemented yet
- Native text generation / conversational language model (the local fallback is rules-based, not a foundation model).
- Native image generation.
- Native text-to-3D or image-to-3D generation.
- Native video generation.
- Realistic character generation.
- GPU-backed training jobs, datasets with provenance/versioning, experiment tracking and a model registry.
- Persistent cloud creations gallery.
- Official OAuth publishing integrations for YouTube, Facebook or TikTok.

The studio pages are currently preparation interfaces, not functioning generative engines. The 3D studio can preview uploaded GLB/GLTF files. No Tripo or other third-party generation API is configured.

## Roadmap for independently owned models
1. Build a consent-aware dataset ingestion, validation and versioning pipeline.
2. Provision GPU compute and durable model/artifact storage.
3. Train and evaluate small task-specific models before attempting larger generative systems.
4. Add checkpointing, experiment tracking, model registry and repeatable evaluation.
5. Serve models through authenticated inference endpoints with quotas, monitoring and abuse protection.
6. Develop separate text, image, 3D and video model research tracks.

A website alone cannot create a foundation model. High-quality generative systems require large curated datasets, substantial GPU compute, careful evaluation, and reliable serving infrastructure. The current classifier is a real first training exercise, not a substitute for those systems.

## Vercel deployment and security
The frontend deploys on Vercel. Large model training should run on a dedicated GPU worker rather than a Vercel serverless function.

Required server-side Vercel environment variables:
- `ZARVON_SESSION_SECRET` — unique random secret of at least 32 characters.
- `ZARVON_ADMIN_PASSWORD` — private Owner/Admin password of at least 16 characters.

Public members enter a display name only. Names are not verified, so anyone can impersonate another display name; do not use name-only sessions to protect private user data. Owner/Admin login is separate and requires the private password. Never commit or share that password.

Never commit real secrets or expose them through `VITE_*` frontend variables. The current in-memory throttling is per serverless instance; shared global rate limiting is still needed before public launch. Name-only public access is not identity verification. Admin features require the separately configured password.
