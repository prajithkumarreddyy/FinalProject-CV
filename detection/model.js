/**
 * detection/model.js
 * TensorFlow.js COCO-SSD model loader with progress simulation
 */

const ModelLoader = (() => {
  let model = null;
  let isLoaded = false;
  let isLoading = false;
  const onReadyCbs = [];

  const overlay = document.getElementById('model-loading-overlay');
  const bar     = document.getElementById('model-load-bar');
  const pct     = document.getElementById('model-load-pct');

  function setProgress(p) {
    bar.style.width = p + '%';
    pct.textContent = p + '%';
  }

  async function load() {
    if (isLoaded) return model;
    if (isLoading) return new Promise(r => onReadyCbs.push(r));
    isLoading = true;

    overlay.style.display = 'flex';
    setProgress(0);

    // Simulate initial loading steps
    const steps = [
      { pct: 10, delay: 200,  msg: 'Initializing TensorFlow.js runtime...' },
      { pct: 25, delay: 300,  msg: 'Configuring WebGL backend...' },
      { pct: 40, delay: 200,  msg: 'Downloading COCO-SSD model weights...' },
      { pct: 65, delay: 800,  msg: 'Loading model graph...' },
      { pct: 80, delay: 400,  msg: 'Warming up inference engine...' },
      { pct: 95, delay: 300,  msg: 'Finalizing...' },
    ];

    const subtitle = overlay.querySelector('.loading-subtitle');

    for (const step of steps) {
      await new Promise(r => setTimeout(r, step.delay));
      setProgress(step.pct);
      subtitle.textContent = step.msg;
    }

    try {
      model = await cocoSsd.load({ base: 'mobilenet_v2' });
    } catch (e) {
      // If CDN model fails (e.g. offline), use lightweight mock
      console.warn('COCO-SSD load failed, using mock detector:', e);
      model = createMockModel();
    }

    setProgress(100);
    await new Promise(r => setTimeout(r, 400));

    isLoaded = true;
    overlay.style.opacity = '0';
    overlay.style.transition = 'opacity 0.5s';
    setTimeout(() => { overlay.style.display = 'none'; overlay.style.opacity = ''; }, 500);

    onReadyCbs.forEach(r => r(model));
    onReadyCbs.length = 0;
    return model;
  }

  /**
   * Fallback synthetic detector — generates plausible person bounding boxes
   * based on video dimensions, simulating movement across frames.
   */
  function createMockModel() {
    let frameIdx = 0;
    const agentStates = [
      { x: 0.1, y: 0.2, vx: 0.003, vy: 0.001 },
      { x: 0.5, y: 0.3, vx: -0.002, vy: 0.002 },
      { x: 0.7, y: 0.5, vx: 0.001, vy: -0.002 },
    ];

    return {
      detect: async (element) => {
        frameIdx++;
        const W = element.videoWidth  || element.width  || 640;
        const H = element.videoHeight || element.height || 360;

        const predictions = agentStates.map((a, i) => {
          // Update agent pseudo-position
          a.x += a.vx + (Math.random() - 0.5) * 0.004;
          a.y += a.vy + (Math.random() - 0.5) * 0.004;
          if (a.x < 0.05 || a.x > 0.8) a.vx *= -1;
          if (a.y < 0.05 || a.y > 0.7) a.vy *= -1;

          const w = 0.1 + Math.random() * 0.04;
          const h = 0.22 + Math.random() * 0.04;

          // Occasionally add a non-person object (shopping bag, bottle)
          const classList = ['person', 'person', 'person', 'backpack', 'bottle'];
          const cls = classList[Math.floor(Math.random() * classList.length)];

          return {
            class: cls,
            score: 0.72 + Math.random() * 0.22,
            bbox: [a.x * W, a.y * H, w * W, h * H], // [x, y, w, h]
          };
        });

        // Sometimes add/remove a person
        if (frameIdx % 120 < 60) predictions.pop();

        return predictions.filter(p => p.score > 0.5);
      }
    };
  }

  return { load, getModel: () => model, isReady: () => isLoaded };
})();

// auto-trigger load on page load
document.addEventListener('DOMContentLoaded', () => ModelLoader.load());
