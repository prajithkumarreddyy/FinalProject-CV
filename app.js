/**
 * app.js — Main orchestrator (v2: multi-camera + snapshots)
 */
document.addEventListener('DOMContentLoaded', () => {

  /* ══════════════════════ GLOBALS ══════════════════════ */
  const storeFeeds    = [];   // [{id, name, video, canvas, tracker, behavior, running, loopId, alertedIds}]
  const checkoutFeeds = [];
  let feedIdCounter   = 1;

  /* ══════════════════════ HERO ══════════════════════ */
  Overlay.startHeroAnimation();

  /* ══════════════════════ NAV ══════════════════════ */
  window.addEventListener('scroll', () => {
    const nb = document.getElementById('navbar');
    if (nb) nb.style.borderBottomColor = window.scrollY > 20 ? '#ffffff18' : '#ffffff0f';
    const scrollY = window.scrollY + 100;
    document.querySelectorAll('section[id]').forEach(sec => {
      const link = document.querySelector(`.nav-link[href="#${sec.id}"]`);
      if (!link) return;
      link.style.color = (scrollY >= sec.offsetTop && scrollY < sec.offsetTop + sec.offsetHeight) ? 'var(--green)' : '';
    });
  });

  /* ══════════════════════ ZONE TAGS ══════════════════════ */
  document.querySelectorAll('.zone-tag').forEach(tag => {
    tag.addEventListener('click', () => {
      document.querySelectorAll('.zone-tag').forEach(t => t.classList.remove('active'));
      tag.classList.add('active');
    });
  });

  /* ══════════════════════ PRESETS ══════════════════════ */
  document.querySelectorAll('.preset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById('product-width').value  = btn.dataset.w;
      document.getElementById('product-height').value = btn.dataset.h;
      document.getElementById('product-depth').value  = btn.dataset.d;
      document.querySelectorAll('.preset-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  /* ══════════════════════ SMOOTH SCROLL ══════════════════════ */
  document.querySelectorAll('a[href^="#"]').forEach(link => {
    link.addEventListener('click', e => {
      e.preventDefault();
      const t = document.querySelector(link.getAttribute('href'));
      if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  /* ══════════════════════════════════════════════════════
     SNAPSHOT CAPTURE UTILITY
  ══════════════════════════════════════════════════════ */
  function captureSnapshots(videoEl, person, detections) {
    const snaps = { scene: null, object: null, face: null };
    const VW = videoEl.videoWidth  || 640;
    const VH = videoEl.videoHeight || 360;

    // 1. Full scene
    const scCanvas = document.createElement('canvas');
    scCanvas.width = VW; scCanvas.height = VH;
    const scCtx = scCanvas.getContext('2d');
    scCtx.drawImage(videoEl, 0, 0, VW, VH);
    // Draw overlay bboxes on scene
    if (person) {
      const [px, py, pw, ph] = person.bbox;
      scCtx.strokeStyle = '#ff2d55'; scCtx.lineWidth = 3;
      scCtx.strokeRect(px, py, pw, ph);
      scCtx.font = 'bold 14px monospace'; scCtx.fillStyle = '#ff2d55';
      scCtx.fillText(`ID-${person.id}  ${person.behaviorScore}%`, px, py - 6);
    }
    snaps.scene = scCanvas.toDataURL('image/jpeg', 0.85);

    // 2. Object crop — find nearest non-person object
    const objectDet = detections ? detections.find(d => d.class !== 'person') : null;
    if (objectDet) {
      const [ox, oy, ow, oh] = objectDet.bbox;
      const pad = 15;
      const cx = Math.max(0, ox - pad), cy = Math.max(0, oy - pad);
      const cw = Math.min(VW - cx, ow + pad * 2), ch = Math.min(VH - cy, oh + pad * 2);
      const objCanvas = document.createElement('canvas');
      objCanvas.width = cw; objCanvas.height = ch;
      objCanvas.getContext('2d').drawImage(videoEl, cx, cy, cw, ch, 0, 0, cw, ch);
      snaps.object = objCanvas.toDataURL('image/jpeg', 0.85);
    } else {
      // Fallback: crop center region
      const cSize = Math.min(VW, VH) * 0.4;
      const objC = document.createElement('canvas');
      objC.width = cSize; objC.height = cSize;
      objC.getContext('2d').drawImage(videoEl, (VW - cSize) / 2, (VH - cSize) / 2, cSize, cSize, 0, 0, cSize, cSize);
      snaps.object = objC.toDataURL('image/jpeg', 0.85);
    }

    // 3. Face crop — person bounding box upper portion
    if (person) {
      const [fx, fy, fw, fh] = person.bbox;
      const faceH = fh * 0.4;
      const pad = 10;
      const cx2 = Math.max(0, fx - pad), cy2 = Math.max(0, fy - pad);
      const cw2 = Math.min(VW - cx2, fw + pad * 2), ch2 = Math.min(VH - cy2, faceH + pad * 2);
      const faceC = document.createElement('canvas');
      faceC.width = cw2; faceC.height = ch2;
      faceC.getContext('2d').drawImage(videoEl, cx2, cy2, cw2, ch2, 0, 0, cw2, ch2);
      snaps.face = faceC.toDataURL('image/jpeg', 0.85);
    } else {
      snaps.face = snaps.scene; // fallback
    }
    return snaps;
  }

  /* ══════════════════════════════════════════════════════
     STORE CAMERA MANAGEMENT
  ══════════════════════════════════════════════════════ */
  const storeInput     = document.getElementById('store-video-input');
  const storeDropzone  = document.getElementById('store-dropzone');
  const storeBrowse    = document.getElementById('store-browse-btn');
  const addStoreBtn    = document.getElementById('add-store-cam-btn');
  const addAnotherBtn  = document.getElementById('add-another-store-btn');
  const storeCamName   = document.getElementById('store-cam-name');

  let pendingStoreFile = null;

  storeBrowse?.addEventListener('click', () => storeInput.click());
  storeDropzone?.addEventListener('click', () => storeInput.click());
  storeDropzone?.addEventListener('dragover', e => { e.preventDefault(); });
  storeDropzone?.addEventListener('drop', e => {
    e.preventDefault();
    if (e.dataTransfer.files[0]) _selectStoreFile(e.dataTransfer.files[0]);
  });
  storeInput?.addEventListener('change', () => {
    if (storeInput.files[0]) _selectStoreFile(storeInput.files[0]);
  });

  function _selectStoreFile(file) {
    pendingStoreFile = file;
    storeDropzone.classList.add('has-file');
    storeDropzone.querySelector('.dropzone-text').innerHTML =
      `<span style="color:var(--green)">✓</span> ${file.name}`;
    addStoreBtn.disabled = false;
  }

  addStoreBtn?.addEventListener('click', () => _addStoreFeed());
  addAnotherBtn?.addEventListener('click', () => _addStoreFeed());

  async function _addStoreFeed() {
    const model = ModelLoader.getModel();
    if (!model) { alert('AI model not ready yet.'); return; }
    if (!pendingStoreFile) { alert('Please upload a video first.'); return; }

    const name = (storeCamName.value.trim()) || `Store-CAM-${feedIdCounter}`;
    const id   = feedIdCounter++;

    // Create feed card DOM
    const grid  = document.getElementById('store-feed-grid');
    const empty = document.getElementById('store-feed-empty');
    if (empty) empty.remove();

    const card = document.createElement('div');
    card.className = 'feed-card';
    card.id = `store-feed-${id}`;
    card.innerHTML = `
      <div class="feed-header">
        <span class="cam-name-badge">${name}</span>
        <span class="feed-status live">● LIVE</span>
        <button class="feed-stop-btn" data-feed-id="${id}">■ STOP</button>
      </div>
      <div class="video-container">
        <video playsinline muted></video>
        <canvas class="overlay-canvas"></canvas>
      </div>`;
    grid.appendChild(card);

    const videoEl  = card.querySelector('video');
    const canvasEl = card.querySelector('canvas');
    const statusEl = card.querySelector('.feed-status');
    const stopBtn  = card.querySelector('.feed-stop-btn');

    // Load video
    const url = URL.createObjectURL(pendingStoreFile);
    videoEl.src = url;
    videoEl.load();
    await new Promise(r => { videoEl.onloadeddata = r; });
    videoEl.currentTime = 0;
    await videoEl.play().catch(() => {});

    const confThresh  = parseInt(document.getElementById('conf-threshold').value) / 100;
    const loiterSec   = parseInt(document.getElementById('loiter-threshold').value);
    const sensitivity = parseInt(document.getElementById('sensitivity').value);

    const tracker  = new Tracker();
    const behavEng = new BehaviorEngine({ loiterThreshSec: loiterSec, sensitivityFactor: sensitivity });
    const alertCooldown = {};

    const feed = { id, name, videoEl, canvasEl, tracker, behavEng, running: true, loopId: null, alertCooldown };
    storeFeeds.push(feed);

    // Enable "add another"
    addAnotherBtn.disabled = false;
    _updateStoreMetrics();

    // Reset form
    storeCamName.value = '';
    pendingStoreFile = null;
    storeDropzone.classList.remove('has-file');
    storeDropzone.querySelector('.dropzone-text').innerHTML =
      'Drag &amp; drop video or <span class="dropzone-link" id="store-browse-btn">browse</span>';
    addStoreBtn.disabled = true;
    // Re-bind browse click
    storeDropzone.querySelector('.dropzone-link')?.addEventListener('click', e => {
      e.stopPropagation(); storeInput.click();
    });

    StatsPanel.start();

    // Detection loop
    let lastDetections = [];
    async function loop() {
      if (!feed.running || videoEl.paused || videoEl.ended) {
        _stopStoreFeed(feed);
        return;
      }
      try {
        const detections = await model.detect(videoEl, undefined, confThresh);
        lastDetections = detections;
        const frameInfo = { width: videoEl.videoWidth || 640, height: videoEl.videoHeight || 360, frameNum: 0 };
        const persons = tracker.update(detections);
        const alerts  = behavEng.score(persons, frameInfo);
        Overlay.drawStoreFeed(canvasEl, videoEl, persons);
        _updateStoreMetrics();

        for (const p of alerts) {
          const now = Date.now();
          if (!feed.alertCooldown[p.id] || (now - feed.alertCooldown[p.id]) > 8000) {
            feed.alertCooldown[p.id] = now;
            statusEl.className = 'feed-status alert'; statusEl.textContent = '⬤ ALERT';
            setTimeout(() => { if (feed.running) { statusEl.className = 'feed-status live'; statusEl.textContent = '● LIVE'; } }, 3000);

            const snaps = captureSnapshots(videoEl, p, lastDetections);
            const zone  = document.querySelector('.zone-tag.active')?.textContent?.toUpperCase() || 'STORE FLOOR';
            AlertManager.addAlert({
              type:        p.behaviorScore > 80 ? 'theft' : 'suspicious',
              description: p.behaviorScore > 80 ? 'High-risk theft behavior detected' : (p.stationaryFrames > 100 ? 'Prolonged loitering in aisle' : 'Suspicious behavior pattern'),
              zone,
              confidence:  p.behaviorScore,
              personId:    p.id,
              cameraName:  name,
              snapshots:   snaps,
            });
            Overlay.pushActivity(alerts.length);
            Overlay.drawActivityChart(document.getElementById('activity-chart'));
          }
        }
      } catch (_) {}
      feed.loopId = requestAnimationFrame(loop);
    }
    loop();

    stopBtn.addEventListener('click', () => _stopStoreFeed(feed));
  }

  function _stopStoreFeed(feed) {
    feed.running = false;
    if (feed.loopId) cancelAnimationFrame(feed.loopId);
    feed.videoEl.pause();
    const card = document.getElementById(`store-feed-${feed.id}`);
    if (card) {
      const st = card.querySelector('.feed-status');
      if (st) { st.className = 'feed-status stopped'; st.textContent = '● STOPPED'; }
    }
    _updateStoreMetrics();
  }

  function _updateStoreMetrics() {
    const active = storeFeeds.filter(f => f.running);
    const allPersons = [];
    
    active.forEach(f => {
      f.tracker.getPersons().forEach(p => {
        // Clone for UI to avoid mutating original, add cam info
        const uiClone = Object.assign(Object.create(Object.getPrototypeOf(p)), p);
        uiClone.camName = f.name;
        allPersons.push(uiClone);
      });
    });

    const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setText('m-cameras',  storeFeeds.length);
    setText('m-persons',  allPersons.length);
    setText('m-tracking', allPersons.length);
    setText('m-suspects', allPersons.filter(p => p.isAlert).length);
    
    // Update dashboard and side list
    StatsPanel.update(allPersons);
    
    const uniqueIds = new Set();
    storeFeeds.forEach(f => {
      [...f.tracker.persons.keys()].forEach(id => uniqueIds.add(`${f.name}-${id}`));
    });
    setText('d-total-persons', uniqueIds.size);
  }

  /* ══════════════════════════════════════════════════════
     CHECKOUT CAMERA MANAGEMENT
  ══════════════════════════════════════════════════════ */
  const checkoutInput     = document.getElementById('checkout-video-input');
  const checkoutDropzone  = document.getElementById('checkout-dropzone');
  const checkoutBrowse    = document.getElementById('checkout-browse-btn');
  const addCheckoutBtn    = document.getElementById('add-checkout-cam-btn');
  const addAnotherCOBtn   = document.getElementById('add-another-checkout-btn');
  const checkoutCamName   = document.getElementById('checkout-cam-name');

  let pendingCheckoutFile = null;

  checkoutBrowse?.addEventListener('click', () => checkoutInput.click());
  checkoutDropzone?.addEventListener('click', () => checkoutInput.click());
  checkoutDropzone?.addEventListener('dragover', e => { e.preventDefault(); });
  checkoutDropzone?.addEventListener('drop', e => {
    e.preventDefault();
    if (e.dataTransfer.files[0]) _selectCheckoutFile(e.dataTransfer.files[0]);
  });
  checkoutInput?.addEventListener('change', () => {
    if (checkoutInput.files[0]) _selectCheckoutFile(checkoutInput.files[0]);
  });

  function _selectCheckoutFile(file) {
    pendingCheckoutFile = file;
    checkoutDropzone.classList.add('has-file');
    const txt = checkoutDropzone.querySelector('.dropzone-text');
    if (txt) txt.innerHTML = `<span style="color:var(--green)">✓</span> ${file.name}`;
    addCheckoutBtn.disabled = false;
  }

  addCheckoutBtn?.addEventListener('click',    () => _addCheckoutFeed());
  addAnotherCOBtn?.addEventListener('click',   () => _addCheckoutFeed());

  async function _addCheckoutFeed() {
    const model = ModelLoader.getModel();
    if (!model) { alert('AI model not ready yet.'); return; }
    if (!pendingCheckoutFile) { alert('Please upload a checkout video first.'); return; }

    const name = (checkoutCamName.value.trim()) || `Checkout-CAM-${feedIdCounter}`;
    const id   = feedIdCounter++;

    const W   = parseFloat(document.getElementById('product-width').value)  || 8;
    const H   = parseFloat(document.getElementById('product-height').value) || 12;
    const D   = parseFloat(document.getElementById('product-depth').value)  || 5;
    const tol = parseFloat(document.getElementById('size-tolerance').value) || 15;

    const coEngine = new SelfCheckoutEngine({ tolerancePct: tol });
    coEngine.setExpected(W, H, D);
    StatsPanel.updateVerifPanel(null, W, H);

    const grid  = document.getElementById('checkout-feed-grid');
    const empty = document.getElementById('checkout-feed-empty');
    if (empty) empty.remove();

    const card = document.createElement('div');
    card.className = 'feed-card';
    card.id = `checkout-feed-${id}`;
    card.innerHTML = `
      <div class="feed-header">
        <span class="cam-name-badge">${name}</span>
        <span class="feed-status live">● LIVE</span>
        <button class="feed-stop-btn" data-feed-id="${id}">■ STOP</button>
      </div>
      <div class="video-container">
        <video playsinline muted></video>
        <canvas class="overlay-canvas"></canvas>
      </div>`;
    grid.appendChild(card);

    const videoEl  = card.querySelector('video');
    const canvasEl = card.querySelector('canvas');
    const statusEl = card.querySelector('.feed-status');
    const stopBtn  = card.querySelector('.feed-stop-btn');

    const url = URL.createObjectURL(pendingCheckoutFile);
    videoEl.src = url;
    videoEl.load();
    await new Promise(r => { videoEl.onloadeddata = r; });
    videoEl.currentTime = 0;
    await videoEl.play().catch(() => {});

    const feed = { id, name, videoEl, canvasEl, coEngine, running: true, loopId: null, lastResult: null };
    checkoutFeeds.push(feed);
    addAnotherCOBtn.disabled = false;

    // Reset form
    checkoutCamName.value = '';
    pendingCheckoutFile = null;
    checkoutDropzone.classList.remove('has-file');
    const txt = checkoutDropzone.querySelector('.dropzone-text');
    if (txt) txt.innerHTML = '<span class="dropzone-link" id="checkout-browse-btn">Upload checkout video</span>';
    addCheckoutBtn.disabled = true;
    checkoutDropzone.querySelector('.dropzone-link')?.addEventListener('click', e => {
      e.stopPropagation(); checkoutInput.click();
    });

    let lastVerifyTime = 0;

    async function loop() {
      if (!feed.running || videoEl.paused || videoEl.ended) {
        _stopCheckoutFeed(feed);
        return;
      }
      try {
        const detections = await model.detect(videoEl);
        const frameInfo  = { width: videoEl.videoWidth || 640, height: videoEl.videoHeight || 360 };
        const result = coEngine.analyse(detections, frameInfo);

        Overlay.drawCheckoutFeed(canvasEl, videoEl, detections, result, W, H);

        if (result) {
          feed.lastResult = result;
          const now = Date.now();
          if (now - lastVerifyTime > 2000) {
            lastVerifyTime = now;
            StatsPanel.updateVerifPanel(result, W, H);
            Overlay.drawSizeChart(document.getElementById('size-chart'), W, H, result.detectedW, result.detectedH);
            StatsPanel.addCheckoutLogEntry(result);

            if (!result.isMatch) {
              statusEl.className = 'feed-status alert'; statusEl.textContent = '⬤ ALERT';
              setTimeout(() => { if (feed.running) { statusEl.className = 'feed-status live'; statusEl.textContent = '● LIVE'; } }, 3000);

              const snaps = captureSnapshots(videoEl, null, detections);
              AlertManager.addAlert({
                type:        'checkout',
                description: `Size mismatch · ${result.detectedW}×${result.detectedH}cm vs expected ${W}×${H}cm`,
                zone:        'SELF-CHECKOUT',
                confidence:  result.confidence,
                cameraName:  name,
                snapshots:   snaps,
              });
            }
          }
        }
      } catch (_) {}
      feed.loopId = requestAnimationFrame(loop);
    }
    loop();

    stopBtn.addEventListener('click', () => _stopCheckoutFeed(feed));
  }

  function _stopCheckoutFeed(feed) {
    feed.running = false;
    if (feed.loopId) cancelAnimationFrame(feed.loopId);
    feed.videoEl.pause();
    const card = document.getElementById(`checkout-feed-${feed.id}`);
    if (card) {
      const st = card.querySelector('.feed-status');
      if (st) { st.className = 'feed-status stopped'; st.textContent = '● STOPPED'; }
    }
  }

  /* ══════════════════════ INITIAL CHARTS ══════════════════════ */
  const initSC = document.getElementById('size-chart');
  if (initSC) Overlay.drawSizeChart(initSC, 8, 12, null, null);
  const actC = document.getElementById('activity-chart');
  if (actC) Overlay.drawActivityChart(actC);
});
