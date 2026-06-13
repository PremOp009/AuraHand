# AuraHands ✋⚡

A futuristic AI-powered hand tracking web application with real-time gesture recognition, cinematic particle effects, and neon trails — all running in the browser.

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=flat&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=flat&logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=flat&logo=javascript&logoColor=black)
![MediaPipe](https://img.shields.io/badge/MediaPipe-00897B?style=flat&logo=google&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=flat&logo=threedotjs&logoColor=white)

## ✨ Features

- **Real-Time Hand Tracking** — MediaPipe Hands detecting up to 2 hands with 21 landmarks each
- **5 Gesture Recognition** — Open Palm, Fist, Peace Sign, Thumbs Up, Pointing
- **6 Visual Modes** — Cyberpunk Neon, Galaxy Universe, Fire Energy, Electric Lightning, Magic Aura, Hologram Grid
- **AI Reactive Colors** — Trail colors shift from blue/purple (slow) to red/orange (fast)
- **Particle Physics Engine** — 2500-particle object pool with velocity, gravity, friction, and trails
- **Procedural Sound Effects** — Synthesized audio via Web Audio API (no external files)
- **Screenshot & Video Recording** — Capture and download your creations
- **Bloom/Glow Post-Processing** — Cinematic neon glow effects
- **Portal Vortex Detection** — Draw circles to activate spinning portals
- **Finger Lightning** — Electric arcs between fingertips

## 🎮 Gesture → Mode Mapping

| Gesture | Visual Mode |
|---------|------------|
| 🖐️ Open Palm | Galaxy Universe |
| ✊ Fist | Fire Energy |
| ✌️ Peace Sign | Cyberpunk Neon |
| 👍 Thumbs Up | Electric Lightning |
| ☝️ Pointing | Hologram Grid |

## ⌨️ Keyboard Shortcuts

| Key | Action |
|-----|--------|
| `1`–`6` | Switch visual modes |
| `S` | Screenshot |
| `R` | Toggle recording |
| `F` | Fullscreen |

## 🚀 Getting Started

1. Clone the repo
   ```bash
   git clone https://github.com/PremOp009/AuraHand.git
   cd AuraHand
   ```

2. Serve with any static server
   ```bash
   npx http-server . -p 8080
   ```

3. Open `http://localhost:8080` in Chrome

4. Click **Start Camera** and allow webcam access

5. Wave your hands and enjoy! 🎉

## 📁 Project Structure

```
├── index.html      # App shell, UI panels, CDN imports
├── style.css       # Cyberpunk design system, glassmorphism
├── script.js       # Main orchestrator — camera, render loop, UI
├── particles.js    # Particle engine with object pooling & physics
├── gestures.js     # Gesture classifier with debounce smoothing
├── effects.js      # 6 visual modes & special effects
└── audio.js        # Procedural sound effects via Web Audio API
```

## 🛠️ Tech Stack

- **MediaPipe Hands** — ML-powered hand landmark detection
- **Canvas 2D API** — Main rendering pipeline
- **Web Audio API** — Procedural sound synthesis
- **Three.js** — Bloom post-processing
- **MediaRecorder API** — Video capture

## 📄 License

MIT License — feel free to use, modify, and share.

---

Built with 🔥 by [PremOp009](https://github.com/PremOp009)
