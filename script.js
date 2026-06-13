/**
 * ============================================================
 * AuraHands — Main Orchestrator (script.js)
 * ============================================================
 * Ties together: Camera, MediaPipe Hands, Gesture Recognition,
 * Particle System, Visual Effects, Audio Reactivity,
 * Screenshot/Recording, and all UI interactions.
 * ============================================================
 */

// ── Global State ────────────────────────────────────────────
const state = {
  cameraStarted: false,
  handsDetected: false,
  currentMode: 'cyberpunk',
  showBackground: true,
  showSkeleton: true,
  soundEnabled: false,
  isRecording: false,
  fps: 0,
  frameNumber: 0, // Global frame counter for throttling

  // Hand data (up to 2 hands)
  hands: [
    { landmarks: null, smoothed: null, prevPalm: null, prevTips: null, speed: 0, gesture: 'none' },
    { landmarks: null, smoothed: null, prevPalm: null, prevTips: null, speed: 0, gesture: 'none' },
  ],
};


// ── Engine Instances ────────────────────────────────────────
const particleSystem = new ParticleSystem(2500);
const gestureRecognizer = new GestureRecognizer();
const gestureRecognizer2 = new GestureRecognizer(); // Second hand
const effectsEngine = new EffectsEngine();
const auraAudio = new AuraAudio(); // Sound effects engine


// ── DOM References ──────────────────────────────────────────
const dom = {
  app: document.getElementById('app'),
  video: document.getElementById('webcam'),
  effectsCanvas: document.getElementById('effectsCanvas'),
  glowCanvas: document.getElementById('glowCanvas'),
  landingScreen: document.getElementById('landing-screen'),
  landingParticles: document.getElementById('landing-particles'),
  btnStart: document.getElementById('btn-start'),
  gestureIndicator: document.getElementById('gesture-indicator'),
  gestureEmoji: document.getElementById('gesture-emoji'),
  gestureName: document.getElementById('gesture-name'),
  fpsValue: document.getElementById('fps-value'),
  particleCount: document.getElementById('particle-count'),
  intensitySlider: document.getElementById('intensity-slider'),
  toggleBg: document.getElementById('toggle-bg'),
  toggleSound: document.getElementById('toggle-sound'),
  toggleSkeleton: document.getElementById('toggle-skeleton'),
  modePanel: document.getElementById('mode-panel'),
  controlsPanel: document.getElementById('controls-panel'),
  actionBar: document.getElementById('action-bar'),
  btnScreenshot: document.getElementById('btn-screenshot'),
  btnRecord: document.getElementById('btn-record'),
  btnFullscreen: document.getElementById('btn-fullscreen'),
  statusMessage: document.getElementById('status-message'),
};


// ── Canvas Contexts ─────────────────────────────────────────
let ctx, glowCtx;
let canvasW, canvasH;

function resizeCanvases() {
  canvasW = window.innerWidth;
  canvasH = window.innerHeight;

  dom.effectsCanvas.width = canvasW;
  dom.effectsCanvas.height = canvasH;
  dom.glowCanvas.width = canvasW;
  dom.glowCanvas.height = canvasH;
  dom.landingParticles.width = canvasW;
  dom.landingParticles.height = canvasH;
}

window.addEventListener('resize', resizeCanvases);
resizeCanvases();

ctx = dom.effectsCanvas.getContext('2d');
glowCtx = dom.glowCanvas.getContext('2d');


// ── FPS Tracker ─────────────────────────────────────────────
let frameCount = 0;
let lastFPSTime = performance.now();

function updateFPS() {
  frameCount++;
  const now = performance.now();
  const elapsed = now - lastFPSTime;

  if (elapsed >= 500) {
    state.fps = Math.round((frameCount / elapsed) * 1000);
    dom.fpsValue.textContent = state.fps;
    dom.particleCount.textContent = particleSystem.aliveCount;
    frameCount = 0;
    lastFPSTime = now;
  }
}


// ── Landmark Smoothing ──────────────────────────────────────
const SMOOTHING_FACTOR = 0.35;

