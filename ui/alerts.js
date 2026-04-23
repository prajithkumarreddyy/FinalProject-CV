/**
 * ui/alerts.js
 * Alert log management — adds, filters, and renders alert rows.
 * Now includes: snapshot evidence (scene/object/face), camera name, photo button.
 */

const AlertManager = (() => {
  const alerts = [];
  let filterType = 'all';

  const TYPES = {
    theft:      { label: 'THEFT',      class: 'theft',      emoji: '🚨' },
    suspicious: { label: 'SUSPICIOUS', class: 'suspicious', emoji: '⚠️' },
    checkout:   { label: 'CHECKOUT',   class: 'checkout',   emoji: '📦' },
    clear:      { label: 'CLEAR',      class: 'clear',      emoji: '✅' },
  };

  /**
   * @param {Object} opts
   * @param {string} opts.type
   * @param {string} opts.description
   * @param {string} opts.zone
   * @param {number} opts.confidence
   * @param {number} opts.personId
   * @param {string} opts.cameraName    — unique camera identifier
   * @param {Object} opts.snapshots     — {scene, object, face} dataURLs
   */
  function addAlert({ type, description, zone, confidence, personId, cameraName, snapshots }) {
    const entry = {
      id:          alerts.length + 1,
      type:        type || 'suspicious',
      description: description || 'Suspicious activity detected',
      zone:        zone || 'STORE FLOOR',
      confidence:  confidence  || Math.floor(60 + Math.random() * 35),
      personId:    personId    || null,
      cameraName:  cameraName  || 'Unknown Camera',
      snapshots:   snapshots   || null,   // {scene:dataUrl, object:dataUrl, face:dataUrl}
      timestamp:   new Date(),
    };
    alerts.unshift(entry);
    if (alerts.length > 200) alerts.pop();
    _render();
    _updateCounters();
    _showToast(entry);
    return entry;
  }

  function _render() {
    const body = document.getElementById('alert-log-body');
    if (!body) return;

    const filtered = filterType === 'all'
      ? alerts
      : alerts.filter(a => a.type === filterType);

    if (filtered.length === 0) {
      body.innerHTML = `
        <div class="empty-alert-state">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#ffffff22" stroke-width="1"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
          <p>No ${filterType === 'all' ? '' : filterType + ' '}alerts yet</p>
        </div>`;
      return;
    }

    body.innerHTML = filtered.map(a => {
      const info = TYPES[a.type] || TYPES.suspicious;
      const time = a.timestamp.toLocaleTimeString('en-US', { hour12: false });
      const pid  = a.personId ? `ID-${a.personId}` : '';
      const hasSnap = a.snapshots && a.snapshots.scene;
      const photoBtn = hasSnap
        ? `<button class="alert-photo-btn" data-alert-id="${a.id}" title="View evidence snapshots">📸</button>`
        : '';
      return `
        <div class="alert-row" data-type="${a.type}">
          <span class="alert-time">${time}</span>
          <span class="alert-badge ${info.class}">${info.emoji} ${info.label}</span>
          <span class="alert-desc">${a.description} ${pid ? `<span style="color:#8892a0;font-size:0.72em">(${pid})</span>` : ''}</span>
          <span class="alert-cam-name">${a.cameraName}</span>
          <span class="alert-conf">${a.confidence}%</span>
          ${photoBtn}
        </div>`;
    }).join('');

    // Attach photo button click handlers
    body.querySelectorAll('.alert-photo-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const alertId = parseInt(btn.dataset.alertId);
        const entry = alerts.find(a => a.id === alertId);
        if (entry) _openSnapModal(entry);
      });
    });
  }

  function _updateCounters() {
    const theftCount = alerts.filter(a => a.type === 'theft').length;
    const suspCount  = alerts.filter(a => a.type === 'suspicious').length;

    const dA = document.getElementById('d-alerts');
    const dS = document.getElementById('d-suspicious');
    const hA = document.getElementById('hud-alerts');
    const mF = document.getElementById('m-frame');

    if (dA) dA.textContent = theftCount;
    if (dS) dS.textContent = suspCount;
    if (hA) hA.textContent = theftCount;
    if (mF) mF.textContent = theftCount + suspCount;
  }

  function _showToast(entry) {
    if (entry.type !== 'theft' && entry.type !== 'checkout') return;
    const toast  = document.getElementById('global-alert-toast');
    const title  = document.getElementById('toast-title');
    const body   = document.getElementById('toast-body');
    if (!toast) return;

    title.textContent = entry.type === 'theft' ? '🚨 THEFT ALERT' : '📦 CHECKOUT ALERT';
    body.textContent  = `${entry.description} · ${entry.cameraName}`;
    toast.classList.remove('hidden');

    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.add('hidden'), 6000);
  }

  /* ─── SNAPSHOT MODAL ─────────────────────────────────────── */
  function _openSnapModal(entry) {
    const modal = document.getElementById('snap-modal');
    if (!modal || !entry.snapshots) return;

    document.getElementById('snap-modal-cam').textContent = entry.cameraName;
    document.getElementById('snap-time').textContent = entry.timestamp.toLocaleTimeString('en-US', { hour12: false });
    document.getElementById('snap-alert-type').textContent = (TYPES[entry.type] || TYPES.suspicious).label;

    // Set images
    const imgs = entry.snapshots;
    document.getElementById('snap-img-scene').src  = imgs.scene  || '';
    document.getElementById('snap-img-object').src = imgs.object || '';
    document.getElementById('snap-img-face').src   = imgs.face   || '';

    // Show first tab
    modal.querySelectorAll('.snap-tab').forEach(t => t.classList.remove('active'));
    modal.querySelectorAll('.snap-pane').forEach(p => p.classList.remove('active'));
    modal.querySelector('.snap-tab[data-tab="scene"]').classList.add('active');
    document.getElementById('snap-pane-scene').classList.add('active');

    modal.classList.remove('hidden');
  }

  function setFilter(type) {
    filterType = type;
    document.querySelectorAll('.filter-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.filter === type);
    });
    _render();
  }

  function clear() {
    alerts.length = 0;
    _render();
    _updateCounters();
  }

  function getAll() { return alerts; }

  // Wire buttons on DOM load
  document.addEventListener('DOMContentLoaded', () => {
    // Filter buttons
    document.querySelectorAll('.filter-btn').forEach(btn => {
      btn.addEventListener('click', () => setFilter(btn.dataset.filter));
    });
    const clearBtn = document.getElementById('clear-log-btn');
    if (clearBtn) clearBtn.addEventListener('click', clear);
    const toastClose = document.getElementById('toast-close-btn');
    if (toastClose) toastClose.addEventListener('click', () => {
      document.getElementById('global-alert-toast').classList.add('hidden');
    });

    // Snapshot modal: close
    const snapClose = document.getElementById('snap-modal-close');
    if (snapClose) snapClose.addEventListener('click', () => {
      document.getElementById('snap-modal').classList.add('hidden');
    });
    // Click outside to close
    const snapModal = document.getElementById('snap-modal');
    if (snapModal) snapModal.addEventListener('click', e => {
      if (e.target === snapModal) snapModal.classList.add('hidden');
    });
    // Snap tabs
    document.querySelectorAll('.snap-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.snap-tab').forEach(t => t.classList.remove('active'));
        document.querySelectorAll('.snap-pane').forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById('snap-pane-' + tab.dataset.tab).classList.add('active');
      });
    });
  });

  return { addAlert, setFilter, clear, getAll };
})();
