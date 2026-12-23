# Avatar Studio Pro

Production-grade, offline-capable Android 3D character creator and virtual influencer studio inspired by *Life Makeover*, built completely from scratch with Three.js, `@pixiv/three-vrm`, Capacitor 7, MediaPipe Tasks Vision, and WebCodecs `mp4-muxer`.

## Features

- **PBR Studio Renderer (`src/engine/scene.js`)**: `ACESFilmicToneMapping`, PCF soft shadows (`2048px`/`4096px` toggle), 4 procedural HDRI lighting moods (**Soft Beauty**, **Warm Golden**, **Cyberpunk Neon**, **Dramatic Rim**), touch orbit/pinch/pan controls, and dynamic `camera.setViewOffset()` framing above the drawer.
- **High-Poly Humanoid Rig & Morphs (`src/engine/character.js`)**: Continuous lofted anatomy with smooth normals, `@pixiv/three-vrm` `.vrm`/`.glb` import, **16 Face Sculpt** controls, **11 Body Sculpt** controls, and anatomical surface detail selector.
- **Subsurface Skin, Eyes & Hair (`src/engine/materials.js`)**: Custom peach/rose subsurface terminator shader, micro-pore normal map, concave radial iris behind refractive cornea dome (`ior: 1.376`), and anisotropic ombré hair across 5 styles.
- **Closet & 3-Zone Dye (`src/engine/wardrobe.js`)**: 22 outfits across 6 categories, Base Only toggle, independent 3-zone dyeing, 6 PBR fabric finishes, and opacity/sheer control.
- **Spring-Bone Physics & Animations (`src/engine/physics-anim.js`)**: Damped spring-bone solver, **12 Contrapposto Poses**, and **6 Looping Animations**.
- **Apple Liquid Glass Mobile UI (`src/ui/controls.js`)**: Scroll-safe `[-]` / `[+]` stepper rows (zero `<input type="range">` inside drawers), haptic feedback, press-and-hold auto-step, draggable drawer, Hide UI, and Hold to Compare.
- **Studio Tools (`src/studio/`)**: Image-to-3D portrait fitting (`FaceLandmarker`), 9:16/4:5/1:1 photoshoot guides + 4K PNG capture, and 2-stage local motion capture to `1080×1920` H.264 `.mp4`.

## Build & Android APK

```bash
npm install
npm run build
npx cap add android
npx cap sync android
```

Push to `main` to automatically trigger the **Build Android APK** GitHub Actions workflow.
