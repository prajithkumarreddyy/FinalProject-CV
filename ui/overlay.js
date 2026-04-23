/**
 * ui/overlay.js
 * Canvas drawing utilities — bounding boxes, trails, heatmap, charts.
 */

const Overlay = (() => {

  /* ─── Color helpers ──────────────────────────────────────────────────── */
  function hex2rgba(hex, alpha) {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  /* ─── Heatmap accumulation ───────────────────────────────────────────── */
  const heatData = {}; // key: "gx,gy" => count
  const HEAT_GRID = 20; // grid cells per row

  function updateHeatmap(persons, frameW, frameH) {
    for (const p of persons) {
      const gx = Math.floor((p.center.x / frameW) * HEAT_GRID);
      const gy = Math.floor((p.center.y / frameH) * HEAT_GRID);
      const key = `${gx},${gy}`;
      heatData[key] = (heatData[key] || 0) + 1;
    }
  }

  function drawHeatmap(canvas, frameW, frameH) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#060a0e';
    ctx.fillRect(0, 0, W, H);

    const maxVal = Math.max(1, ...Object.values(heatData));

    for (const [key, val] of Object.entries(heatData)) {
      const [gx, gy] = key.split(',').map(Number);
      const intensity = val / maxVal;
      const cx = (gx / HEAT_GRID) * W + W / HEAT_GRID / 2;
      const cy = (gy / HEAT_GRID) * H + H / HEAT_GRID / 2;
      const r  = (W / HEAT_GRID) * 1.2;

      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, `rgba(255,45,85,${intensity * 0.85})`);
      grad.addColorStop(0.5, `rgba(255,150,0,${intensity * 0.4})`);
      grad.addColorStop(1, 'transparent');
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }

  /* ─── Person bounding box + trail ───────────────────────────────────── */
  function drawPerson(ctx, person, scale) {
    const [x, y, w, h] = person.bbox.map(v => v * scale);
    const color = person.isAlert ? '#ff2d55' : (person.behaviorScore > 40 ? '#ffd60a' : person.color);
    const alpha = person.isAlert ? 1 : 0.85;

    // Bounding box
    ctx.strokeStyle = color;
    ctx.lineWidth = person.isAlert ? 2.5 : 1.5;
    ctx.setLineDash(person.isAlert ? [] : [5, 3]);
    ctx.strokeRect(x, y, w, h);
    ctx.setLineDash([]);

    // Corner accent marks
    const cLen = Math.min(w, h) * 0.18;
    ctx.lineWidth = 2;
    [
      [x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]
    ].forEach(([cx, cy, sx, sy]) => {
      ctx.beginPath();
      ctx.moveTo(cx + sx * cLen, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + sy * cLen);
      ctx.strokeStyle = color; ctx.stroke();
    });

    // Alert flash overlay
    if (person.isAlert) {
      ctx.fillStyle = `rgba(255,45,85,${0.08 + Math.sin(Date.now() / 200) * 0.04})`;
      ctx.fillRect(x, y, w, h);
    }

    // Label tag
    const label = `ID-${person.id}  ${person.behaviorScore}%`;
    ctx.font = `bold 11px "JetBrains Mono", monospace`;
    const lw = ctx.measureText(label).width;
    ctx.fillStyle = color;
    ctx.fillRect(x, y - 22, lw + 12, 20);
    ctx.fillStyle = '#000';
    ctx.fillText(label, x + 6, y - 7);

    // Trail
    if (person.trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(person.trail[0].x * scale, person.trail[0].y * scale);
      for (let i = 1; i < person.trail.length; i++) {
        ctx.lineTo(person.trail[i].x * scale, person.trail[i].y * scale);
      }
      ctx.strokeStyle = hex2rgba(color, 0.4);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Behavior score ring
    const ringX = x + w - 18;
    const ringY = y + h - 18;
    ctx.beginPath();
    ctx.arc(ringX, ringY, 10, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ringX, ringY, 10, -Math.PI / 2, -Math.PI / 2 + (person.behaviorScore / 100) * Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  /* ─── Draw all detections ────────────────────────────────────────────── */
  function drawStoreFeed(canvas, video, persons) {
    const ctx = canvas.getContext('2d');
    const VW = video.videoWidth  || canvas.width;
    const VH = video.videoHeight || canvas.height;

    // Fit canvas to video
    canvas.width  = canvas.offsetWidth  || 640;
    canvas.height = canvas.offsetHeight || 360;

    const scale = Math.min(canvas.width / VW, canvas.height / VH);
    const offX  = (canvas.width  - VW * scale) / 2;
    const offY  = (canvas.height - VH * scale) / 2;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Scanline overlay
    ctx.fillStyle = 'rgba(0,255,136,0.015)';
    for (let y = 0; y < canvas.height; y += 4) {
      ctx.fillRect(0, y, canvas.width, 1);
    }

    ctx.save();
    ctx.translate(offX, offY);

    for (const person of persons) {
      drawPerson(ctx, person, scale);
    }

    // Timestamp watermark
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(0,255,136,0.7)';
    const now = new Date();
    ctx.fillText(
      `${now.toLocaleTimeString()}  STORE FLOOR  REC`,
      8, VH * scale - 10
    );

    ctx.restore();
  }

  /* ─── Checkout canvas ────────────────────────────────────────────────── */
  function drawCheckoutFeed(canvas, video, detections, result, expectedW, expectedH) {
    const ctx = canvas.getContext('2d');
    const VW = video.videoWidth  || canvas.width;
    const VH = video.videoHeight || canvas.height;

    canvas.width  = canvas.offsetWidth  || 640;
    canvas.height = canvas.offsetHeight || 360;

    const scale = Math.min(canvas.width / VW, canvas.height / VH);
    const offX  = (canvas.width  - VW * scale) / 2;
    const offY  = (canvas.height - VH * scale) / 2;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.translate(offX, offY);

    // Draw all detected objects
    for (const det of detections) {
      const [x, y, w, h] = det.bbox.map(v => v * scale);
      const isProduct = det.class !== 'person';
      const color = isProduct
        ? (result ? (result.isMatch ? '#00ff88' : '#ff2d55') : '#ffd60a')
        : '#00b4d8';

      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.setLineDash(isProduct ? [] : [4, 3]);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);

      // Label
      const lbl = `${det.class} ${(det.score * 100).toFixed(0)}%`;
      ctx.font = '11px "JetBrains Mono", monospace';
      const lw = ctx.measureText(lbl).width;
      ctx.fillStyle = color;
      ctx.fillRect(x, y - 20, lw + 10, 18);
      ctx.fillStyle = '#000';
      ctx.fillText(lbl, x + 5, y - 6);

      // Measurement lines on product
      if (isProduct && result) {
        // Width line
        ctx.strokeStyle = '#00b4d8';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 2]);
        ctx.beginPath(); ctx.moveTo(x, y + h + 10); ctx.lineTo(x + w, y + h + 10); ctx.stroke();
        ctx.fillStyle = '#00b4d8'; ctx.font = '10px monospace';
        ctx.fillText(`${result.detectedW}cm`, x + w / 2 - 14, y + h + 22);
        // Height line
        ctx.beginPath(); ctx.moveTo(x - 10, y); ctx.lineTo(x - 10, y + h); ctx.stroke();
        ctx.fillText(`${result.detectedH}cm`, x - 38, y + h / 2 + 4);
        ctx.setLineDash([]);
      }
    }

    // Result banner
    if (result) {
      const bannerColor = result.isMatch ? '#00ff88' : '#ff2d55';
      const bannerText  = result.isMatch ? '✓ SIZE VERIFIED — NO ALERT' : '⚠ SIZE MISMATCH — THEFT ALERT';
      ctx.fillStyle = hex2rgba(bannerColor, 0.15);
      ctx.fillRect(0, 0, VW * scale, 32);
      ctx.strokeStyle = bannerColor;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(0, 0, VW * scale, 32);
      ctx.fillStyle = bannerColor;
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.fillText(bannerText, 10, 21);
    }

    ctx.restore();
  }

  /* ─── Size comparison chart (bar) ───────────────────────────────────── */
  function drawSizeChart(canvas, expectedW, expectedH, detectedW, detectedH) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#080c10';
    ctx.fillRect(0, 0, W, H);

    if (!expectedW) return;

    const barData = [
      { label: 'Width',  exp: expectedW, det: detectedW  || 0 },
      { label: 'Height', exp: expectedH, det: detectedH  || 0 },
    ];
    const maxVal = Math.max(expectedW, expectedH, detectedW || 0, detectedH || 0, 1) * 1.3;

    const barW   = 48;
    const gap    = 28;
    const chartH = H - 60;
    const startX = 28;
    const baseY  = chartH + 20;

    barData.forEach((d, gi) => {
      const gx = startX + gi * (barW * 2 + gap + 20);

      // Expected bar
      const expH = (d.exp / maxVal) * chartH;
      ctx.fillStyle = '#00ff8888';
      ctx.fillRect(gx, baseY - expH, barW, expH);
      ctx.strokeStyle = '#00ff88';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gx, baseY - expH, barW, expH);

      // Detected bar
      const detH = (d.det / maxVal) * chartH;
      const mismatch = d.det && Math.abs(d.det - d.exp) / d.exp * 100 > 15;
      ctx.fillStyle = mismatch ? '#ff2d5566' : '#ffd60a66';
      ctx.fillRect(gx + barW + 6, baseY - detH, barW, detH);
      ctx.strokeStyle = mismatch ? '#ff2d55' : '#ffd60a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gx + barW + 6, baseY - detH, barW, detH);

      // Labels
      ctx.fillStyle = '#8892a0';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(d.label, gx + barW + 3, baseY + 16);
      ctx.fillText(d.exp + 'cm', gx + barW / 2, baseY - expH - 5);
      if (d.det) ctx.fillText(d.det + 'cm', gx + barW + 6 + barW / 2, baseY - detH - 5);
      ctx.textAlign = 'left';
    });

    // Baseline
    ctx.strokeStyle = '#1e2d40';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, baseY); ctx.lineTo(W, baseY);
    ctx.stroke();
  }

  /* ─── Activity timeline chart ─────────────────────────────────────────── */
  const activityLog = []; // {t, val} — alert count over time

  function pushActivity(val) {
    activityLog.push({ t: Date.now(), val });
    if (activityLog.length > 120) activityLog.shift();
  }

  function drawActivityChart(canvas) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#080c10';
    ctx.fillRect(0, 0, W, H);

    if (activityLog.length < 2) return;

    const maxVal = Math.max(1, ...activityLog.map(d => d.val));
    const padX = 20, padY = 16;
    const chartW = W - padX * 2;
    const chartH = H - padY * 2;

    // Grid
    ctx.strokeStyle = '#1a2030';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const y = padY + (chartH / 4) * i;
      ctx.beginPath(); ctx.moveTo(padX, y); ctx.lineTo(W - padX, y); ctx.stroke();
    }

    // Area fill
    const grad = ctx.createLinearGradient(0, padY, 0, padY + chartH);
    grad.addColorStop(0, 'rgba(255,45,85,0.4)');
    grad.addColorStop(1, 'rgba(255,45,85,0.02)');

    ctx.beginPath();
    activityLog.forEach((d, i) => {
      const x = padX + (i / (activityLog.length - 1)) * chartW;
      const y = padY + chartH - (d.val / maxVal) * chartH;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    const lastX = padX + chartW;
    const lastY = padY + chartH;
    ctx.lineTo(lastX, lastY);
    ctx.lineTo(padX, lastY);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Line
    ctx.beginPath();
    activityLog.forEach((d, i) => {
      const x = padX + (i / (activityLog.length - 1)) * chartW;
      const y = padY + chartH - (d.val / maxVal) * chartH;
      i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    });
    ctx.strokeStyle = '#ff2d55';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /* ─── Hero canvas demo animation ─────────────────────────────────────── */
  function startHeroAnimation() {
    const canvas = document.getElementById('hero-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;

    const demoPersons = [
      { x: 80,  y: 60,  vx: 0.6,  vy: 0.3,  w: 40, h: 90, score: 15, id: 1, color: '#00ff88', trail: [] },
      { x: 250, y: 80,  vx: -0.4, vy: 0.5,  w: 38, h: 88, score: 72, id: 2, color: '#ff2d55', trail: [] },
      { x: 380, y: 100, vx: 0.3,  vy: -0.4, w: 42, h: 92, score: 38, id: 3, color: '#ffd60a', trail: [] },
    ];
    let frame = 0;

    function tick() {
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, W, H);

      // Scanlines
      ctx.fillStyle = 'rgba(0,255,136,0.015)';
      for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);

      // Grid
      ctx.strokeStyle = 'rgba(0,255,136,0.04)';
      ctx.lineWidth = 1;
      for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      for (const p of demoPersons) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 10 || p.x + p.w > W - 10) p.vx *= -1;
        if (p.y < 10 || p.y + p.h > H - 10) p.vy *= -1;
        p.score += (Math.random() - 0.5) * 3;
        p.score  = Math.max(0, Math.min(100, p.score));

        p.trail.push({ x: p.x + p.w / 2, y: p.y + p.h / 2 });
        if (p.trail.length > 20) p.trail.shift();

        const color = p.score > 60 ? '#ff2d55' : (p.score > 35 ? '#ffd60a' : '#00ff88');
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.5;
        ctx.setLineDash(p.score > 60 ? [] : [4, 3]);
        ctx.strokeRect(p.x, p.y, p.w, p.h);
        ctx.setLineDash([]);

        // Trail
        if (p.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          p.trail.forEach(pt => ctx.lineTo(pt.x, pt.y));
          ctx.strokeStyle = color + '44';
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        // Label
        const lbl = `ID-${p.id} ${p.score.toFixed(0)}%`;
        ctx.font = '10px monospace';
        ctx.fillStyle = color;
        ctx.fillRect(p.x, p.y - 18, ctx.measureText(lbl).width + 8, 16);
        ctx.fillStyle = '#000';
        ctx.fillText(lbl, p.x + 4, p.y - 6);

        // Alert flash
        if (p.score > 60 && frame % 10 < 5) {
          ctx.fillStyle = 'rgba(255,45,85,0.1)';
          ctx.fillRect(p.x, p.y, p.w, p.h);
        }
      }

      // HUD
      ctx.fillStyle = 'rgba(0,255,136,0.7)';
      ctx.font = '10px "JetBrains Mono", monospace';
      ctx.fillText(new Date().toLocaleTimeString(), 8, H - 8);

      frame++;

      // Update HUD counters
      const suspects = demoPersons.filter(p => p.score > 60).length;
      const persEl = document.getElementById('hud-persons');
      const altEl  = document.getElementById('hud-alerts');
      if (persEl) persEl.textContent = demoPersons.length;
      if (altEl)  altEl.textContent  = suspects;

      requestAnimationFrame(tick);
    }
    tick();
  }

  return {
    drawStoreFeed,
    drawCheckoutFeed,
    drawSizeChart,
    drawActivityChart,
    drawHeatmap,
    updateHeatmap,
    pushActivity,
    startHeroAnimation,
    resetHeat: () => { for (const k in heatData) delete heatData[k]; },
  };
})();
