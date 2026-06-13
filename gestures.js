/**
 * ============================================================
 * AuraHands — Gesture Recognition Engine
 * ============================================================
 * Classifies hand poses from MediaPipe's 21 landmarks into
 * named gestures. Uses geometric analysis with debounce
 * smoothing to prevent flickering.
 * ============================================================
 *
 * MediaPipe Hand Landmark indices:
 *   0  = Wrist
 *   1  = Thumb CMC
 *   2  = Thumb MCP
 *   3  = Thumb IP
 *   4  = Thumb Tip
 *   5  = Index MCP
 *   6  = Index PIP
 *   7  = Index DIP
 *   8  = Index Tip
 *   9  = Middle MCP
 *  10  = Middle PIP
 *  11  = Middle DIP
 *  12  = Middle Tip
 *  13  = Ring MCP
 *  14  = Ring PIP
 *  15  = Ring DIP
 *  16  = Ring Tip
 *  17  = Pinky MCP
 *  18  = Pinky PIP
 *  19  = Pinky DIP
 *  20  = Pinky Tip
 */

class GestureRecognizer {
  constructor() {
    // Debounce: require N consecutive frames of the same gesture
    this.requiredFrames = 5;
    this.currentCandidate = 'none';
    this.candidateFrames = 0;
    this.confirmedGesture = 'none';

    // Store per-hand state
    this.handStates = [{}, {}];

    // Gesture → visual mode mapping
    this.gestureToMode = {
      'open_palm': 'galaxy',
      'fist': 'fire',
      'peace': 'cyberpunk',
      'thumbs_up': 'electric',
      'pointing': 'hologram',
    };

    // Gesture display names and emoji icons
    this.gestureInfo = {
      'none': { name: 'None', icon: '✋' },
      'open_palm': { name: 'Open Palm', icon: '🖐️' },
      'fist': { name: 'Fist', icon: '✊' },
      'peace': { name: 'Peace Sign', icon: '✌️' },
      'thumbs_up': { name: 'Thumbs Up', icon: '👍' },
      'pointing': { name: 'Pointing', icon: '👆' },
    };
  }

  /**
   * Check if a finger is extended (tip is above PIP joint)
   * "Above" means lower Y value since Y increases downward in screen coords
   * @param {Array} landmarks — 21 landmarks
   * @param {number} tipIdx — Fingertip landmark index
   * @param {number} pipIdx — PIP joint landmark index
   * @param {number} mcpIdx — MCP joint landmark index
   * @returns {boolean}
   */
  isFingerExtended(landmarks, tipIdx, pipIdx, mcpIdx) {
    const tip = landmarks[tipIdx];
    const pip = landmarks[pipIdx];
    const mcp = landmarks[mcpIdx];

    // Tip should be further from wrist than PIP (extended outward)
    const tipDist = this.distance(tip, landmarks[0]);
    const pipDist = this.distance(pip, landmarks[0]);

    // For vertical gestures, also check Y
    // A finger is extended if the tip is further from the wrist than the PIP
    return tipDist > pipDist * 1.05 && tip.y < pip.y;
  }

  /**
   * Check if a finger is curled (tip is close to or below PIP)
   * @param {Array} landmarks — 21 landmarks
   * @param {number} tipIdx — Fingertip landmark index
   * @param {number} pipIdx — PIP joint landmark index
   * @returns {boolean}
   */
  isFingerCurled(landmarks, tipIdx, pipIdx) {
    const tip = landmarks[tipIdx];
    const pip = landmarks[pipIdx];

    // Tip Y is greater (lower on screen) than PIP Y, meaning curled
    return tip.y > pip.y;
  }

  /**
   * Check if thumb is extended (special case — uses X axis more)
   * @param {Array} landmarks — 21 landmarks
   * @returns {boolean}
   */
  isThumbExtended(landmarks) {
    const thumbTip = landmarks[4];
    const thumbIP = landmarks[3];
    const thumbMCP = landmarks[2];
    const indexMCP = landmarks[5];

    // Thumb tip is further from palm center than its IP joint
    const palmCenter = {
      x: (landmarks[0].x + landmarks[5].x + landmarks[17].x) / 3,
      y: (landmarks[0].y + landmarks[5].y + landmarks[17].y) / 3,
    };

    const tipDist = this.distance(thumbTip, palmCenter);
    const ipDist = this.distance(thumbIP, palmCenter);

    return tipDist > ipDist;
  }

  /**
   * Check if thumb is up (pointing upward)
   * @param {Array} landmarks — 21 landmarks
   * @returns {boolean}
   */
  isThumbUp(landmarks) {
    const thumbTip = landmarks[4];
    const thumbMCP = landmarks[2];
    const wrist = landmarks[0];

    // Thumb tip is significantly above thumb MCP
    // and thumb tip is above wrist
    return thumbTip.y < thumbMCP.y - 0.05 && thumbTip.y < wrist.y;
  }

