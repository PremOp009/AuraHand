/**
 * ============================================================
 * AuraHands — Particle Engine
 * ============================================================
 * High-performance particle system with object pooling,
 * physics simulation, trails, and mode-specific behaviors.
 * ============================================================
 */

// ── Particle Class ──────────────────────────────────────────
class Particle {
  constructor() {
    this.reset();
  }

  /** Reset particle to default dead state (for object pooling) */
  reset() {
    this.x = 0;
    this.y = 0;
    this.vx = 0;
    this.vy = 0;
    this.life = 0;
    this.maxLife = 60;
    this.size = 3;
    this.baseSize = 3;
    this.color = { h: 180, s: 100, l: 60 };
    this.opacity = 1;
    this.gravity = 0;
    this.friction = 0.98;
    this.type = 'default'; // default, trail, burst, ambient, fire, spark, galaxy, magic
    this.alive = false;
    this.rotation = 0;
    this.rotationSpeed = 0;
    this.shrink = true;
  }

  /** Spawn this particle with given properties */
  spawn(config) {
    this.x = config.x || 0;
    this.y = config.y || 0;
    this.vx = config.vx || 0;
    this.vy = config.vy || 0;
    this.life = config.life || 60;
    this.maxLife = this.life;
    this.size = config.size || 3;
    this.baseSize = this.size;
    this.color = config.color || { h: 180, s: 100, l: 60 };
    this.opacity = config.opacity || 1;
    this.gravity = config.gravity || 0;
    this.friction = config.friction || 0.98;
    this.type = config.type || 'default';
    this.alive = true;
    this.rotation = config.rotation || 0;
    this.rotationSpeed = config.rotationSpeed || 0;
    this.shrink = config.shrink !== undefined ? config.shrink : true;
  }

  /** Update particle physics for one frame */
  update() {
    if (!this.alive) return;

    // Apply velocity
    this.x += this.vx;
    this.y += this.vy;

    // Apply gravity
    this.vy += this.gravity;

    // Apply friction
    this.vx *= this.friction;
    this.vy *= this.friction;

    // Apply rotation
    this.rotation += this.rotationSpeed;

    // Decay life
    this.life--;

    // Calculate normalized life (0 = dead, 1 = just born)
    const lifeRatio = this.life / this.maxLife;

    // Fade opacity
    this.opacity = lifeRatio;

    // Shrink size
    if (this.shrink) {
      this.size = this.baseSize * lifeRatio;
    }

    // Kill if dead
    if (this.life <= 0 || this.opacity < 0.01) {
      this.alive = false;
    }
  }
}


// ── Trail Point ─────────────────────────────────────────────
class TrailPoint {
  constructor(x, y, color, size) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.size = size || 4;
    this.life = 40;
    this.maxLife = 40;
    this.opacity = 1;
  }

  update() {
    this.life--;
    this.opacity = this.life / this.maxLife;
    this.size *= 0.98;
    return this.life > 0;
  }
}


// ── Particle System ─────────────────────────────────────────
class ParticleSystem {
  /**
   * @param {number} maxParticles — Maximum pool size
   */
  constructor(maxParticles = 2000) {
    this.maxParticles = maxParticles;
    this.pool = [];
    this.trails = []; // TrailPoint arrays per fingertip
    this.intensityMultiplier = 1.0; // Controlled by UI slider
    this.audioReactivity = 0; // 0-1, driven by audio analyzer

    // Fast free-particle index: start scanning from here
    this._nextFree = 0;

    // Spawn throttle: only spawn every N frames per fingertip
    this._spawnFrame = 0;

    // Pre-allocate particle pool
    for (let i = 0; i < this.maxParticles; i++) {
      this.pool.push(new Particle());
    }

    // Initialize trail arrays for up to 10 fingertips (2 hands × 5 fingers)
    for (let i = 0; i < 10; i++) {
      this.trails[i] = [];
    }
  }

  /** Get a dead particle from the pool — O(1) amortized via scanning index */
  getParticle() {
    const len = this.pool.length;
    for (let i = 0; i < len; i++) {
      const idx = (this._nextFree + i) % len;
      if (!this.pool[idx].alive) {
        this._nextFree = (idx + 1) % len;
        return this.pool[idx];
      }
    }
    return null; // Pool exhausted
  }

  /** Spawn a single particle with given config */
  spawn(config) {
    const p = this.getParticle();
    if (p) {
      p.spawn(config);
    }
    return p;
  }

