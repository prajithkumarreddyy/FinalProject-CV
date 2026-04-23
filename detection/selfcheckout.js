/**
 * detection/selfcheckout.js
 * Self-checkout product size verification engine.
 *
 * Strategy:
 *   1. User provides expected product dimensions (W × H × D in cm).
 *   2. The camera detects objects on the counter (bags, bottles, boxes, etc.).
 *   3. We estimate pixel-to-cm ratio using a known reference scale
 *      (avg person height ≈ 170cm for calibration, or a fixed PPM if no person present).
 *   4. Detected bounding box is converted to cm.
 *   5. Comparison: if detected W or H deviates more than tolerance from expected → alert.
 */

class SelfCheckoutEngine {
  /**
   * @param {Object} config
   * @param {number} config.tolerancePct  - allowed size deviation %  (e.g. 15)
   */
  constructor(config = {}) {
    this.tolerancePct  = config.tolerancePct || 15;
    this.expectedW     = 0;   // cm
    this.expectedH     = 0;   // cm
    this.expectedD     = 0;   // cm
    this.results       = [];  // history of verification results
    this.calibPPM      = null; // pixels per cm (calibrated)
    this.OBJECT_CLASSES = ['backpack', 'bottle', 'cup', 'book', 'cell phone',
                           'remote', 'keyboard', 'scissors', 'toothbrush',
                           'bowl', 'apple', 'orange', 'banana', 'sandwich',
                           'box', 'suitcase', 'handbag', 'person'];
  }

  setExpected(w, h, d) {
    this.expectedW = parseFloat(w) || 0;
    this.expectedH = parseFloat(h) || 0;
    this.expectedD = parseFloat(d) || 0;
  }

  setTolerance(pct) {
    this.tolerancePct = parseFloat(pct) || 15;
  }

  /**
   * Analyse one frame's detections for checkout verification.
   * @param {Array}  detections  - from COCO-SSD [{class, bbox, score}]
   * @param {Object} frameInfo   - {width, height}
   * @returns {Object|null}      - verification result or null if no product found
   */
  analyse(detections, frameInfo) {
    const { width, height } = frameInfo;
    if (!this.expectedW || !this.expectedH) return null;

    // ─── Calibrate PPM using person height ─────────────────────────
    const personDet = detections.find(d => d.class === 'person');
    if (personDet) {
      const personPxH = personDet.bbox[3];
      const ASSUMED_PERSON_CM = 170;
      this.calibPPM = personPxH / ASSUMED_PERSON_CM;
    }
    // Default PPM: assume counter fills frame, 60cm of counter height
    if (!this.calibPPM) {
      this.calibPPM = height / 60;
    }

    // ─── Find product on counter ────────────────────────────────────
    const productClasses = this.OBJECT_CLASSES.filter(c => c !== 'person');
    const candidates = detections.filter(d => productClasses.includes(d.class));

    if (candidates.length === 0) return null;

    // Pick largest bounding box (most likely the product)
    const product = candidates.reduce((a, b) =>
      (a.bbox[2] * a.bbox[3] > b.bbox[2] * b.bbox[3]) ? a : b
    );

    const [px, py, pw, ph] = product.bbox;

    // ─── Convert px to cm ──────────────────────────────────────────
    const detectedW = pw / this.calibPPM;
    const detectedH = ph / this.calibPPM;

    // ─── Compare ────────────────────────────────────────────────────
    const wVariance = Math.abs((detectedW - this.expectedW) / this.expectedW) * 100;
    const hVariance = Math.abs((detectedH - this.expectedH) / this.expectedH) * 100;
    const maxVariance = Math.max(wVariance, hVariance);

    const isMatch = maxVariance <= this.tolerancePct;
    const confidence = Math.max(0, 100 - (maxVariance - this.tolerancePct) * 2);

    const result = {
      timestamp:   Date.now(),
      isMatch,
      detectedW:   +detectedW.toFixed(1),
      detectedH:   +detectedH.toFixed(1),
      expectedW:   this.expectedW,
      expectedH:   this.expectedH,
      wVariance:   +wVariance.toFixed(1),
      hVariance:   +hVariance.toFixed(1),
      maxVariance: +maxVariance.toFixed(1),
      confidence:  +confidence.toFixed(0),
      productClass: product.class,
      productBbox:  product.bbox,
      calibPPM:    +this.calibPPM.toFixed(3),
    };

    this.results.push(result);
    return result;
  }

  getLatestResult() {
    return this.results.length ? this.results[this.results.length - 1] : null;
  }

  getResults() { return this.results; }
  reset()      { this.results = []; this.calibPPM = null; }
}
