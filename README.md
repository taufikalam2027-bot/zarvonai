# ZARVON AI

A premium futuristic dark creative workspace built with React and Vite.

## Current foundation
- Responsive dashboard and studio navigation
- Image, 3D, video and fictional character studio interfaces
- Prompt composer and creative settings
- Story and prompt drafting utility
- Creations library and social publishing setup screens
- Interactive 360-degree GLB/GLTF preview in the 3D Studio (drag to rotate, scroll to zoom)

## Run locally
```bash
npm install
npm run dev
```

## Build
```bash
npm run build
```

## AI generation status
The studio UI and local 3D file preview are implemented. A secure Tripo text-to-3D server integration is in place and becomes active after the Tripo API key is configured. Image generation, image-to-3D and video generation are not connected yet; these require additional provider integrations. Social publishing requires official OAuth, approved platform permissions and server-side token storage. Never put secret API keys in frontend code or commit them to GitHub.

## Vercel
Import this repository into Vercel. Framework: Vite. Build command: `npm run build`. Output directory: `dist`.

## Tripo text-to-3D backend
The Vercel serverless endpoints are implemented:
- `POST /api/3d/generate` starts a text-to-3D task (H-series model, detailed geometry and PBR textures).
- `GET /api/3d/tasks/:taskId` checks task status and returns the generated GLB URL when ready.

To activate them, add `TRIPO_API_KEY` as a server-side Environment Variable in Vercel Project Settings. Do not commit the actual key. Generation availability and usage limits depend on the Tripo account and its current plan/credits.
## Private workspace protection
- The app shows an access-code sign-in screen.
- Sessions use a signed, HttpOnly, SameSite=Strict cookie and expire after 6 hours.
- 3D generation APIs require a valid session.
- Basic throttling is applied to login and generation requests. The current limiter is in-memory per serverless instance; it is a useful first guard, not a global quota system. Add a shared database/KV rate limiter before opening access to a wider audience.

## Vercel environment variables
Set these under Project Settings → Environment Variables, then redeploy:
- `ZARVON_ACCESS_CODE`: a private access code you choose. Do not share it publicly.
- `ZARVON_SESSION_SECRET`: a unique random secret of at least 32 characters.
- `TRIPO_API_KEY`: your Tripo API key.

Do not send these secrets in chat or commit them to GitHub. Without the variables, the sign-in and provider endpoints intentionally remain locked. The basic rate limiter is per serverless instance, so it is not a substitute for a shared global quota store.
