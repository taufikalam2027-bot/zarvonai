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
The studio UI and local 3D file preview are implemented. Actual image, text-to-3D, image-to-3D and video generation are not connected yet; these require external provider APIs and secure server-side routes. Social publishing requires official OAuth, approved platform permissions and server-side token storage. Never put secret API keys in frontend code or commit them to GitHub.

## Vercel
Import this repository into Vercel. Framework: Vite. Build command: `npm run build`. Output directory: `dist`.