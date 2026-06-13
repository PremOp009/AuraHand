/**
 * ============================================================
 * AuraHands — Visual Effects Engine
 * ============================================================
 * Manages 6 visual modes with distinct aesthetics:
 *   1. Cyberpunk Neon — Cyan/magenta trails, grid, scanlines
 *   2. Galaxy Universe — Stars, spirals, nebula
 *   3. Fire Energy — Embers, heat glow
 *   4. Electric Lightning — Jagged arcs, sparks
 *   5. Magic Aura — Golden orbs, enchanted dust
 *   6. Hologram Grid — Wireframe, scan effect
 *
 * Also handles special effects:
 *   - Hand aura glow
 *   - Energy pulse
 *   - Finger lightning connections
 *   - Portal effect (circular motion detection)
 * ============================================================
 */

class EffectsEngine {
  constructor() {
    // Currently active mode
    this.currentMode = 'cyberpunk';

    // Mode transition animation
    this.transitionProgress = 1; // 1 = fully transitioned
    this.previousMode = 'cyberpunk';

    // Portal detection
    this.portalHistory = []; // Recent palm positions for circle detection
    this.portalActive = false;
    this.portalAngle = 0;
    this.portalCenter = { x: 0, y: 0 };
    this.portalRadius = 0;

    // Energy pulse
    this.pulsePhase = 0;
    this.pulseRadius = 0;
    this.pulseActive = false;

    // Scanline offset for cyberpunk mode
    this.scanlineOffset = 0;

    // Mode definitions
    this.modes = {
      cyberpunk: {
        name: 'Cyberpunk Neon',
        icon: '🌆',
        colors: {
          primary: { h: 180, s: 100, l: 60 },   // Cyan
          secondary: { h: 300, s: 100, l: 60 },  // Magenta
          accent: { h: 260, s: 90, l: 65 },      // Purple
        },
        background: '#0a0a12',
        trailWidth: 4,
        glowIntensity: 25,
      },
      galaxy: {
        name: 'Galaxy Universe',
        icon: '🌌',
        colors: {
          primary: { h: 260, s: 80, l: 60 },    // Deep purple
          secondary: { h: 220, s: 90, l: 55 },   // Blue
          accent: { h: 280, s: 70, l: 70 },      // Lavender
        },
        background: '#050510',
        trailWidth: 3,
        glowIntensity: 30,
      },
      fire: {
        name: 'Fire Energy',
        icon: '🔥',
        colors: {
          primary: { h: 15, s: 100, l: 55 },    // Orange
          secondary: { h: 0, s: 100, l: 50 },    // Red
          accent: { h: 45, s: 100, l: 60 },      // Yellow
        },
        background: '#100805',
        trailWidth: 5,
        glowIntensity: 35,
      },
      electric: {
        name: 'Electric Lightning',
        icon: '⚡',
        colors: {
          primary: { h: 200, s: 95, l: 65 },    // Electric blue
          secondary: { h: 180, s: 90, l: 80 },   // Light cyan
          accent: { h: 60, s: 100, l: 70 },      // Yellow spark
        },
        background: '#080810',
        trailWidth: 2,
        glowIntensity: 40,
      },
      magic: {
        name: 'Magic Aura',
        icon: '✨',
        colors: {
          primary: { h: 45, s: 90, l: 60 },     // Gold
          secondary: { h: 30, s: 80, l: 55 },    // Amber
          accent: { h: 280, s: 70, l: 65 },      // Mystic purple
        },
        background: '#0a0808',
        trailWidth: 4,
        glowIntensity: 30,
      },
      hologram: {
        name: 'Hologram Grid',
        icon: '🔮',
        colors: {
          primary: { h: 170, s: 80, l: 55 },    // Teal
          secondary: { h: 190, s: 70, l: 60 },   // Cyan-teal
          accent: { h: 150, s: 60, l: 50 },      // Green-teal
        },
        background: '#060a0a',
        trailWidth: 2,
        glowIntensity: 20,
      },
    };
  }

