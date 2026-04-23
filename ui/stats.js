/**
 * ui/stats.js
 * Live statistics panel — updates tracking list, metrics bar, and dashboard counters.
 */

const StatsPanel = (() => {
  let totalPersonsEver  = new Set();
  let sessionStart      = null;
  let durationTimer     = null;

  function start() {
    if (sessionStart) return;
    sessionStart = Date.now();
    durationTimer = setInterval(_updateDuration, 1000);
  }

  function stop() {
    if (durationTimer) clearInterval(durationTimer);
  }

  function _updateDuration() {
    const el = document.getElementById('d-duration');
    if (!el || !sessionStart) return;
    const sec  = Math.floor((Date.now() - sessionStart) / 1000);
    const m    = String(Math.floor(sec / 60)).padStart(2, '0');
    const s    = String(sec % 60).padStart(2, '0');
    el.textContent = `${m}:${s}`;
  }

  /**
   * Update all panel elements with current persons array.
   * @param {Person[]} persons
   */
  function update(persons) {
    persons.forEach(p => totalPersonsEver.add(`${p.camName || 'unknown'}-${p.id}`));

    // Dashboard total persons
    _setText('d-total-persons', totalPersonsEver.size);

    // Tracking list
    const list = document.getElementById('tracking-list');
    if (!list) return;

    if (persons.length === 0) {
      list.innerHTML = '<div class="empty-state">No persons detected</div>';
      return;
    }

    list.innerHTML = persons.map(p => {
      const scoreColor = p.isAlert ? '#ff2d55' : (p.behaviorScore > 40 ? '#ffd60a' : '#00ff88');
      const status     = p.isAlert ? 'ALERT' : (p.behaviorScore > 40 ? 'SUSPECT' : 'NORMAL');
      const camLabel   = p.camName ? `<span style="color:#00b4d8;font-size:0.9em">[${p.camName}]</span> ` : '';
      
      return `
        <div class="track-item ${p.isAlert ? 'suspect' : (p.behaviorScore > 40 ? 'warning' : '')}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="track-id">${camLabel}ID-${p.id.toString().padStart(2, '0')}</span>
            <span style="font-size:0.65rem;font-family:var(--mono);color:${scoreColor};font-weight:700">${status}</span>
          </div>
          <div class="track-score-bar">
            <div class="track-score-fill" style="width:${p.behaviorScore}%;background:${scoreColor}"></div>
          </div>
          <span class="track-loc">
            Score: ${p.behaviorScore}% · Frames: ${p.age}
          </span>
        </div>`;
    }).join('');
  }

  function updateIndicator(elementId, state) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.className = 'indicator';
    switch (state) {
      case 'running': el.textContent = '● LIVE';    el.classList.add('active'); break;
      case 'alert':   el.textContent = '⬤ ALERT';   el.classList.add('alert');  break;
      case 'idle':    el.textContent = '● IDLE';    break;
      case 'stopped': el.textContent = '● STOPPED'; break;
    }
  }

  function updateHudTime() {
    const el = document.getElementById('hud-time');
    if (el) el.textContent = new Date().toLocaleTimeString('en-US', { hour12: false });
  }

  // Checkout log
  function addCheckoutLogEntry(result) {
    const entries = document.getElementById('checkout-log-entries');
    if (!entries) return;

    const emptyState = entries.querySelector('.empty-state');
    if (emptyState) emptyState.remove();

    const entry = document.createElement('div');
    const time  = new Date().toLocaleTimeString('en-US', { hour12: false });
    entry.className = `log-entry ${result.isMatch ? 'ok' : 'fail'}`;
    entry.innerHTML = `
      <span class="log-time">${time}</span>
      <span>${result.productClass || 'object'} ${result.detectedW}×${result.detectedH}cm</span>
      <span class="log-result ${result.isMatch ? 'ok' : 'fail'}">${result.isMatch ? '✓ MATCH' : '✗ FAIL'}</span>`;
    entries.insertBefore(entry, entries.firstChild);
  }

  // verification panel update
  function updateVerifPanel(result, expectedW, expectedH) {
    _setText('expected-size-display', `${expectedW} × ${expectedH} cm`);
    const vStatus = document.getElementById('verif-status');
    const vLabel  = document.getElementById('verif-status-label');

    if (!result) {
      _setText('detected-size-display', '--');
      _setText('variance-display', '--');
      if (vStatus) { vStatus.className = 'verif-status'; vLabel.textContent = 'Scanning...'; }
      return;
    }

    _setText('detected-size-display', `${result.detectedW} × ${result.detectedH} cm`);
    _setText('variance-display', `±${result.maxVariance}%`);

    if (vStatus) {
      vStatus.className = `verif-status ${result.isMatch ? 'ok' : 'fail'}`;
      vLabel.textContent = result.isMatch ? '✓ SIZE VERIFIED' : '✗ THEFT ALERT';
    }
    const varEl = document.getElementById('variance-display');
    if (varEl) varEl.style.color = result.isMatch ? 'var(--green)' : 'var(--red)';
  }

  function _setText(id, val) {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  }

  function reset() {
    totalPersonsEver.clear();
    sessionStart = null;
    stop();
    _setText('m-persons', 0);
    _setText('m-tracking', 0);
    _setText('m-suspects', 0);
    _setText('m-frame', 0);
    _setText('m-conf', '--');
    _setText('d-total-persons', 0);
    const list = document.getElementById('tracking-list');
    if (list) list.innerHTML = '<div class="empty-state">No persons detected yet</div>';
  }

  setInterval(updateHudTime, 1000);

  return { start, stop, update, reset, updateIndicator, addCheckoutLogEntry, updateVerifPanel };
})();