function smoothLandmarks(current, previous) {
  if (!previous) return current.map(lm => ({ ...lm }));

  return current.map((lm, i) => ({
    x: lerp(previous[i].x, lm.x, SMOOTHING_FACTOR),
    y: lerp(previous[i].y, lm.y, SMOOTHING_FACTOR),
    z: lerp(previous[i].z || 0, lm.z || 0, SMOOTHING_FACTOR),
  }));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}


// ── Convert normalized landmarks to pixel coordinates ───────
function toPixelCoords(landmarks) {
  return landmarks.map(lm => ({
    x: (1 - lm.x) * canvasW,  // Mirror horizontally
    y: lm.y * canvasH,
    z: lm.z || 0,
  }));
}


// ── MediaPipe Hands Setup ───────────────────────────────────
let mpHands = null;

function initMediaPipe() {
  mpHands = new Hands({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1675469240/${file}`,
  });

  mpHands.setOptions({
    maxNumHands: 2,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.5,
  });

  mpHands.onResults(onHandResults);
}


// ── Handle MediaPipe Results ────────────────────────────────
function onHandResults(results) {
  state.handsDetected = results.multiHandLandmarks && results.multiHandLandmarks.length > 0;

  // Reset hands if not detected
  if (!state.handsDetected) {
    state.hands[0].landmarks = null;
    state.hands[1].landmarks = null;
    return;
  }

  for (let h = 0; h < results.multiHandLandmarks.length && h < 2; h++) {
    const raw = results.multiHandLandmarks[h];
    const hand = state.hands[h];

    // Smooth landmarks
    hand.landmarks = smoothLandmarks(raw, hand.smoothed);
    hand.smoothed = hand.landmarks.map(lm => ({ ...lm }));

    // Calculate speed from palm center
    const recognizer = h === 0 ? gestureRecognizer : gestureRecognizer2;
    const palmCenter = recognizer.getPalmCenter(hand.landmarks);
    hand.speed = recognizer.calculateSpeed(palmCenter, hand.prevPalm);
    hand.prevPalm = { ...palmCenter };

    // Recognize gesture
    const gestureResult = recognizer.process(hand.landmarks);
    hand.gesture = gestureResult.gesture;

    // If gesture triggers a mode change
    if (gestureResult.isNew && gestureResult.mode) {
      setMode(gestureResult.mode);
    }

    // Play gesture sound effect
    if (gestureResult.isNew && gestureResult.gesture !== 'none') {
      auraAudio.playGesture(gestureResult.gesture);
    }

    // Update gesture indicator UI (only for first hand)
    if (h === 0) {
      updateGestureUI(gestureResult);
    }
  }

  // Clear second hand if only one detected
  if (results.multiHandLandmarks.length < 2) {
    state.hands[1].landmarks = null;
  }
}


// ── Update Gesture Indicator UI ─────────────────────────────
function updateGestureUI(result) {
  if (result.gesture === 'none') {
    dom.gestureIndicator.classList.remove('visible');
  } else {
    dom.gestureIndicator.classList.add('visible');
    dom.gestureEmoji.textContent = result.info.icon;
    dom.gestureName.textContent = result.info.name;

    if (result.isNew) {
      // Re-trigger pop animation
      dom.gestureEmoji.style.animation = 'none';
      dom.gestureEmoji.offsetHeight; // Force reflow
      dom.gestureEmoji.style.animation = '';
    }
  }
}


// ── Mode Switching ──────────────────────────────────────────
function setMode(modeName) {
  if (state.currentMode === modeName) return;
  state.currentMode = modeName;
  effectsEngine.setMode(modeName);

  // Clear existing particles for snappy mode switch
  particleSystem.clear();

  // Play mode switch sound
  auraAudio.playModeSwitch(modeName);

  // Update UI buttons
  document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === modeName);
  });

  // Update background color
  const modeConfig = effectsEngine.getMode();
  document.body.style.background = modeConfig.background;

  showStatus(`Mode: ${modeConfig.name}`);
}


// ── Main Render Loop ────────────────────────────────────────
let lastTime = performance.now();

function renderLoop(timestamp) {
  requestAnimationFrame(renderLoop);

  const dt = timestamp - lastTime;
  lastTime = timestamp;
  state.frameNumber++;

  updateFPS();

  // Clear canvases
  ctx.clearRect(0, 0, canvasW, canvasH);

  // Draw webcam background (semi-transparent)
  if (state.cameraStarted) {
    if (state.showBackground) {
      dom.video.style.opacity = '0.3';
    } else {
      dom.video.style.opacity = '0';
    }
  }

  // Draw mode-specific background
  effectsEngine.drawBackground(ctx, canvasW, canvasH, timestamp);

  // Update effects engine transitions
  effectsEngine.update(dt);

  // Process each detected hand
  for (let h = 0; h < 2; h++) {
    const hand = state.hands[h];
    if (!hand.landmarks) continue;

    // Convert to pixel coordinates
    const pixelLandmarks = toPixelCoords(hand.landmarks);

    // Draw hand skeleton
    if (state.showSkeleton) {
      effectsEngine.drawSkeleton(ctx, pixelLandmarks, hand.speed);
    }

    // Get fingertip positions
    const recognizer = h === 0 ? gestureRecognizer : gestureRecognizer2;
    const fingertips = recognizer.getFingertips(hand.landmarks);
    const pixelTips = fingertips.map(ft => ({
      x: (1 - ft.x) * canvasW,
      y: ft.y * canvasH,
      id: ft.id + h * 5, // Offset for second hand
    }));

    // Get color based on speed
    const color = effectsEngine.getSpeedColor(hand.speed);

    // ── Spawn particles & trails only for fingertips that moved ──
    for (const tip of pixelTips) {
      // Check if this fingertip actually moved (skip if stationary)
      let tipSpeed = 0;
      if (hand.prevTips && hand.prevTips[tip.id]) {
        const dx = tip.x - hand.prevTips[tip.id].x;
        const dy = tip.y - hand.prevTips[tip.id].y;
        tipSpeed = Math.sqrt(dx * dx + dy * dy);
      }

      // Only add trail & particles if finger moved more than 1px
      if (tipSpeed > 1) {
        particleSystem.addTrailPoint(tip.id, tip.x, tip.y, { ...color }, 2 + hand.speed * 3);
        particleSystem.spawnModeParticles(state.currentMode, tip.x, tip.y, hand.speed, color);

        // Play subtle movement tone (index finger only to avoid spam)
        if (tip.id % 5 === 1) {
          auraAudio.playMovementTone(hand.speed, 1 - tip.x / canvasW);
        }
      }
    }

    // Store current tips for next-frame comparison
    hand.prevTips = {};
    for (const tip of pixelTips) {
      hand.prevTips[tip.id] = { x: tip.x, y: tip.y };
    }

    // ── Palm effects ──
    const palmPixel = {
      x: (1 - recognizer.getPalmCenter(hand.landmarks).x) * canvasW,
      y: recognizer.getPalmCenter(hand.landmarks).y * canvasH,
    };

    // Hand aura glow
    effectsEngine.drawHandAura(ctx, palmPixel.x, palmPixel.y, hand.speed, timestamp);

    // Energy pulse (every other frame)
    if (state.frameNumber % 2 === 0) {
      effectsEngine.drawEnergyPulse(ctx, palmPixel.x, palmPixel.y, timestamp);
    }

    // Finger lightning (electric mode or randomly)
    effectsEngine.drawFingerLightning(ctx, pixelTips, timestamp);
    // Crackle sound when lightning is drawn in electric mode
    if (state.currentMode === 'electric' && state.frameNumber % 8 === 0) {
      auraAudio.playCrackle();
    }

    // Portal detection (every 3rd frame)
    if (state.frameNumber % 3 === 0) {
      effectsEngine.detectPortal(palmPixel.x, palmPixel.y, timestamp);
    }

    // Speed-based burst particles — higher threshold, fewer bursts
    if (hand.speed > 0.45) {
      const burstCount = Math.max(1, Math.floor(hand.speed * 4));
      // Only burst from index + middle fingertips (not all 5)
      const burstTips = pixelTips.filter(t => t.id % 5 === 1 || t.id % 5 === 2);
      for (const tip of burstTips) {
        particleSystem.burst(tip.x, tip.y, burstCount, {
          color: { ...color },
          type: state.currentMode === 'fire' ? 'fire' : state.currentMode === 'electric' ? 'spark' : 'default',
        });
      }
      // Impact sound for fast movement
      auraAudio.playBurst(hand.speed);
    }
  }

  // Draw portal effect
  effectsEngine.drawPortal(ctx, timestamp);

  // Portal hum sound
  auraAudio.playPortalHum(effectsEngine.portalActive);

  // Spawn ambient background particles
  particleSystem.spawnAmbient(canvasW, canvasH, state.currentMode);

  // Update and render particles
  particleSystem.update();
  particleSystem.render(ctx);

  // ── Bloom/Glow pass (every 3rd frame for performance) ──
  if (state.frameNumber % 3 === 0) {
    renderGlow();
  }
}


// ── Bloom Post-Processing (Canvas-based) ────────────────────
function renderGlow() {
  // Draw a blurred, brightened copy of the effects canvas for bloom
  glowCtx.clearRect(0, 0, canvasW, canvasH);
  glowCtx.save();
  glowCtx.filter = 'blur(8px) brightness(0.6)';
  glowCtx.globalAlpha = 0.5;
  glowCtx.drawImage(dom.effectsCanvas, 0, 0);
  glowCtx.restore();

  // Second pass — wider blur, lower opacity
  glowCtx.save();
  glowCtx.filter = 'blur(20px) brightness(0.4)';
  glowCtx.globalAlpha = 0.3;
  glowCtx.drawImage(dom.effectsCanvas, 0, 0);
  glowCtx.restore();
}


// ── Audio Reactive System ───────────────────────────────────
let audioContext = null;
let analyser = null;
let audioSource = null;
let audioData = null;

function initAudio() {
  if (audioContext) return;

  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    audioData = new Uint8Array(analyser.frequencyBinCount);

    // Try to use microphone as audio source
    navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
      audioSource = audioContext.createMediaStreamSource(stream);
      audioSource.connect(analyser);
      updateAudioReactivity();
    }).catch(() => {
      // Fallback: no audio input — still initialize but no reactivity
      console.log('Audio input not available — audio reactive mode disabled');
    });
  } catch (e) {
    console.log('Web Audio API not supported');
  }
}

function updateAudioReactivity() {
  if (!analyser || !state.soundEnabled) {
    particleSystem.audioReactivity = 0;
    return;
  }

  analyser.getByteFrequencyData(audioData);

  // Calculate average volume (bass emphasis)
  let sum = 0;
  const bassEnd = Math.floor(audioData.length * 0.3); // Focus on bass frequencies
  for (let i = 0; i < bassEnd; i++) {
    sum += audioData[i];
  }
  const average = sum / bassEnd / 255; // Normalize to 0-1

  particleSystem.audioReactivity = average;

  if (state.soundEnabled) {
    requestAnimationFrame(updateAudioReactivity);
  }
}

function toggleSound() {
  state.soundEnabled = !state.soundEnabled;
  dom.toggleSound.classList.toggle('active', state.soundEnabled);

  // Toggle SFX engine
  auraAudio.toggle();

  if (state.soundEnabled) {
    initAudio();
    if (audioContext && audioContext.state === 'suspended') {
      audioContext.resume();
    }
    updateAudioReactivity();
    showStatus('🔊 Sound Effects + Audio Reactive ON');
  } else {
    particleSystem.audioReactivity = 0;
    showStatus('🔇 Sound OFF');
  }
}


// ── Camera Initialization ───────────────────────────────────
async function startCamera() {
  dom.btnStart.innerHTML = '<span class="spinner"></span> Loading...';
  dom.btnStart.disabled = true;

  try {
    initMediaPipe();

    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        facingMode: 'user',
      },
    });

    dom.video.srcObject = stream;
    await dom.video.play();

    // Start MediaPipe camera loop
    const camera = new Camera(dom.video, {
      onFrame: async () => {
        await mpHands.send({ image: dom.video });
      },
      width: 1280,
      height: 720,
    });
    await camera.start();

    state.cameraStarted = true;

    // Hide landing, show UI
    dom.landingScreen.classList.add('hidden');
    dom.modePanel.classList.remove('hidden');
    dom.controlsPanel.classList.remove('hidden');
    dom.actionBar.classList.remove('hidden');

    showStatus('✋ Move your hands in front of the camera');

  } catch (err) {
    console.error('Camera error:', err);
    dom.btnStart.innerHTML = '❌ Camera Access Denied';
    dom.btnStart.disabled = false;
    showStatus('Camera permission required — please allow access and retry');
  }
}


// ── Screenshot ──────────────────────────────────────────────
function takeScreenshot() {
  // Create a composite canvas
  const compositeCanvas = document.createElement('canvas');
  compositeCanvas.width = canvasW;
  compositeCanvas.height = canvasH;
  const compCtx = compositeCanvas.getContext('2d');

  // Draw background color
  const modeConfig = effectsEngine.getMode();
  compCtx.fillStyle = modeConfig.background;
  compCtx.fillRect(0, 0, canvasW, canvasH);

  // Draw webcam (mirrored)
  if (state.showBackground) {
    compCtx.save();
    compCtx.globalAlpha = 0.3;
    compCtx.translate(canvasW, 0);
    compCtx.scale(-1, 1);
    compCtx.drawImage(dom.video, 0, 0, canvasW, canvasH);
    compCtx.restore();
  }

  // Draw effects
  compCtx.drawImage(dom.effectsCanvas, 0, 0);
  compCtx.drawImage(dom.glowCanvas, 0, 0);

  // Download
  compositeCanvas.toBlob(blob => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aurahands-${Date.now()}.png`;
    a.click();
    URL.revokeObjectURL(url);
    auraAudio.playShutter();
    showStatus('📷 Screenshot saved!');
  }, 'image/png');
}


