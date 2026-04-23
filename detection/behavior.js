/**
 * detection/behavior.js
 * Theft behavior scoring engine.
 *
 * Scores each tracked person 0-100 based on:
 *   - Loitering (staying in same position)
 *   - Erratic / sudden burst movement
 *   - Zone violations (near exits without purchase path)
 *   - Concealment proximity (bending, staying below shelf level)
 *   - Clustering (multiple people crowding same spot)
 */

class BehaviorEngine {
  /**
   * @param {Object} config
   * @param {number} config.loiterThreshSec   - seconds before loitering flag
   * @param {number} config.sensitivityFactor - 1-10
   * @param {number} config.fps               - video FPS for time estimation
   */
  constructor(config = {}) {
    this.loiterSec  = config.loiterThreshSec  || 5;
    this.sensitivity = config.sensitivityFactor || 6;
    this.fps        = config.fps               || 30;
    this.alertScoreThresh = 55; // score above this => alert
    this.prevScores = new Map(); // id -> score history
  }

  /**
   * Score all persons in the current frame.
   * Mutates person.behaviorScore and person.isAlert.
   * @param {Person[]} persons
   * @param {Object}   frameInfo  {width, height, frameNum}
   * @returns {Person[]} persons with alerts
   */
  score(persons, frameInfo) {
    const { width, height } = frameInfo;
    const alerts = [];

    for (const p of persons) {
      let score = 0;

      // ── 1. Loitering ─────────────────────────────────────────────────
      // stationaryFrames is count of frames barely moving
      const loiterSec = p.stationaryFrames / this.fps;
      if (loiterSec > this.loiterSec) {
        const loiterScore = Math.min(40, ((loiterSec - this.loiterSec) / this.loiterSec) * 30 * (this.sensitivity / 6));
        score += loiterScore;
      }

      // ── 2. Erratic movement — high variance in trail direction ────────
      if (p.trail.length >= 8) {
        const variance = this._trailDirectionVariance(p.trail);
        if (variance > 30) {
          score += Math.min(20, variance / 3 * (this.sensitivity / 6));
        }
      }

      // ── 3. Sudden burst after stillness ──────────────────────────────
      if (p.stationaryFrames > this.loiterSec * this.fps * 0.5 && p.speed > 8) {
        score += 15 * (this.sensitivity / 6);
      }

      // ── 4. Exit zone drift — near edges of frame ─────────────────────
      const cx = p.center.x / width;
      const cy = p.center.y / height;
      // near exit (right/bottom edges)
      if (cx > 0.8 || cy > 0.85) {
        score += 10 * (this.sensitivity / 6);
      }

      // ── 5. Low position (concealment / bending) ───────────────────────
      // If bounding box top is in lower half and person is tall
      const [bx, by, bw, bh] = p.bbox;
      const normalizedTop = by / height;
      if (normalizedTop > 0.55 && bh / height < 0.25) {
        score += 12 * (this.sensitivity / 6);
      }

      // ── 6. Cluster check — multiple persons in tight proximity ────────
      const nearby = persons.filter(other => {
        if (other.id === p.id) return false;
        const dx = other.center.x - p.center.x;
        const dy = other.center.y - p.center.y;
        return Math.sqrt(dx * dx + dy * dy) < width * 0.15;
      });
      if (nearby.length >= 2) score += 10 * (this.sensitivity / 6);

      // ── 7. Smooth score with EMA ──────────────────────────────────────
      const prev = this.prevScores.get(p.id) || 0;
      const smoothed = prev * 0.7 + score * 0.3;
      this.prevScores.set(p.id, smoothed);

      p.behaviorScore = Math.min(100, Math.round(smoothed));
      p.isAlert = p.behaviorScore >= this.alertScoreThresh;
      if (p.isAlert) alerts.push(p);
    }

    // Clean up stale score history
    for (const [id] of this.prevScores) {
      if (!persons.find(p => p.id === id)) this.prevScores.delete(id);
    }

    return alerts;
  }

  /** Compute angular variance of movement direction across trail points */
  _trailDirectionVariance(trail) {
    const angles = [];
    for (let i = 1; i < trail.length; i++) {
      const dx = trail[i].x - trail[i - 1].x;
      const dy = trail[i].y - trail[i - 1].y;
      if (Math.abs(dx) + Math.abs(dy) > 0.5) {
        angles.push(Math.atan2(dy, dx) * (180 / Math.PI));
      }
    }
    if (angles.length < 3) return 0;
    const mean = angles.reduce((a, b) => a + b, 0) / angles.length;
    const variance = angles.reduce((s, a) => s + Math.pow(a - mean, 2), 0) / angles.length;
    return Math.sqrt(variance);
  }

  updateConfig(cfg) {
    if (cfg.loiterThreshSec  !== undefined) this.loiterSec    = cfg.loiterThreshSec;
    if (cfg.sensitivityFactor !== undefined) this.sensitivity  = cfg.sensitivityFactor;
  }

  reset() { this.prevScores.clear(); }
}
