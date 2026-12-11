/**
 * co_showcase/js/main.js
 * Editorial interactions:
 *  - Scroll progress bar & active navigation highlight
 *  - Hero 4-stage interactive device preview
 *  - Section 01 / WHY cards + optional GSAP subtle reveals
 *  - Section 02 / JOURNEY Scroll Depth-of-Field Blur + 5 auto-running simulators
 *  - Hand-drawn circuit sketch Lightbox
 *  - Section 03 / FILM auto-detect reflection.mp4 + 5-Act interactive narrative theater
 */

(function () {
  'use strict';

  const DATA = window.CO_DATA;
  if (!DATA) return;

  /* =========================================================================
     1. Scroll Progress Bar & Nav Active Anchor
     ========================================================================= */
  const progressEl = document.getElementById('scrollProgress');
  const navLinks = Array.from(document.querySelectorAll('.nav-links a'));
  const trackedSections = ['why', 'journey', 'film']
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  function updateScrollChrome() {
    const doc = document.documentElement;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    if (progressEl) progressEl.style.width = `${pct}%`;

    const probeY = window.scrollY + window.innerHeight * 0.35;
    let activeId = '';
    trackedSections.forEach((sec) => {
      if (probeY >= sec.offsetTop) activeId = sec.id;
    });
    navLinks.forEach((a) => {
      a.classList.toggle('is-active', a.getAttribute('href') === `#${activeId}`);
    });
  }

  /* =========================================================================
     2. HERO Device Stage Switcher
     ========================================================================= */
  const heroWinTitle = document.getElementById('heroWinTitle');
  const heroWinStatus = document.getElementById('heroWinStatus');
  const heroScreenBody = document.getElementById('heroScreenBody');
  const heroFloatLabel = document.getElementById('heroFloatLabel');
  const heroFloatVal = document.getElementById('heroFloatVal');
  const heroTabs = Array.from(document.querySelectorAll('[data-hero-tab]'));

  function renderHeroPreview(previewId) {
    const item =
      DATA.heroPreviews.find((p) => p.id === previewId) || DATA.heroPreviews[0];
    if (!item || !heroScreenBody) return;

    heroWinTitle.textContent = item.windowTitle;
    heroWinStatus.textContent = item.statusText;
    heroFloatLabel.textContent = item.badgeTitle;
    heroFloatVal.textContent = item.badgeValue;

    heroScreenBody.innerHTML = `
      <div>
        <div class="hero-screen-eyebrow">${item.eyebrow}</div>
        <div class="hero-screen-headline">${item.headline}</div>
      </div>
      <div class="hero-console-lines">
        ${item.lines
          .map(
            (line) => `
          <div class="hero-console-row ${line.accent ? 'is-accent' : ''} ${line.ok ? 'is-ok' : ''}">
            <span class="k">${line.k}</span>
            <span class="v">${line.v}</span>
          </div>
        `
          )
          .join('')}
      </div>
    `;

    heroTabs.forEach((btn) => {
      const isMatch = btn.dataset.heroTab === item.id;
      btn.classList.toggle('is-active', isMatch);
      btn.setAttribute('aria-selected', String(isMatch));
    });
  }

  heroTabs.forEach((btn) => {
    btn.addEventListener('click', () => renderHeroPreview(btn.dataset.heroTab));
  });
  renderHeroPreview('hardware');

  /* =========================================================================
     3. Section 01 / WHY — Render 2x2 Pillar Cards
     ========================================================================= */
  const pillarsGrid = document.getElementById('pillarsGrid');
  if (pillarsGrid) {
    pillarsGrid.innerHTML = DATA.pillars
      .map(
        (p) => `
      <article class="pillar-card">
        <span class="pillar-watermark" aria-hidden="true">${p.num}</span>
        <div>
          <h3 class="pillar-title">${p.title}</h3>
          <p class="pillar-body">${p.body}</p>
        </div>
        <div class="pillar-foot">
          <span class="verify-pill ${p.tone}">驗證 · ${p.badge}</span>
          <span style="font-family:var(--font-mono); font-size:11px; color:var(--text-muted);">PILLAR ${p.num}</span>
        </div>
      </article>
    `
      )
      .join('');
  }

  /* =========================================================================
     4. Section 02 / JOURNEY — 5 Realistic Interactive Simulators
     ========================================================================= */
  const simTimers = {};
  const simStarted = {};

  function clearSimTimer(key) {
    if (simTimers[key]) {
      clearInterval(simTimers[key]);
      cancelAnimationFrame(simTimers[key]);
      delete simTimers[key];
    }
  }

  /* --- Simulator 1: HardwareSimulator (ALU.tst) --- */
  const simAluBody = document.getElementById('simAluBody');

  function renderAluStep(stepIdx, finished) {
    if (!simAluBody) return;
    const steps = DATA.simulators.aluSteps;
    const s = steps[Math.min(stepIdx, steps.length - 1)];

    simAluBody.innerHTML = `
      <div class="alu-head">
        <span class="alu-op-badge">${s.label}</span>
        <span style="color:var(--sim-muted); font-size:11px;">STEP ${stepIdx + 1} / ${steps.length}</span>
      </div>
      <div class="pin-table">
        <div class="pin-row"><span class="pin-name">x[16]</span><span class="pin-val">${s.x}</span></div>
        <div class="pin-row"><span class="pin-name">y[16]</span><span class="pin-val">${s.y}</span></div>
        <div class="pin-row"><span class="pin-name">ctrl[6]</span><span class="pin-val">${s.ctrl}  (zx nx zy ny f no)</span></div>
        <div class="pin-row is-out"><span class="pin-name">out[16]</span><span class="pin-val">${s.out}</span></div>
      </div>
      <div class="alu-flags">
        <div class="flag-box ${s.zr ? 'is-high' : ''}"><span>zr (zero)</span><strong>${s.zr}</strong></div>
        <div class="flag-box ${s.ng ? 'is-high' : ''}"><span>ng (neg)</span><strong>${s.ng}</strong></div>
      </div>
      <div class="sim-banner ${finished ? 'is-pass' : ''}">
        <span>${finished ? '✓ Comparison ended successfully (27 / 27 PASS)' : 'Running ALU.tst against ALU.cmp ...'}</span>
        <span>${finished ? '0 DIFF' : 'EXEC'}</span>
      </div>
    `;
  }

  function runAluSim() {
    clearSimTimer('alu');
    let idx = 0;
    renderAluStep(0, false);
    simTimers.alu = setInterval(() => {
      idx += 1;
      const done = idx >= DATA.simulators.aluSteps.length - 1;
      renderAluStep(idx, done);
      if (done) clearSimTimer('alu');
    }, 620);
  }

  /* --- Simulator 2: CPUEmulator + Mini SCREEN MMIO --- */
  const simCpuBody = document.getElementById('simCpuBody');

  function renderCpuFrame(frameIdx, finished) {
    if (!simCpuBody) return;
    const frames = DATA.simulators.cpuFrames;
    const f = frames[Math.min(frameIdx, frames.length - 1)];

    const cells = Array.from({ length: 40 }, (_, i) => {
      const filled = i < f.fillCount;
      return `<span class="mmio-cell ${filled ? 'is-ink' : ''}"></span>`;
    }).join('');

    simCpuBody.innerHTML = `
      <div class="cpu-layout">
        <div>
          <div class="reg-grid">
            <div class="reg-card"><div class="r-k">PC</div><div class="r-v">${f.pc}</div></div>
            <div class="reg-card"><div class="r-k">A REGISTER</div><div class="r-v">${f.a}</div></div>
            <div class="reg-card"><div class="r-k">D REGISTER</div><div class="r-v">${f.d}</div></div>
            <div class="reg-card"><div class="r-k">outM / writeM</div><div class="r-v">${f.outM} · ${f.writeM}</div></div>
          </div>
          <div class="cpu-inst-line">${f.inst}</div>
          <div class="sim-banner ${finished ? 'is-pass' : ''}">
            <span>${finished ? '✓ CPU.out 97 行 0 差異 · Fill PASS' : `Comparing CPU.out line ${f.line} / 97 ...`}</span>
            <span>${f.line}/97</span>
          </div>
        </div>
        <div class="mmio-panel">
          <div class="mmio-label">SCREEN MMIO 0x4000</div>
          <div class="mmio-grid" aria-label="Memory-Mapped 螢幕像素填色模擬">${cells}</div>
          <div class="mmio-foot">${finished ? '8,192 words filled' : 'KBD != 0 · Fill'}</div>
        </div>
      </div>
    `;
  }

  function runCpuSim() {
    clearSimTimer('cpu');
    let idx = 0;
    renderCpuFrame(0, false);
    simTimers.cpu = setInterval(() => {
      idx += 1;
      const done = idx >= DATA.simulators.cpuFrames.length - 1;
      renderCpuFrame(idx, done);
      if (done) clearSimTimer('cpu');
    }, 680);
  }

  /* --- Simulator 3: IC EDA verify_equiv.mjs + PPA Switcher --- */
  const simEdaBody = document.getElementById('simEdaBody');
  let activeEdaDesign = 'CPU';

  function renderEdaSim(designKey, currentVec, barFactor) {
    if (!simEdaBody) return;
    const d = DATA.simulators.edaDesigns[designKey] || DATA.simulators.edaDesigns.CPU;
    const done = currentVec >= d.vectors;

    const fpgaSelfW = (d.fpga.self / d.fpga.max) * 100 * barFactor;
    const fpgaRefW = (d.fpga.ref / d.fpga.max) * 100 * barFactor;
    const asicSelfW = (d.asic.self / d.asic.max) * 100 * barFactor;
    const asicRefW = (d.asic.ref / d.asic.max) * 100 * barFactor;

    simEdaBody.innerHTML = `
      <div class="eda-top">
        <div class="eda-tabs" role="tablist" aria-label="切換 IC EDA 受測晶片">
          ${['CPU', 'ALU', 'Inc16']
            .map(
              (k) =>
                `<button type="button" class="eda-tab ${k === designKey ? 'is-active' : ''}" data-eda-key="${k}">${k}</button>`
            )
            .join('')}
        </div>
        <span style="font-size:11px; color:var(--sim-muted);">NAND: ${d.rawNand} · DFF: ${d.dffs}</span>
      </div>

      <div class="vec-counter">
        <div>
          <div style="font-size:10px; color:var(--sim-muted);">seed=20261029 · NAND / LUT4 / ASIC EQUIV</div>
          <div class="vec-num">${currentVec.toLocaleString()} / ${d.vectors.toLocaleString()} vectors</div>
        </div>
        <span style="color:var(--sim-green); font-weight:700;">0 ERRORS</span>
      </div>

      <div class="ppa-bars">
        <div>
          <div class="ppa-item-head">
            <span style="color:#fff;">FPGA Fmax（5 次退火中位數）</span>
            <span style="color:var(--sim-orange);">自製 ${d.fpga.self} vs 官方 ${d.fpga.ref} ${d.fpga.unit} (${d.fpga.delta})</span>
          </div>
          <div class="ppa-track"><div class="ppa-fill-self" style="width:${fpgaSelfW}%"></div></div>
          <div class="ppa-track" style="height:5px;"><div class="ppa-fill-ref" style="width:${fpgaRefW}%"></div></div>
          <div class="ppa-meta">關鍵路徑：${d.fpga.critSelf}（官方 ${d.fpga.critRef}）</div>
        </div>

        <div>
          <div class="ppa-item-head">
            <span style="color:#fff;">ASIC Fmax（標準元件 PnR）</span>
            <span style="color:var(--sim-green);">自製 ${d.asic.self} vs 官方 ${d.asic.ref} ${d.asic.unit} (${d.asic.delta})</span>
          </div>
          <div class="ppa-track"><div class="ppa-fill-self" style="width:${asicSelfW}%"></div></div>
          <div class="ppa-track" style="height:5px;"><div class="ppa-fill-ref" style="width:${asicRefW}%"></div></div>
          <div class="ppa-meta">ASIC 面積：${d.area.self} vs 官方 ${d.area.ref}（${d.area.delta}）· ${d.insight}</div>
        </div>
      </div>

      <div class="sim-banner ${done ? 'is-pass' : ''}">
        <span>${done ? `✓ ${d.name} lutMismatch=0 · asicMismatch=0` : `Evaluating ${d.name} across 3 netlists ...`}</span>
        <span>${done ? 'VERIFIED' : 'RUNNING'}</span>
      </div>
    `;

    simEdaBody.querySelectorAll('[data-eda-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeEdaDesign = btn.dataset.edaKey;
        runEdaSim();
      });
    });
  }

  function runEdaSim() {
    clearSimTimer('eda');
    const d = DATA.simulators.edaDesigns[activeEdaDesign];
    const startTs = performance.now();
    const duration = 1250;

    function step(now) {
      const ratio = Math.min(1, (now - startTs) / duration);
      const eased = 1 - Math.pow(1 - ratio, 3);
      const vec = Math.round(d.vectors * eased);
      renderEdaSim(activeEdaDesign, vec, eased);
      if (ratio < 1) {
        simTimers.eda = requestAnimationFrame(step);
      } else {
        delete simTimers.eda;
      }
    }
    simTimers.eda = requestAnimationFrame(step);
  }

  /* --- Simulator 4: Toolchain Pipeline Runner --- */
  const simPipeBody = document.getElementById('simPipeBody');

  function renderPipeStage(stageIdx, finished) {
    if (!simPipeBody) return;
    const stages = DATA.simulators.pipelineStages;
    const st = stages[Math.min(stageIdx, stages.length - 1)];

    simPipeBody.innerHTML = `
      <div class="pipe-steps">
        ${stages
          .map(
            (item, i) => `
          <button
            type="button"
            class="pipe-pill ${i === stageIdx ? 'is-active' : i < stageIdx ? 'is-done' : ''}"
            data-pipe-idx="${i}"
          >${item.stage}</button>
        `
          )
          .join('')}
      </div>
      <div class="pipe-code-box">
        <div class="pipe-tool">${st.tool}</div>
        <pre class="pipe-code"><code>${st.code.join('\n')}</code></pre>
        <div class="pipe-note">▸ ${st.note}</div>
      </div>
      <div class="sim-banner ${finished ? 'is-pass' : ''}">
        <span>${finished ? '✓ unittest 36/36 PASS · XML 7/7 · Golden VM 35/35' : `Translating stage ${stageIdx + 1} / ${stages.length} ...`}</span>
        <span>${finished ? '0 DIFF' : 'PIPE'}</span>
      </div>
    `;

    simPipeBody.querySelectorAll('[data-pipe-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearSimTimer('pipeline');
        const idx = Number(btn.dataset.pipeIdx);
        renderPipeStage(idx, idx === stages.length - 1);
      });
    });
  }

  function runPipeSim() {
    clearSimTimer('pipeline');
    let idx = 0;
    renderPipeStage(0, false);
    simTimers.pipeline = setInterval(() => {
      idx += 1;
      const done = idx >= DATA.simulators.pipelineStages.length - 1;
      renderPipeStage(idx, done);
      if (done) clearSimTimer('pipeline');
    }, 850);
  }

  /* --- Simulator 5: Hack OS Sys.init Console --- */
  const simOsBody = document.getElementById('simOsBody');
  let selectedOsIdx = 0;
  let bootedOsCount = 0;

  function renderOsConsole() {
    if (!simOsBody) return;
    const classes = DATA.simulators.osClasses;
    const active = classes[selectedOsIdx] || classes[0];
    const done = bootedOsCount >= classes.length;

    simOsBody.innerHTML = `
      <div class="os-boot-grid">
        ${classes
          .map(
            (cls, i) => `
          <button
            type="button"
            class="os-mod-btn ${i < bootedOsCount ? 'is-booted' : ''} ${i === selectedOsIdx ? 'is-selected' : ''}"
            data-os-idx="${i}"
          >
            <span class="os-mod-dot" aria-hidden="true"></span>
            <span>${cls.name}</span>
          </button>
        `
          )
          .join('')}
      </div>
      <div class="os-detail-card">
        <div class="os-detail-head">
          <span>${active.order} · ${active.name}.jack (${active.chapter})</span>
          <span style="color:var(--sim-green);">${active.status}</span>
        </div>
        <h4 class="os-detail-title">${active.title}</h4>
        <p class="os-detail-body">${active.detail}</p>
        <div class="os-detail-formula">${active.formula}</div>
      </div>
      <div class="sim-banner ${done ? 'is-pass' : ''}">
        <span>${done ? '✓ Sys.init() complete · 8 OS classes ready (點擊上方模組切換檢視)' : `Booting ${classes[Math.min(bootedOsCount, classes.length - 1)].name}.init() ...`}</span>
        <span>${Math.min(bootedOsCount, classes.length)}/8</span>
      </div>
    `;

    simOsBody.querySelectorAll('[data-os-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedOsIdx = Number(btn.dataset.osIdx);
        renderOsConsole();
      });
    });
  }

  function runOsSim() {
    clearSimTimer('os');
    bootedOsCount = 1;
    selectedOsIdx = 0;
    renderOsConsole();
    simTimers.os = setInterval(() => {
      bootedOsCount += 1;
      selectedOsIdx = Math.min(bootedOsCount - 1, DATA.simulators.osClasses.length - 1);
      renderOsConsole();
      if (bootedOsCount >= DATA.simulators.osClasses.length) {
        clearSimTimer('os');
      }
    }, 420);
  }

  const simRunners = {
    alu: runAluSim,
    cpu: runCpuSim,
    eda: runEdaSim,
    pipeline: runPipeSim,
    os: runOsSim,
  };

  // Render clean initial state for all 5 simulators immediately
  renderAluStep(0, false);
  renderCpuFrame(0, false);
  renderEdaSim('CPU', 20000, 1);
  renderPipeStage(0, false);
  bootedOsCount = 8;
  renderOsConsole();

  // Wire replay buttons
  document.querySelectorAll('[data-replay]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.replay;
      if (simRunners[key]) {
        simStarted[key] = true;
        simRunners[key]();
      }
    });
  });

  /* =========================================================================
     5. Scroll Depth-of-Field Blur + Center Node Energize + SVG Signal Spine
     ========================================================================= */
  const journeyTimeline = document.getElementById('journeyTimeline');
  const journeyRows = Array.from(document.querySelectorAll('.journey-row'));
  const axisSvg = document.getElementById('journeyAxisSvg');
  const axisBase = document.getElementById('journeyAxisBase');
  const axisSignal = document.getElementById('journeyAxisSignal');
  const axisDot = document.getElementById('journeyAxisDot');
  const axisHalo = document.getElementById('journeyAxisHalo');

  let hoveredRow = null;
  let dofRafPending = false;
  let axisMetrics = { startY: 0, endY: 100, length: 100 };
  let axisProgress = 0;
  let gsapControlsAxis = false;

  function measureJourneyAxis() {
    if (!journeyTimeline || !axisSvg || journeyRows.length < 2) return;
    const tlRect = journeyTimeline.getBoundingClientRect();
    const totalH = Math.max(1, journeyTimeline.offsetHeight);
    axisSvg.setAttribute('viewBox', `0 0 32 ${totalH}`);

    const firstNode = journeyRows[0].querySelector('.journey-node');
    const lastNode = journeyRows[journeyRows.length - 1].querySelector('.journey-node');
    if (!firstNode || !lastNode) return;

    const firstRect = firstNode.getBoundingClientRect();
    const lastRect = lastNode.getBoundingClientRect();
    const startY = Math.max(0, firstRect.top - tlRect.top + firstRect.height * 0.5);
    const endY = Math.max(startY + 1, lastRect.top - tlRect.top + lastRect.height * 0.5);
    const length = endY - startY;

    axisMetrics = { startY, endY, length };

    axisBase.setAttribute('y1', startY.toFixed(1));
    axisBase.setAttribute('y2', endY.toFixed(1));
    axisSignal.setAttribute('y1', startY.toFixed(1));
    axisSignal.setAttribute('y2', endY.toFixed(1));
    axisSignal.style.strokeDasharray = `${length}`;
    renderAxisProgress(axisProgress);
  }

  function renderAxisProgress(p) {
    axisProgress = Math.min(1, Math.max(0, p));
    if (!axisSignal || !axisDot || !axisHalo) return;

    const { startY, length } = axisMetrics;
    axisSignal.style.strokeDashoffset = `${(length * (1 - axisProgress)).toFixed(2)}`;
    const tipY = (startY + length * axisProgress).toFixed(1);
    axisDot.setAttribute('cy', tipY);
    axisHalo.setAttribute('cy', tipY);
  }

  journeyRows.forEach((row) => {
    row.addEventListener('mouseenter', () => {
      hoveredRow = row;
      requestDofUpdate();
    });
    row.addEventListener('mouseleave', () => {
      if (hoveredRow === row) hoveredRow = null;
      requestDofUpdate();
    });
  });

  function updateDepthOfField() {
    dofRafPending = false;
    updateScrollChrome();

    const vh = window.innerHeight || 800;
    const viewportCenter = vh * 0.5;
    const isMobile = window.innerWidth < 960;

    // Restrained, editorial depth-of-field parameters
    const maxBlur = isMobile ? 1.6 : 4.5;
    const opacityDrop = isMobile ? 0.26 : 0.52; // desktop min opacity = 0.48
    const scaleDrop = isMobile ? 0.01 : 0.03;   // desktop min scale = 0.97
    const clearBand = vh * (isMobile ? 0.30 : 0.21);
    const falloffSpan = vh * 0.52;

    let focusedRow = null;
    let bestDist = Infinity;

    journeyRows.forEach((row) => {
      const rect = row.getBoundingClientRect();
      const rowCenter = rect.top + rect.height * 0.5;
      const dist = Math.abs(rowCenter - viewportCenter);

      if (dist < bestDist && dist < vh * 0.42) {
        bestDist = dist;
        focusedRow = row;
      }

      // Keep hovered row crisp so interactive controls stay sharp
      const isHoveredVisible =
        row === hoveredRow && rect.bottom > 80 && rect.top < vh - 80;
      const effectiveDist = isHoveredVisible ? 0 : dist;

      let norm = 0;
      if (effectiveDist > clearBand) {
        norm = Math.min(1, (effectiveDist - clearBand) / falloffSpan);
      }

      const blurPx = (norm * maxBlur).toFixed(2);
      const opacity = (1 - norm * opacityDrop).toFixed(3);
      const scale = (1 - norm * scaleDrop).toFixed(4);

      row.style.filter = norm < 0.01 ? 'none' : `blur(${blurPx}px)`;
      row.style.opacity = opacity;
      row.style.transform = `scale(${scale})`;
    });

    // Apply energized node & connector state to the focal row and auto-trigger its simulator
    journeyRows.forEach((row) => {
      const isFocus = row === focusedRow;
      row.classList.toggle('is-focused', isFocus);

      if (isFocus) {
        const simKey = row.dataset.sim;
        if (simKey && !simStarted[simKey]) {
          simStarted[simKey] = true;
          if (simRunners[simKey]) simRunners[simKey]();
        }
      }
    });

    // Offline fallback for SVG signal spine if GSAP CDN isn't available
    if (!gsapControlsAxis && journeyTimeline) {
      const tlRect = journeyTimeline.getBoundingClientRect();
      const raw = (vh * 0.52 - tlRect.top) / Math.max(1, tlRect.height);
      renderAxisProgress(raw);
    }
  }

  function requestDofUpdate() {
    if (dofRafPending) return;
    dofRafPending = true;
    requestAnimationFrame(updateDepthOfField);
  }

  window.addEventListener('scroll', requestDofUpdate, { passive: true });
  window.addEventListener('resize', () => {
    measureJourneyAxis();
    requestDofUpdate();
  }, { passive: true });
  window.addEventListener('load', () => {
    measureJourneyAxis();
    requestDofUpdate();
  });

  measureJourneyAxis();
  requestDofUpdate();

  /* =========================================================================
     6. Hand-Drawn Circuit Sketches Lightbox
     ========================================================================= */
  const lightbox = document.getElementById('sketchLightbox');
  const openSketchesBtn = document.getElementById('openSketchesBtn');
  const closeLightboxBtn = document.getElementById('closeLightboxBtn');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxTag = document.getElementById('lightboxTag');
  const lightboxCaption = document.getElementById('lightboxCaption');
  const lightboxThumbs = document.getElementById('lightboxThumbs');

  let activeSketchIdx = 0;

  function showSketch(index) {
    const list = DATA.simulators.sketches;
    activeSketchIdx = (index + list.length) % list.length;
    const item = list[activeSketchIdx];
    lightboxImg.src = item.src;
    lightboxImg.alt = item.title;
    lightboxTitle.textContent = item.title;
    lightboxTag.textContent = item.tag;
    lightboxCaption.textContent = item.desc;

    lightboxThumbs.querySelectorAll('.lightbox-thumb').forEach((btn, i) => {
      btn.classList.toggle('is-active', i === activeSketchIdx);
    });
  }

  if (lightboxThumbs) {
    lightboxThumbs.innerHTML = DATA.simulators.sketches
      .map(
        (sk, i) => `
      <button type="button" class="lightbox-thumb" data-sketch-idx="${i}">
        <img src="${sk.src}" alt="${sk.title}" loading="lazy" />
        <span>${sk.tag}</span>
      </button>
    `
      )
      .join('');

    lightboxThumbs.querySelectorAll('[data-sketch-idx]').forEach((btn) => {
      btn.addEventListener('click', () => showSketch(Number(btn.dataset.sketchIdx)));
    });
  }

  function openLightbox() {
    if (!lightbox) return;
    showSketch(0);
    lightbox.classList.add('is-open');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    if (!lightbox) return;
    lightbox.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  if (openSketchesBtn) openSketchesBtn.addEventListener('click', openLightbox);
  if (closeLightboxBtn) closeLightboxBtn.addEventListener('click', closeLightbox);
  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) closeLightbox();
    });
  }

  document.addEventListener('keydown', (e) => {
    if (!lightbox || !lightbox.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLightbox();
    if (e.key === 'ArrowRight') showSketch(activeSketchIdx + 1);
    if (e.key === 'ArrowLeft') showSketch(activeSketchIdx - 1);
  });

  /* =========================================================================
     7. Section 03 / FILM — Auto-Detect reflection.mp4 + 5-Act Web Theater
     ========================================================================= */
  const nativeVideo = document.getElementById('nativeReflectionVideo');
  const filmStage = document.getElementById('filmInteractiveStage');
  const filmControls = document.getElementById('filmControls');
  const filmTopLabel = document.getElementById('filmTopLabel');
  const filmModeHint = document.getElementById('filmModeHint');
  const filmPlayBtn = document.getElementById('filmPlayBtn');
  const filmScrubber = document.getElementById('filmScrubber');
  const filmScrubFill = document.getElementById('filmScrubFill');
  const filmScrubThumb = document.getElementById('filmScrubThumb');
  const filmTime = document.getElementById('filmTime');
  const filmChapters = document.getElementById('filmChapters');

  // Build cumulative 5-act timeline
  const filmSegments = [];
  let filmTotalMs = 0;
  DATA.filmScenes.forEach((scene) => {
    const start = filmTotalMs;
    const end = start + scene.durationMs;
    filmSegments.push({ scene, start, end });
    filmTotalMs = end;
  });

  let filmElapsedMs = 2400; // Start slightly into Act 01 so initial frame looks rich
  let filmPlaying = false;
  let filmRaf = null;
  let filmLastTs = 0;
  let filmUsingMp4 = false;

  function formatMs(ms) {
    const sec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function renderFilmActBody(scene, localProgress) {
    if (scene.kind === 'ladder') {
      return `
        <div class="film-ladder">
          ${scene.tiers
            .map((t, i) => {
              const lit = localProgress >= i * 0.22;
              return `
                <div class="film-tier ${lit ? 'is-lit' : ''}" style="opacity:${lit ? 1 : 0.48}">
                  <div style="display:flex; justify-content:space-between; font-family:var(--font-mono); font-size:10px; color:var(--sim-muted);">
                    <span>TIER 0${i + 1}</span><span>${t.scale}</span>
                  </div>
                  <div class="film-tier-name">${t.name}</div>
                  <div style="font-size:12.5px; color:var(--sim-muted); margin-top:4px;">${t.sub}</div>
                  <div class="film-tier-contract">${t.contract}</div>
                </div>
              `;
            })
            .join('')}
        </div>
      `;
    }

    if (scene.kind === 'eda') {
      const grow = Math.min(1, Math.max(0.2, localProgress / 0.55));
      return `
        <div style="display:flex; flex-direction:column; gap:16px;">
          ${scene.bars
            .map((b) => {
              const wSelf = (b.self / b.max) * 100 * grow;
              const wRef = (b.ref / b.max) * 100 * grow;
              return `
                <div>
                  <div class="ppa-item-head" style="font-family:var(--font-mono);">
                    <span style="color:#fff;">${b.label}</span>
                    <span style="color:var(--sim-orange);">自製 ${b.self} vs 官方 ${b.ref} MHz (${b.delta})</span>
                  </div>
                  <div class="ppa-track"><div class="ppa-fill-self" style="width:${wSelf}%"></div></div>
                  <div class="ppa-track" style="height:5px;"><div class="ppa-fill-ref" style="width:${wRef}%"></div></div>
                  <div class="ppa-meta">${b.note}</div>
                </div>
              `;
            })
            .join('')}
          <div style="font-family:var(--font-mono); font-size:11.5px; color:var(--sim-green); padding-top:6px; border-top:1px solid var(--sim-border);">
            ${scene.footnote}
          </div>
        </div>
      `;
    }

    if (scene.kind === 'translate') {
      const litIdx = Math.min(
        scene.word.bits.length - 1,
        Math.floor(localProgress * scene.word.bits.length)
      );
      return `
        <div class="film-translate-chain">
          ${scene.chain
            .map(
              (c) => `
            <div class="film-chain-box">
              <div style="color:var(--sim-blue); font-size:10px; margin-bottom:6px;">${c.tag}</div>
              <div style="color:#fff;">${c.code}</div>
            </div>
          `
            )
            .join('')}
        </div>
        <div style="padding:14px 16px; border-radius:12px; background:var(--sim-surface); border:1px solid var(--sim-border);">
          <div style="font-family:var(--font-mono); font-size:11px; color:var(--sim-orange);">${scene.word.label}</div>
          <div class="film-word-bits">
            ${scene.word.bits
              .map(
                (f, i) => `
              <div class="film-bit-cell ${i === litIdx ? 'is-lit' : ''}">
                <div style="font-size:15px; font-weight:700; color:#fff;">${f.b}</div>
                <div style="font-size:10px; color:var(--sim-muted); margin-top:2px;">${f.k} · ${f.d}</div>
              </div>
            `
              )
              .join('')}
          </div>
        </div>
      `;
    }

    if (scene.kind === 'tradeoff') {
      return `
        <div class="film-tradeoff">
          <div class="film-side">
            <div style="font-family:var(--font-mono); font-size:10.5px; color:var(--sim-muted);">HARDWARE · HACK ALU</div>
            <div style="font-weight:700; font-size:16px; color:#fff; margin-top:4px;">極簡硬體邊界</div>
            <ul>${scene.hw.map((t) => `<li>${t}</li>`).join('')}</ul>
          </div>
          <div class="film-side" style="border-color:rgba(96,165,250,0.45);">
            <div style="font-family:var(--font-mono); font-size:10.5px; color:var(--sim-blue);">SOFTWARE · HACK OS</div>
            <div style="font-weight:700; font-size:16px; color:#fff; margin-top:4px;">演算法補齊系統能力</div>
            <ul>${scene.sw.map((t) => `<li>${t}</li>`).join('')}</ul>
          </div>
        </div>
      `;
    }

    return `
      <div class="film-epiphany">
        <p class="film-quote">${scene.quote}</p>
        <p class="film-subquote">${scene.subquote}</p>
        <div class="film-tags">${scene.tags.map((t) => `<span>${t}</span>`).join('')}</div>
      </div>
    `;
  }

  function renderFilmFrame() {
    if (filmUsingMp4 || !filmStage) return;

    const seg =
      filmSegments.find((s) => filmElapsedMs >= s.start && filmElapsedMs < s.end) ||
      filmSegments[filmSegments.length - 1];
    const localProgress = Math.min(
      1,
      Math.max(0, (filmElapsedMs - seg.start) / seg.scene.durationMs)
    );
    const pct = (filmElapsedMs / filmTotalMs) * 100;

    filmTopLabel.textContent = `INTERACTIVE NARRATIVE · ACT ${seg.scene.num} / 05 · ${seg.scene.short}`;
    filmScrubFill.style.width = `${pct}%`;
    filmScrubThumb.style.left = `${pct}%`;
    filmScrubber.setAttribute('aria-valuenow', String(Math.round(pct)));
    filmTime.textContent = `${formatMs(filmElapsedMs)} / ${formatMs(filmTotalMs)}`;
    filmPlayBtn.textContent = filmPlaying ? '❚❚' : '▶';

    filmStage.innerHTML = `
      <div class="film-act-kicker">ACT ${seg.scene.num} / 05 · ${seg.scene.short}</div>
      <h3 class="film-act-title">${seg.scene.title}</h3>
      <p class="film-act-caption">${seg.scene.caption}</p>
      ${renderFilmActBody(seg.scene, localProgress)}
    `;

    filmChapters.querySelectorAll('.film-chap-btn').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.actId === seg.scene.id);
    });
  }

  function tickFilm(now) {
    if (!filmPlaying) return;
    const delta = now - filmLastTs;
    filmLastTs = now;
    filmElapsedMs += delta;
    if (filmElapsedMs >= filmTotalMs) {
      filmElapsedMs = filmTotalMs;
      filmPlaying = false;
      renderFilmFrame();
      return;
    }
    renderFilmFrame();
    filmRaf = requestAnimationFrame(tickFilm);
  }

  function toggleFilmPlay() {
    if (!filmPlaying && filmElapsedMs >= filmTotalMs - 50) {
      filmElapsedMs = 0;
    }
    filmPlaying = !filmPlaying;
    if (filmPlaying) {
      filmLastTs = performance.now();
      filmRaf = requestAnimationFrame(tickFilm);
    } else if (filmRaf) {
      cancelAnimationFrame(filmRaf);
    }
    renderFilmFrame();
  }

  if (filmChapters) {
    filmChapters.innerHTML = filmSegments
      .map(
        (seg) => `
      <button type="button" class="film-chap-btn" data-act-id="${seg.scene.id}" data-act-start="${seg.start}">
        <span class="film-chap-num">${seg.scene.num}</span>
        <span class="film-chap-name">${seg.scene.short}</span>
      </button>
    `
      )
      .join('');

    filmChapters.querySelectorAll('.film-chap-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const start = Number(btn.dataset.actStart);
        filmElapsedMs = filmPlaying ? start : start + 2400;
        renderFilmFrame();
      });
    });
  }

  if (filmPlayBtn) filmPlayBtn.addEventListener('click', toggleFilmPlay);

  if (filmScrubber) {
    let dragging = false;
    const seekByClientX = (x) => {
      const rect = filmScrubber.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (x - rect.left) / rect.width));
      filmElapsedMs = ratio * filmTotalMs;
      renderFilmFrame();
    };
    filmScrubber.addEventListener('pointerdown', (e) => {
      dragging = true;
      filmScrubber.setPointerCapture(e.pointerId);
      seekByClientX(e.clientX);
    });
    filmScrubber.addEventListener('pointermove', (e) => {
      if (dragging) seekByClientX(e.clientX);
    });
    filmScrubber.addEventListener('pointerup', () => {
      dragging = false;
    });
    filmScrubber.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        filmElapsedMs = Math.min(filmTotalMs, filmElapsedMs + 1500);
        renderFilmFrame();
      } else if (e.key === 'ArrowLeft') {
        filmElapsedMs = Math.max(0, filmElapsedMs - 1500);
        renderFilmFrame();
      } else if (e.key === ' ') {
        e.preventDefault();
        toggleFilmPlay();
      }
    });
  }

  renderFilmFrame();

  // Auto-detect assets/video/reflection.mp4 cleanly without breaking offline/file:// mode
  function detectReflectionVideo() {
    if (!nativeVideo) return;
    const videoPath = 'assets/video/reflection.mp4';

    const enableMp4 = () => {
      filmUsingMp4 = true;
      filmPlaying = false;
      if (filmRaf) cancelAnimationFrame(filmRaf);
      nativeVideo.src = videoPath;
      nativeVideo.hidden = false;
      if (filmStage) filmStage.hidden = true;
      if (filmControls) filmControls.hidden = true;
      if (filmTopLabel) filmTopLabel.textContent = 'NATIVE MP4 FILM · assets/video/reflection.mp4';
      if (filmModeHint) filmModeHint.textContent = '已自動偵測並載入課程理解影片';
    };

    if (window.location.protocol === 'file:') {
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.addEventListener('loadedmetadata', enableMp4, { once: true });
      probe.src = videoPath;
      return;
    }

    fetch(videoPath, { method: 'HEAD' })
      .then((res) => {
        if (res.ok) enableMp4();
      })
      .catch(() => {
        /* Fallback silently stays on the 5-Act interactive narrative theater */
      });
  }
  detectReflectionVideo();

  /* =========================================================================
     8. GSAP 3.12.5 + ScrollTrigger: SVG Signal Spine & Bidirectional Alignment
     ========================================================================= */
  if (window.gsap && window.ScrollTrigger) {
    const gsap = window.gsap;
    const ScrollTrigger = window.ScrollTrigger;
    gsap.registerPlugin(ScrollTrigger);

    // Subtle entrance for 01 / WHY cards
    gsap.from('.pillar-card', {
      y: 22,
      opacity: 0,
      duration: 0.65,
      stagger: 0.09,
      ease: 'power2.out',
      clearProps: 'transform,opacity',
      scrollTrigger: {
        trigger: '#why',
        start: 'top 78%',
        once: true,
      },
    });

    // Scroll-scrubbed SVG Signal Axis along the center 76px spine
    if (journeyTimeline) {
      gsapControlsAxis = true;
      measureJourneyAxis();
      ScrollTrigger.create({
        trigger: journeyTimeline,
        start: 'top 52%',
        end: 'bottom 52%',
        scrub: true,
        onRefresh: measureJourneyAxis,
        onUpdate: (self) => {
          renderAxisProgress(self.progress);
        },
      });
    }

    // Bidirectional gentle slide-in alignment (desktop >= 960px: x ±32px, sim delayed +0.1s)
    const mm = gsap.matchMedia();
    mm.add('(min-width: 960px)', () => {
      journeyRows.forEach((row) => {
        const copyEl = row.querySelector('.journey-copy');
        const simEl = row.querySelector('.journey-sim');
        if (!copyEl || !simEl) return;

        const isReversed = row.classList.contains('is-reversed');
        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: row,
            start: 'top 82%',
            once: true,
          },
        });

        tl.from(
          copyEl,
          {
            x: isReversed ? 32 : -32,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform',
          },
          0
        ).from(
          simEl,
          {
            x: isReversed ? -32 : 32,
            duration: 0.72,
            ease: 'power3.out',
            clearProps: 'transform',
          },
          0.1
        );
      });
    });

    // Gentle vertical rise on mobile (< 960px)
    mm.add('(max-width: 959px)', () => {
      journeyRows.forEach((row) => {
        const copyEl = row.querySelector('.journey-copy');
        const simEl = row.querySelector('.journey-sim');
        if (!copyEl || !simEl) return;

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: row,
            start: 'top 86%',
            once: true,
          },
        });

        tl.from(copyEl, { y: 18, duration: 0.58, ease: 'power2.out', clearProps: 'transform' }, 0)
          .from(simEl, { y: 18, duration: 0.58, ease: 'power2.out', clearProps: 'transform' }, 0.1);
      });
    });
  }
})();
