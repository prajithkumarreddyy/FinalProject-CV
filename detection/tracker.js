/**
 * detection/tracker.js
 * IoU-based multi-person tracker with persistent IDs and trail history.
 */

class Person {
  constructor(id, bbox) {
    this.id        = id;
    this.bbox      = bbox;          // [x, y, w, h]
    this.center    = this._center(bbox);
    this.trail     = [this.center]; // last N positions
    this.maxTrail  = 40;
    this.frames    = 0;
    this.lastSeen  = Date.now();
    this.age       = 0;             // frames alive
    this.speed     = 0;            // pixels/frame
    this.stationaryFrames = 0;
    this.behaviorScore = 0;        // 0-100
    this.isAlert   = false;
    this.color     = this._pickColor(id);
    // Position history for zone analysis
    this.zoneHistory = [];
  }

  _center([x, y, w, h]) {
    return { x: x + w / 2, y: y + h / 2 };
  }

  _pickColor(id) {
    const colors = [
      '#00ff88', '#00b4d8', '#ffd60a', '#f72585',
      '#7209b7', '#06d6a0', '#ff6d00', '#3a86ff',
    ];
    return colors[id % colors.length];
  }

  update(bbox) {
    const prevCenter = this.center;
    this.bbox      = bbox;
    this.center    = this._center(bbox);
    this.lastSeen  = Date.now();
    this.age++;

    // Compute speed
    const dx = this.center.x - prevCenter.x;
    const dy = this.center.y - prevCenter.y;
    this.speed = Math.sqrt(dx * dx + dy * dy);

    if (this.speed < 2) this.stationaryFrames++;
    else this.stationaryFrames = Math.max(0, this.stationaryFrames - 1);

    // Trail
    this.trail.push({ ...this.center });
    if (this.trail.length > this.maxTrail) this.trail.shift();
  }

  timeSinceLastSeen() {
    return (Date.now() - this.lastSeen) / 1000; // seconds
  }
}

class Tracker {
  constructor() {
    this.persons   = new Map();  // id -> Person
    this.nextId    = 1;
    this.maxAge    = 2.0;        // seconds before removing
    this.iouThresh = 0.25;
  }

  /**
   * Update tracker with current frame detections.
   * Returns current active persons.
   * @param {Array} detections - [{bbox: [x,y,w,h], score, class}]
   */
  update(detections) {
    const personDets = detections.filter(d => d.class === 'person');
    const ids = [...this.persons.keys()];

    const matched   = new Set();
    const usedDets  = new Set();

    // Match existing persons to detections via IoU
    for (const id of ids) {
      const person = this.persons.get(id);
      let bestIou = this.iouThresh;
      let bestIdx = -1;

      for (let i = 0; i < personDets.length; i++) {
        if (usedDets.has(i)) continue;
        const iou = this._iou(person.bbox, personDets[i].bbox);
        if (iou > bestIou) {
          bestIou = iou;
          bestIdx = i;
        }
      }

      if (bestIdx >= 0) {
        person.update(personDets[bestIdx].bbox);
        matched.add(id);
        usedDets.add(bestIdx);
      }
    }

    // Create new persons for unmatched detections
    for (let i = 0; i < personDets.length; i++) {
      if (!usedDets.has(i)) {
        const p = new Person(this.nextId++, personDets[i].bbox);
        this.persons.set(p.id, p);
      }
    }

    // Remove stale persons
    for (const [id, person] of this.persons) {
      if (person.timeSinceLastSeen() > this.maxAge) {
        this.persons.delete(id);
      }
    }

    return [...this.persons.values()];
  }

  /** Intersection over Union for two bboxes [x, y, w, h] */
  _iou([ax, ay, aw, ah], [bx, by, bw, bh]) {
    const ix = Math.max(0, Math.min(ax + aw, bx + bw) - Math.max(ax, bx));
    const iy = Math.max(0, Math.min(ay + ah, by + bh) - Math.max(ay, by));
    const inter = ix * iy;
    const union = aw * ah + bw * bh - inter;
    return union > 0 ? inter / union : 0;
  }

  getPersons()  { return [...this.persons.values()]; }
  getCount()    { return this.persons.size; }
  reset()       { this.persons.clear(); this.nextId = 1; }
}