  /**
   * Spawn a burst of particles at a position
   * @param {number} x — X position
   * @param {number} y — Y position
   * @param {number} count — Number of particles
   * @param {object} baseConfig — Base particle config
   */
  burst(x, y, count, baseConfig = {}) {
    const adjustedCount = Math.floor(count * this.intensityMultiplier);
    for (let i = 0; i < adjustedCount; i++) {
      const angle = (Math.PI * 2 * i) / adjustedCount + Math.random() * 0.5;
      const speed = 1 + Math.random() * 3;
      this.spawn({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed + (baseConfig.vx || 0) * 0.3,
        vy: Math.sin(angle) * speed + (baseConfig.vy || 0) * 0.3,
        life: 30 + Math.random() * 40,
        size: 2 + Math.random() * 4,
        gravity: baseConfig.gravity || 0.02,
        friction: baseConfig.friction || 0.97,
        color: baseConfig.color || { h: 180, s: 100, l: 60 },
        type: baseConfig.type || 'burst',
        shrink: baseConfig.shrink !== undefined ? baseConfig.shrink : true,
        ...baseConfig,
        // Override position
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed + (baseConfig.vx || 0) * 0.3,
        vy: Math.sin(angle) * speed + (baseConfig.vy || 0) * 0.3,
      });
    }
  }

  /**
   * Add trail point for a fingertip
   * @param {number} fingerId — 0-9 fingertip index
   * @param {number} x — X position
   * @param {number} y — Y position
   * @param {object} color — HSL color object
   * @param {number} size — Trail point size
   */
  addTrailPoint(fingerId, x, y, color, size) {
    if (fingerId < 0 || fingerId >= 10) return;
    this.trails[fingerId].push(new TrailPoint(x, y, color, size));

    // Cap trail length — scales with intensity
    const maxTrail = Math.floor(30 + 50 * this.intensityMultiplier);
    if (this.trails[fingerId].length > maxTrail) {
      this.trails[fingerId].shift();
    }
  }