// ── Video Recording ─────────────────────────────────────────
let mediaRecorder = null;
let recordedChunks = [];

function toggleRecording() {
  if (state.isRecording) {
    stopRecording();
  } else {
    startRecording();
  }
}

function startRecording() {
  // Create a composite stream from canvases
  const compositeCanvas = document.createElement('canvas');
  compositeCanvas.width = canvasW;
  compositeCanvas.height = canvasH;
  const compCtx = compositeCanvas.getContext('2d');

  // Capture stream from composite canvas
  const stream = compositeCanvas.captureStream(30);

  // Render composite frames
  function renderComposite() {
    if (!state.isRecording) return;

    const modeConfig = effectsEngine.getMode();
    compCtx.fillStyle = modeConfig.background;
    compCtx.fillRect(0, 0, canvasW, canvasH);

    if (state.showBackground) {
      compCtx.save();
      compCtx.globalAlpha = 0.3;
      compCtx.translate(canvasW, 0);
      compCtx.scale(-1, 1);
      compCtx.drawImage(dom.video, 0, 0, canvasW, canvasH);
      compCtx.restore();
    }

    compCtx.drawImage(dom.effectsCanvas, 0, 0);
    compCtx.drawImage(dom.glowCanvas, 0, 0);

    requestAnimationFrame(renderComposite);
  }

  recordedChunks = [];
  mediaRecorder = new MediaRecorder(stream, {
    mimeType: 'video/webm;codecs=vp9',
    videoBitsPerSecond: 5000000,
  });

  mediaRecorder.ondataavailable = (e) => {
    if (e.data.size > 0) recordedChunks.push(e.data);
  };

  mediaRecorder.onstop = () => {
    const blob = new Blob(recordedChunks, { type: 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `aurahands-${Date.now()}.webm`;
    a.click();
    URL.revokeObjectURL(url);
    showStatus('🎬 Recording saved!');
  };

  mediaRecorder.start(100); // Collect data every 100ms
  state.isRecording = true;
  dom.btnRecord.classList.add('recording');
  renderComposite();
  auraAudio.playRecordStart();
  showStatus('⏺ Recording started...');
}

function stopRecording() {
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
  state.isRecording = false;
  dom.btnRecord.classList.remove('recording');
  auraAudio.playRecordStop();
}


// ── Fullscreen ──────────────────────────────────────────────
function toggleFullscreen() {
  if (!document.fullscreenElement) {
    dom.app.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen();
  }
}


// ── Status Message ──────────────────────────────────────────
let statusTimeout = null;

function showStatus(message) {
  dom.statusMessage.textContent = message;
  dom.statusMessage.classList.add('visible');

  clearTimeout(statusTimeout);
  statusTimeout = setTimeout(() => {
    dom.statusMessage.classList.remove('visible');
  }, 2500);
}


// ── Landing Page Particles ──────────────────────────────────
const landingParticles = [];

function initLandingParticles() {
  const lpCtx = dom.landingParticles.getContext('2d');

  for (let i = 0; i < 80; i++) {
    landingParticles.push({
      x: Math.random() * canvasW,
      y: Math.random() * canvasH,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4 - 0.15,
      size: 0.5 + Math.random() * 2,
      opacity: 0.1 + Math.random() * 0.4,
      hue: 180 + Math.random() * 60,
    });
  }

  function animateLanding() {
    if (state.cameraStarted) return;
    requestAnimationFrame(animateLanding);

    lpCtx.clearRect(0, 0, canvasW, canvasH);

    for (const p of landingParticles) {
      p.x += p.vx;
      p.y += p.vy;

      // Wrap around
      if (p.x < 0) p.x = canvasW;
      if (p.x > canvasW) p.x = 0;
      if (p.y < 0) p.y = canvasH;
      if (p.y > canvasH) p.y = 0;

      lpCtx.beginPath();
      lpCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      const grad = lpCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 2);
      grad.addColorStop(0, `hsla(${p.hue}, 80%, 60%, ${p.opacity})`);
      grad.addColorStop(1, `hsla(${p.hue}, 80%, 60%, 0)`);
      lpCtx.fillStyle = grad;
      lpCtx.fill();
    }

    // Draw connection lines between nearby particles
    lpCtx.strokeStyle = 'rgba(0, 240, 255, 0.03)';
    lpCtx.lineWidth = 0.5;
    for (let i = 0; i < landingParticles.length; i++) {
      for (let j = i + 1; j < landingParticles.length; j++) {
        const a = landingParticles[i];
        const b = landingParticles[j];
        const dist = Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
        if (dist < 120) {
          lpCtx.globalAlpha = (1 - dist / 120) * 0.15;
          lpCtx.beginPath();
          lpCtx.moveTo(a.x, a.y);
          lpCtx.lineTo(b.x, b.y);
          lpCtx.stroke();
        }
      }
    }
    lpCtx.globalAlpha = 1;
  }

  animateLanding();
}


// ── Event Listeners ─────────────────────────────────────────

// Start Camera
dom.btnStart.addEventListener('click', startCamera);

// Mode buttons
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => setMode(btn.dataset.mode));
});