  /**
   * Switch to a new visual mode with transition
   * @param {string} modeName — Mode key
   */
  setMode(modeName) {
    if (modeName === this.currentMode) return;
    if (!this.modes[modeName]) return;

    this.previousMode = this.currentMode;
    this.currentMode = modeName;
    this.transitionProgress = 0;
  }

  /** Get current mode config */
  getMode() {
    return this.modes[this.currentMode];
  }

  /**
   * Get color based on hand speed (AI Reactive Colors)
   * Slow = blue/purple, Fast = red/orange
   * @param {number} speed — 0 to 1
   * @param {string} mode — Current mode name
   * @returns {{ h: number, s: number, l: number }}
   */
  getSpeedColor(speed, mode) {
    const modeConfig = this.modes[mode || this.currentMode];
    const primary = modeConfig.colors.primary;
    const secondary = modeConfig.colors.secondary;

    // Interpolate between mode's primary (slow) and secondary (fast)
    const t = Math.min(speed * 2, 1); // Clamp to 0-1

    // Also shift toward warm hues at high speed
    const speedHueShift = speed > 0.5 ? (speed - 0.5) * 60 : 0;

    return {
      h: this.lerp(primary.h, secondary.h, t) + speedHueShift,
      s: this.lerp(primary.s, secondary.s, t),
      l: this.lerp(primary.l, primary.l + 15, t),
    };
  }

  /** Linear interpolation */
  lerp(a, b, t) {
    return a + (b - a) * t;
  }

  /**
   * Draw mode-specific background effects
   * @param {CanvasRenderingContext2D} ctx — Canvas context
   * @param {number} w — Canvas width
   * @param {number} h — Canvas height
   * @param {number} time — Current timestamp
   */
  drawBackground(ctx, w, h, time) {
    const mode = this.currentMode;
    const config = this.modes[mode];

    switch (mode) {
      case 'cyberpunk':
        this.drawCyberpunkBG(ctx, w, h, time, config);
        break;
      case 'galaxy':
        this.drawGalaxyBG(ctx, w, h, time, config);
        break;
      case 'fire':
        this.drawFireBG(ctx, w, h, time, config);
        break;
      case 'electric':
        this.drawElectricBG(ctx, w, h, time, config);
        break;
      case 'magic':
        this.drawMagicBG(ctx, w, h, time, config);
        break;
      case 'hologram':
        this.drawHologramBG(ctx, w, h, time, config);
        break;
    }
  }