  /** Update all particles and trails */
  update() {
    // Update particles
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].alive) {
        this.pool[i].update();
      }
    }

    // Update trails
    for (let i = 0; i < this.trails.length; i++) {
      this.trails[i] = this.trails[i].filter(tp => tp.update());
    }
  }

  /**
   * Render all particles to a canvas context
   * @param {CanvasRenderingContext2D} ctx — Canvas context
   */
  render(ctx) {
    ctx.save();

    // ── Draw trails ──
    for (let i = 0; i < this.trails.length; i++) {
      const trail = this.trails[i];
      if (trail.length < 2) continue;

      // Draw connected trail with gradient opacity
      ctx.beginPath();
      ctx.moveTo(trail[0].x, trail[0].y);

      for (let j = 1; j < trail.length; j++) {
        const tp = trail[j];
        // Smooth curve through trail points
        if (j < trail.length - 1) {
          const next = trail[j + 1];
          const cpx = (tp.x + next.x) / 2;
          const cpy = (tp.y + next.y) / 2;
          ctx.quadraticCurveTo(tp.x, tp.y, cpx, cpy);
        } else {
          ctx.lineTo(tp.x, tp.y);
        }
      }

      // Use the latest trail point's color
      const lastTP = trail[trail.length - 1];
      const c = lastTP.color;
      ctx.strokeStyle = `hsla(${c.h}, ${c.s}%, ${c.l}%, ${lastTP.opacity * 0.8})`;
      ctx.lineWidth = lastTP.size * 2;
      ctx.shadowColor = `hsla(${c.h}, ${c.s}%, ${c.l}%, 0.8)`;
      ctx.shadowBlur = 20;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Draw glow layer
      ctx.shadowBlur = 40;
      ctx.lineWidth = lastTP.size;
      ctx.globalAlpha = 0.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.shadowBlur = 0;

      // Draw individual trail dots for sparkle (every 3rd point)
      for (let j = 0; j < trail.length; j += 3) {
        const tp = trail[j];
        const tc = tp.color;
        ctx.beginPath();
        ctx.arc(tp.x, tp.y, tp.size * 0.5, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${tc.h}, ${tc.s}%, ${tc.l + 20}%, ${tp.opacity * 0.6})`;
        ctx.fill();
      }
    }

    // ── Draw particles ──
    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.alive || p.opacity < 0.01) continue;

      const c = p.color;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);

      // Glow effect
      ctx.shadowColor = `hsla(${c.h}, ${c.s}%, ${c.l}%, ${p.opacity})`;
      ctx.shadowBlur = p.size * 3;

      // Draw based on type
      switch (p.type) {
        case 'spark':
          // Small bright streak
          ctx.beginPath();
          ctx.moveTo(-p.size * 2, 0);
          ctx.lineTo(p.size * 2, 0);
          ctx.strokeStyle = `hsla(${c.h}, ${c.s}%, ${c.l + 20}%, ${p.opacity})`;
          ctx.lineWidth = p.size * 0.5;
          ctx.stroke();
          break;

        case 'fire':
          // Teardrop-shaped ember
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          const fireGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
          fireGrad.addColorStop(0, `hsla(${c.h}, ${c.s}%, ${c.l + 30}%, ${p.opacity})`);
          fireGrad.addColorStop(0.6, `hsla(${c.h}, ${c.s}%, ${c.l}%, ${p.opacity * 0.6})`);
          fireGrad.addColorStop(1, `hsla(${c.h}, ${c.s}%, ${c.l - 20}%, 0)`);
          ctx.fillStyle = fireGrad;
          ctx.fill();
          break;

        case 'galaxy':
          // Soft star-like particle
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          const galaxyGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size * 1.5);
          galaxyGrad.addColorStop(0, `hsla(${c.h}, ${c.s}%, ${c.l + 20}%, ${p.opacity})`);
          galaxyGrad.addColorStop(0.5, `hsla(${c.h}, ${c.s}%, ${c.l}%, ${p.opacity * 0.4})`);
          galaxyGrad.addColorStop(1, `hsla(${c.h}, ${c.s}%, ${c.l}%, 0)`);
          ctx.fillStyle = galaxyGrad;
          ctx.fill();
          break;

        case 'magic':
          // Glowing orb with sparkle
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          const magicGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
          magicGrad.addColorStop(0, `hsla(${c.h}, 80%, 90%, ${p.opacity})`);
          magicGrad.addColorStop(1, `hsla(${c.h}, ${c.s}%, ${c.l}%, 0)`);
          ctx.fillStyle = magicGrad;
          ctx.fill();
          // Cross sparkle
          ctx.strokeStyle = `hsla(${c.h}, 80%, 90%, ${p.opacity * 0.5})`;
          ctx.lineWidth = 0.5;
          ctx.beginPath();
          ctx.moveTo(-p.size * 1.5, 0);
          ctx.lineTo(p.size * 1.5, 0);
          ctx.moveTo(0, -p.size * 1.5);
          ctx.lineTo(0, p.size * 1.5);
          ctx.stroke();
          break;

        default:
          // Standard circular particle with glow
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size);
          grad.addColorStop(0, `hsla(${c.h}, ${c.s}%, ${c.l + 20}%, ${p.opacity})`);
          grad.addColorStop(1, `hsla(${c.h}, ${c.s}%, ${c.l}%, 0)`);
          ctx.fillStyle = grad;
          ctx.fill();
      }

      ctx.restore();
    }

    ctx.restore();
  }

  /**
   * Spawn mode-specific particles at a fingertip
   * @param {string} mode — Visual mode name
   * @param {number} x — X position
   * @param {number} y — Y position
   * @param {number} speed — Hand movement speed
   * @param {object} color — HSL color
   */
  spawnModeParticles(mode, x, y, speed, color) {
    // Throttle: only spawn every other frame at low intensity
    this._spawnFrame++;
    const skipRate = this.intensityMultiplier < 0.5 ? 3 : this.intensityMultiplier < 1 ? 2 : 1;
    if (this._spawnFrame % skipRate !== 0) return;

    const count = Math.max(1, Math.floor((1 + speed * 2) * this.intensityMultiplier));
    const audioBoost = 1 + this.audioReactivity * 1.5;

    switch (mode) {
      case 'cyberpunk':
        for (let i = 0; i < count * audioBoost; i++) {
          this.spawn({
            x, y,
            vx: (Math.random() - 0.5) * speed * 2,
            vy: (Math.random() - 0.5) * speed * 2,
            life: 20 + Math.random() * 30,
            size: 1.5 + Math.random() * 3,
            color: { ...color },
            gravity: 0,
            friction: 0.96,
            type: 'default',
          });
        }
        break;

      case 'galaxy':
        for (let i = 0; i < count * audioBoost; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = Math.random() * 30;
          this.spawn({
            x: x + Math.cos(angle) * dist,
            y: y + Math.sin(angle) * dist,
            vx: Math.cos(angle + Math.PI / 2) * 0.5,
            vy: Math.sin(angle + Math.PI / 2) * 0.5,
            life: 40 + Math.random() * 60,
            size: 1 + Math.random() * 3,
            color: { h: 240 + Math.random() * 60, s: 80, l: 60 + Math.random() * 30 },
            gravity: 0,
            friction: 0.995,
            type: 'galaxy',
            shrink: false,
          });
        }
        break;

      case 'fire':
        for (let i = 0; i < count * audioBoost * 1.5; i++) {
          this.spawn({
            x: x + (Math.random() - 0.5) * 20,
            y: y + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 2,
            vy: -1 - Math.random() * 3 - speed,
            life: 20 + Math.random() * 30,
            size: 2 + Math.random() * 5,
            color: { h: 10 + Math.random() * 30, s: 100, l: 50 + Math.random() * 20 },
            gravity: -0.05,
            friction: 0.97,
            type: 'fire',
          });
        }
        break;

      case 'electric':
        for (let i = 0; i < count * audioBoost * 0.8; i++) {
          const angle = Math.random() * Math.PI * 2;
          this.spawn({
            x, y,
            vx: Math.cos(angle) * (2 + Math.random() * 4),
            vy: Math.sin(angle) * (2 + Math.random() * 4),
            life: 8 + Math.random() * 15,
            size: 1 + Math.random() * 2,
            color: { h: 190 + Math.random() * 30, s: 90, l: 70 + Math.random() * 20 },
            gravity: 0,
            friction: 0.94,
            type: 'spark',
          });
        }
        break;

      case 'magic':
        for (let i = 0; i < count * audioBoost; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = 5 + Math.random() * 25;
          this.spawn({
            x: x + Math.cos(angle) * dist,
            y: y + Math.sin(angle) * dist,
            vx: Math.cos(angle) * 0.3,
            vy: Math.sin(angle) * 0.3 - 0.5,
            life: 30 + Math.random() * 50,
            size: 1.5 + Math.random() * 3,
            color: { h: 40 + Math.random() * 20, s: 90, l: 60 + Math.random() * 20 },
            gravity: -0.02,
            friction: 0.99,
            type: 'magic',
            rotationSpeed: (Math.random() - 0.5) * 0.1,
          });
        }
        break;

      case 'hologram':
        for (let i = 0; i < count * audioBoost * 0.5; i++) {
          this.spawn({
            x: x + (Math.random() - 0.5) * 40,
            y: y + (Math.random() - 0.5) * 40,
            vx: 0,
            vy: -0.3 - Math.random() * 0.5,
            life: 25 + Math.random() * 35,
            size: 1 + Math.random() * 2,
            color: { h: 170 + Math.random() * 20, s: 80, l: 55 + Math.random() * 20 },
            gravity: 0,
            friction: 0.99,
            type: 'default',
            shrink: false,
          });
        }
        break;
    }
  }

  /**
   * Spawn ambient background particles
   * @param {number} canvasW — Canvas width
   * @param {number} canvasH — Canvas height
   * @param {string} mode — Current visual mode
   */
  spawnAmbient(canvasW, canvasH, mode) {
    if (Math.random() > 0.15 * this.intensityMultiplier) return; // Spawn rarely
    const count = 1;
    for (let i = 0; i < count; i++) {

      let color;
      switch (mode) {
        case 'cyberpunk': color = { h: 180 + Math.random() * 60, s: 70, l: 40 }; break;
        case 'galaxy': color = { h: 240 + Math.random() * 80, s: 60, l: 30 }; break;
        case 'fire': color = { h: 10 + Math.random() * 20, s: 80, l: 30 }; break;
        case 'electric': color = { h: 200 + Math.random() * 20, s: 70, l: 40 }; break;
        case 'magic': color = { h: 40 + Math.random() * 20, s: 60, l: 35 }; break;
        case 'hologram': color = { h: 170 + Math.random() * 20, s: 50, l: 35 }; break;
        default: color = { h: 180, s: 50, l: 30 };
      }

      this.spawn({
        x: Math.random() * canvasW,
        y: Math.random() * canvasH,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3 - 0.2,
        life: 80 + Math.random() * 120,
        size: 0.5 + Math.random() * 1.5,
        color,
        gravity: 0,
        friction: 0.999,
        type: 'galaxy',
        shrink: false,
      });
    }
  }

  /** Get count of alive particles */
  get aliveCount() {
    let count = 0;
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].alive) count++;
    }
    return count;
  }

  /** Clear all particles and trails */
  clear() {
    for (let i = 0; i < this.pool.length; i++) {
      this.pool[i].alive = false;
    }
    for (let i = 0; i < this.trails.length; i++) {
      this.trails[i] = [];
    }
  }
}