// Particle intensity slider
dom.intensitySlider.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  particleSystem.intensityMultiplier = val;
  // Show current value in the label
  const label = e.target.previousElementSibling;
  if (label) label.textContent = `Particles: ${val.toFixed(1)}x`;
});

// Toggle background
dom.toggleBg.addEventListener('click', () => {
  state.showBackground = !state.showBackground;
  dom.toggleBg.classList.toggle('active', state.showBackground);
});

// Toggle sound
dom.toggleSound.addEventListener('click', toggleSound);

// Toggle skeleton
dom.toggleSkeleton.addEventListener('click', () => {
  state.showSkeleton = !state.showSkeleton;
  dom.toggleSkeleton.classList.toggle('active', state.showSkeleton);
});

// Screenshot
dom.btnScreenshot.addEventListener('click', takeScreenshot);

// Record
dom.btnRecord.addEventListener('click', toggleRecording);

// Fullscreen
dom.btnFullscreen.addEventListener('click', toggleFullscreen);

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  switch (e.key) {
    case 's': case 'S': takeScreenshot(); break;
    case 'r': case 'R': toggleRecording(); break;
    case 'f': case 'F': toggleFullscreen(); break;
    case '1': setMode('cyberpunk'); break;
    case '2': setMode('galaxy'); break;
    case '3': setMode('fire'); break;
    case '4': setMode('electric'); break;
    case '5': setMode('magic'); break;
    case '6': setMode('hologram'); break;
  }
});


// ── Initialize ──────────────────────────────────────────────
function init() {
  initLandingParticles();
  requestAnimationFrame(renderLoop);
}

init();