  /** Cyberpunk: Perspective grid + scanlines */
  drawCyberpunkBG(ctx, w, h, time, config) {
    const c = config.colors.primary;

    // Horizontal grid lines (perspective)
    ctx.strokeStyle = `hsla(${c.h}, ${c.s}%, ${c.l}%, 0.06)`;
    ctx.lineWidth = 1;
    for (let y = h * 0.4; y < h; y += 20) {
      const perspective = (y - h * 0.4) / (h * 0.6);
      ctx.globalAlpha = perspective * 0.3;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Vertical grid lines
    const centerX = w / 2;
    for (let i = -15; i <= 15; i++) {
      const x = centerX + i * 60;
      ctx.strokeStyle = `hsla(${c.h}, ${c.s}%, ${c.l}%, 0.04)`;
      ctx.beginPath();
      ctx.moveTo(centerX + i * 5, h * 0.4);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Scanlines
    this.scanlineOffset = (this.scanlineOffset + 0.5) % 4;
    ctx.fillStyle = `rgba(0, 255, 255, 0.015)`;
    for (let y = this.scanlineOffset; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1);
    }
  }

  /** Galaxy: Subtle nebula glow */
  drawGalaxyBG(ctx, w, h, time, config) {
    // Slow-moving nebula clouds
    const t = time * 0.0001;
    for (let i = 0; i < 3; i++) {
      const x = w * (0.3 + 0.4 * Math.sin(t + i * 2));
      const y = h * (0.3 + 0.4 * Math.cos(t * 0.7 + i * 1.5));
      const radius = 200 + 100 * Math.sin(t * 0.5 + i);

      const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
      const hue = 240 + i * 40;
      grad.addColorStop(0, `hsla(${hue}, 60%, 30%, 0.05)`);
      grad.addColorStop(1, `hsla(${hue}, 60%, 20%, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }
  }

  /** Fire: Bottom glow */
  drawFireBG(ctx, w, h, time, config) {
    const grad = ctx.createLinearGradient(0, h, 0, h * 0.5);
    const flicker = 0.03 + Math.sin(time * 0.005) * 0.01;
    grad.addColorStop(0, `rgba(255, 60, 0, ${flicker})`);
    grad.addColorStop(0.5, `rgba(255, 30, 0, ${flicker * 0.3})`);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  /** Electric: Random subtle flashes */
  drawElectricBG(ctx, w, h, time, config) {
    if (Math.random() > 0.98) {
      ctx.fillStyle = `rgba(100, 180, 255, ${0.02 + Math.random() * 0.03})`;
      ctx.fillRect(0, 0, w, h);
    }
  }

  /** Magic: Warm ambient glow */
  drawMagicBG(ctx, w, h, time, config) {
    const t = time * 0.0002;
    const x = w * 0.5 + Math.sin(t) * w * 0.2;
    const y = h * 0.5 + Math.cos(t * 0.7) * h * 0.2;

    const grad = ctx.createRadialGradient(x, y, 0, x, y, 300);
    grad.addColorStop(0, 'rgba(255, 180, 50, 0.03)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  /** Hologram: Grid overlay */
  drawHologramBG(ctx, w, h, time, config) {
    const c = config.colors.primary;
    ctx.strokeStyle = `hsla(${c.h}, ${c.s}%, ${c.l}%, 0.03)`;
    ctx.lineWidth = 1;

    const gridSize = 40;
    for (let x = 0; x < w; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Scan line sweeping down
    const scanY = (time * 0.1) % h;
    const scanGrad = ctx.createLinearGradient(0, scanY - 30, 0, scanY + 30);
    scanGrad.addColorStop(0, 'rgba(0, 255, 200, 0)');
    scanGrad.addColorStop(0.5, 'rgba(0, 255, 200, 0.06)');
    scanGrad.addColorStop(1, 'rgba(0, 255, 200, 0)');
    ctx.fillStyle = scanGrad;
    ctx.fillRect(0, scanY - 30, w, 60);
  }

  /**
   * Draw hand aura glow around palm center
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x — Palm center X (pixel coords)
   * @param {number} y — Palm center Y (pixel coords)
   * @param {number} speed — Hand speed 0-1
   * @param {number} time — Timestamp
   */
  drawHandAura(ctx, x, y, speed, time) {
    const mode = this.modes[this.currentMode];
    const c = mode.colors.primary;
    const pulseSize = 60 + Math.sin(time * 0.005) * 15 + speed * 40;

    const grad = ctx.createRadialGradient(x, y, 0, x, y, pulseSize);
    grad.addColorStop(0, `hsla(${c.h}, ${c.s}%, ${c.l}%, ${0.15 + speed * 0.1})`);
    grad.addColorStop(0.5, `hsla(${c.h}, ${c.s}%, ${c.l}%, ${0.05 + speed * 0.05})`);
    grad.addColorStop(1, `hsla(${c.h}, ${c.s}%, ${c.l}%, 0)`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, pulseSize, 0, Math.PI * 2);
    ctx.fill();
  }

  /**
   * Draw energy pulse expanding from palm
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} x — Palm X
   * @param {number} y — Palm Y
   * @param {number} time — Timestamp
   */
  drawEnergyPulse(ctx, x, y, time) {
    this.pulsePhase += 0.02;
    const pulseT = (Math.sin(this.pulsePhase) + 1) / 2; // 0-1 oscillation
    const radius = 30 + pulseT * 80;
    const mode = this.modes[this.currentMode];
    const c = mode.colors.secondary;

    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.strokeStyle = `hsla(${c.h}, ${c.s}%, ${c.l}%, ${0.3 * (1 - pulseT)})`;
    ctx.lineWidth = 2;
    ctx.shadowColor = `hsla(${c.h}, ${c.s}%, ${c.l}%, 0.5)`;
    ctx.shadowBlur = 15;
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  /**
   * Draw lightning connections between fingertips
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array} fingertips — Array of { x, y } in pixel coords
   * @param {number} time — Timestamp
   */
  drawFingerLightning(ctx, fingertips, time) {
    if (fingertips.length < 2) return;
    if (this.currentMode !== 'electric' && Math.random() > 0.3) return;

    const mode = this.modes[this.currentMode];
    const c = this.currentMode === 'electric' ? mode.colors.primary : mode.colors.accent;

    ctx.save();
    ctx.strokeStyle = `hsla(${c.h}, ${c.s}%, ${c.l}%, 0.6)`;
    ctx.lineWidth = 1.5;
    ctx.shadowColor = `hsla(${c.h}, ${c.s}%, ${c.l}%, 0.8)`;
    ctx.shadowBlur = 10;

    // Connect random pairs of fingertips with jagged lines
    for (let i = 0; i < fingertips.length - 1; i++) {
      if (Math.random() > 0.4) continue;
      const a = fingertips[i];
      const b = fingertips[i + 1];

      ctx.beginPath();
      ctx.moveTo(a.x, a.y);

      // Create jagged lightning segments
      const segments = 5 + Math.floor(Math.random() * 5);
      for (let s = 1; s <= segments; s++) {
        const t = s / segments;
        const lx = a.x + (b.x - a.x) * t + (Math.random() - 0.5) * 30;
        const ly = a.y + (b.y - a.y) * t + (Math.random() - 0.5) * 30;
        ctx.lineTo(lx, ly);
      }
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    ctx.restore();
  }

  /**
   * Draw hand skeleton with neon glow
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array} landmarks — 21 landmarks in pixel coords
   * @param {number} speed — Hand speed
   */
  drawSkeleton(ctx, landmarks, speed) {
    if (!landmarks || landmarks.length < 21) return;

    const mode = this.modes[this.currentMode];
    const c = this.getSpeedColor(speed);

    // MediaPipe hand connections
    const connections = [
      [0, 1], [1, 2], [2, 3], [3, 4],       // Thumb
      [0, 5], [5, 6], [6, 7], [7, 8],       // Index
      [0, 9], [9, 10], [10, 11], [11, 12],   // Middle
      [0, 13], [13, 14], [14, 15], [15, 16], // Ring
      [0, 17], [17, 18], [18, 19], [19, 20], // Pinky
      [5, 9], [9, 13], [13, 17],              // Palm
    ];

    ctx.save();

    // Draw connections
    ctx.strokeStyle = `hsla(${c.h}, ${c.s}%, ${c.l}%, 0.7)`;
    ctx.lineWidth = 2;
    ctx.shadowColor = `hsla(${c.h}, ${c.s}%, ${c.l}%, 0.9)`;
    ctx.shadowBlur = mode.glowIntensity * 0.5;
    ctx.lineCap = 'round';

    for (const [a, b] of connections) {
      ctx.beginPath();
      ctx.moveTo(landmarks[a].x, landmarks[a].y);
      ctx.lineTo(landmarks[b].x, landmarks[b].y);
      ctx.stroke();
    }

    // Draw landmark dots
    for (let i = 0; i < 21; i++) {
      const lm = landmarks[i];
      const isTip = [4, 8, 12, 16, 20].includes(i);
      const dotSize = isTip ? 5 : 3;

      ctx.beginPath();
      ctx.arc(lm.x, lm.y, dotSize, 0, Math.PI * 2);
      ctx.fillStyle = isTip
        ? `hsla(${c.h}, ${c.s}%, ${c.l + 20}%, 0.9)`
        : `hsla(${c.h}, ${c.s}%, ${c.l}%, 0.7)`;
      ctx.shadowBlur = isTip ? mode.glowIntensity : mode.glowIntensity * 0.3;
      ctx.fill();
    }

    ctx.restore();
  }

  /**
   * Detect portal (circular hand motion)
   * @param {number} x — Palm center X
   * @param {number} y — Palm center Y
   * @param {number} time — Timestamp
   */
  detectPortal(x, y, time) {
    this.portalHistory.push({ x, y, time });

    // Keep last 60 positions
    if (this.portalHistory.length > 60) {
      this.portalHistory.shift();
    }

    if (this.portalHistory.length < 30) {
      this.portalActive = false;
      return;
    }

    // Calculate center of recent positions
    let cx = 0, cy = 0;
    const recent = this.portalHistory.slice(-30);
    for (const p of recent) {
      cx += p.x;
      cy += p.y;
    }
    cx /= recent.length;
    cy /= recent.length;

    // Check if positions form a rough circle
    let avgRadius = 0;
    let radiusVariance = 0;
    for (const p of recent) {
      avgRadius += Math.sqrt((p.x - cx) ** 2 + (p.y - cy) ** 2);
    }
    avgRadius /= recent.length;

    for (const p of recent) {
      const r = Math.sqrt((p.x - cx) ** 2 + (p.y - cy) ** 2);
      radiusVariance += (r - avgRadius) ** 2;
    }
    radiusVariance = Math.sqrt(radiusVariance / recent.length);

    // If radius is consistent (low variance) and big enough, it's a circle
    this.portalActive = avgRadius > 40 && radiusVariance < avgRadius * 0.4;
    if (this.portalActive) {
      this.portalCenter = { x: cx, y: cy };
      this.portalRadius = avgRadius;
    }
  }

  /**
   * Draw portal vortex effect
   * @param {CanvasRenderingContext2D} ctx
   * @param {number} time — Timestamp
   */
  drawPortal(ctx, time) {
    if (!this.portalActive) return;

    const { x, y } = this.portalCenter;
    const r = this.portalRadius;
    const mode = this.modes[this.currentMode];
    const c = mode.colors.accent;

    this.portalAngle += 0.05;

    ctx.save();
    ctx.translate(x, y);

    // Draw rotating rings
    for (let i = 0; i < 4; i++) {
      const ringR = r * (0.5 + i * 0.2);
      const alpha = 0.15 - i * 0.03;

      ctx.beginPath();
      ctx.arc(0, 0, ringR, this.portalAngle + i * 0.3, this.portalAngle + i * 0.3 + Math.PI * 1.5);
      ctx.strokeStyle = `hsla(${c.h + i * 20}, ${c.s}%, ${c.l}%, ${alpha})`;
      ctx.lineWidth = 3 - i * 0.5;
      ctx.shadowColor = `hsla(${c.h + i * 20}, ${c.s}%, ${c.l}%, 0.5)`;
      ctx.shadowBlur = 20;
      ctx.stroke();
    }

    // Center glow
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.5);
    grad.addColorStop(0, `hsla(${c.h}, ${c.s}%, ${c.l}%, 0.15)`);
    grad.addColorStop(1, `hsla(${c.h}, ${c.s}%, ${c.l}%, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(-r, -r, r * 2, r * 2);

    ctx.restore();
  }

  /**
   * Update transition animation
   * @param {number} dt — Delta time in ms
   */
  update(dt) {
    if (this.transitionProgress < 1) {
      this.transitionProgress = Math.min(1, this.transitionProgress + dt * 0.003);
    }
  }

  /** Clear portal history */
  resetPortal() {
    this.portalHistory = [];
    this.portalActive = false;
    this.portalAngle = 0;
  }
}