  /**
   * Euclidean distance between two landmarks
   */
  distance(a, b) {
    return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
  }

  /**
   * Classify a single hand's gesture from its 21 landmarks
   * @param {Array} landmarks — 21 normalized landmarks (0-1 range)
   * @returns {string} — Gesture name
   */
  classify(landmarks) {
    if (!landmarks || landmarks.length < 21) return 'none';

    // Check each finger's state
    const thumbExtended = this.isThumbExtended(landmarks);
    const indexExtended = !this.isFingerCurled(landmarks, 8, 6);
    const middleExtended = !this.isFingerCurled(landmarks, 12, 10);
    const ringExtended = !this.isFingerCurled(landmarks, 16, 14);
    const pinkyExtended = !this.isFingerCurled(landmarks, 20, 18);

    const indexCurled = this.isFingerCurled(landmarks, 8, 6);
    const middleCurled = this.isFingerCurled(landmarks, 12, 10);
    const ringCurled = this.isFingerCurled(landmarks, 16, 14);
    const pinkyCurled = this.isFingerCurled(landmarks, 20, 18);

    // ── Fist: all fingers curled ──
    if (indexCurled && middleCurled && ringCurled && pinkyCurled && !thumbExtended) {
      return 'fist';
    }

    // ── Thumbs Up: thumb up, all fingers curled ──
    if (this.isThumbUp(landmarks) && indexCurled && middleCurled && ringCurled && pinkyCurled) {
      return 'thumbs_up';
    }

    // ── Peace Sign: index + middle extended, ring + pinky curled ──
    if (indexExtended && middleExtended && ringCurled && pinkyCurled) {
      return 'peace';
    }

    // ── Pointing: only index extended ──
    if (indexExtended && middleCurled && ringCurled && pinkyCurled) {
      return 'pointing';
    }

    // ── Open Palm: all fingers extended ──
    if (indexExtended && middleExtended && ringExtended && pinkyExtended) {
      return 'open_palm';
    }

    return 'none';
  }

  /**
   * Process landmarks and return debounced gesture result
   * @param {Array} landmarks — 21 landmarks for one hand
   * @returns {{ gesture: string, info: object, mode: string|null, isNew: boolean }}
   */
  process(landmarks) {
    const rawGesture = this.classify(landmarks);

    // Debounce logic
    if (rawGesture === this.currentCandidate) {
      this.candidateFrames++;
    } else {
      this.currentCandidate = rawGesture;
      this.candidateFrames = 1;
    }

    let isNew = false;

    // Confirm gesture after enough consecutive frames
    if (this.candidateFrames >= this.requiredFrames && this.currentCandidate !== this.confirmedGesture) {
      this.confirmedGesture = this.currentCandidate;
      isNew = true;
    }

    return {
      gesture: this.confirmedGesture,
      raw: rawGesture,
      info: this.gestureInfo[this.confirmedGesture] || this.gestureInfo['none'],
      mode: this.gestureToMode[this.confirmedGesture] || null,
      isNew,
    };
  }

  /**
   * Get palm center from landmarks
   * @param {Array} landmarks — 21 landmarks
   * @returns {{ x: number, y: number }}
   */
  getPalmCenter(landmarks) {
    if (!landmarks || landmarks.length < 21) return { x: 0, y: 0 };
    return {
      x: (landmarks[0].x + landmarks[5].x + landmarks[9].x + landmarks[13].x + landmarks[17].x) / 5,
      y: (landmarks[0].y + landmarks[5].y + landmarks[9].y + landmarks[13].y + landmarks[17].y) / 5,
    };
  }

  /**
   * Calculate hand speed from current and previous palm positions
   * @param {object} current — { x, y }
   * @param {object} previous — { x, y }
   * @returns {number} — Speed (0-1 normalized)
   */
  calculateSpeed(current, previous) {
    if (!previous) return 0;
    const dx = current.x - previous.x;
    const dy = current.y - previous.y;
    return Math.min(Math.sqrt(dx * dx + dy * dy) * 10, 1);
  }

  /**
   * Get fingertip positions
   * @param {Array} landmarks — 21 landmarks
   * @returns {Array<{ x: number, y: number, id: number }>}
   */
  getFingertips(landmarks) {
    if (!landmarks || landmarks.length < 21) return [];
    const tipIndices = [4, 8, 12, 16, 20]; // Thumb, Index, Middle, Ring, Pinky
    return tipIndices.map((idx, i) => ({
      x: landmarks[idx].x,
      y: landmarks[idx].y,
      id: i,
      landmark: landmarks[idx],
    }));
  }

  /** Reset gesture state */
  reset() {
    this.currentCandidate = 'none';
    this.candidateFrames = 0;
    this.confirmedGesture = 'none';
  }
}
