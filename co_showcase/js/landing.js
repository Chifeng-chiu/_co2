/**
 * co_showcase/js/landing.js
 * Swiss Editorial & Kinetic Typography Scrollytelling Choreography
 *  - Lenis Smooth Scroll synced with GSAP 3.12.5 + ScrollTrigger
 *  - Pure GPU animations: transform, opacity, clip-path only
 *  - 100% file:/// compatible with graceful offline & reduced-motion degradation
 *  - Desktop (>= 900px): 4-plate horizontal pinned spread (scrub: 1)
 *  - Mobile (< 900px): automatic vertical editorial booklet flow
 */

(function () {
  'use strict';

  /* =========================================================================
     1. Smooth Page Exit Transition to ./showcase.html (+ bfcache restore)
     ========================================================================= */
  const pageCurtain = document.getElementById('pageCurtain');
  let isNavigating = false;

  function resetPageCurtain() {
    isNavigating = false;
    if (pageCurtain) {
      pageCurtain.classList.remove('is-leaving', 'is-light-exit');
    }
  }

  window.addEventListener('pageshow', resetPageCurtain);

  document.querySelectorAll('[data-transition-link]').forEach((link) => {
    link.addEventListener('click', (event) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.button !== 0
      ) {
        return;
      }

      const href = link.getAttribute('href');
      if (!href || isNavigating) return;

      event.preventDefault();
      isNavigating = true;

      if (pageCurtain) {
        const inDarkRoom = document.body.classList.contains('is-dark-room');
        pageCurtain.classList.toggle('is-light-exit', !inDarkRoom);
        pageCurtain.classList.add('is-leaving');
        window.setTimeout(() => {
          window.location.href = href;
        }, 380);
      } else {
        window.location.href = href;
      }
    });
  });

  /* =========================================================================
     2. Core Elements & Runtime Capability Detection
     ========================================================================= */
  const prefersReduced =
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap =
    typeof window.gsap !== 'undefined' &&
    typeof window.ScrollTrigger !== 'undefined';
  const hasLenis = typeof window.Lenis !== 'undefined';

  const folioActNum = document.getElementById('folioActNum');
  const folioActName = document.getElementById('folioActName');
  const folioProgressBar = document.getElementById('folioProgressBar');
  const scrollToReadBtn = document.getElementById('scrollToReadBtn');
  const actCover = document.getElementById('actCover');
  const actManuscripts = document.getElementById('actManuscripts');
  const actSpread = document.getElementById('actSpread');
  const actClosing = document.getElementById('actClosing');
  const strokeMarqueeTrack = document.getElementById('strokeMarqueeTrack');
  const spreadTrack = document.getElementById('spreadTrack');
  const spreadRailStatus = document.getElementById('spreadRailStatus');
  const spreadPagerItems = Array.from(
    document.querySelectorAll('#spreadPager [data-pager]')
  );
  const darkroomBackdrop = document.getElementById('darkroomBackdrop');

  /* Helper: Update Act 3 Pager UI */
  let currentPlateIndex = -1;
  function updateSpreadPager(index) {
    if (index === currentPlateIndex) return;
    currentPlateIndex = index;

    spreadPagerItems.forEach((item, idx) => {
      item.classList.toggle('is-active', idx === index);
    });

    if (spreadRailStatus) {
      spreadRailStatus.textContent = `PLATE 0${index + 1} OF 04`;
    }
  }

  /* Helper: Update Header Folio Act Indicator */
  function setFolioAct(num, label) {
    if (folioActNum) folioActNum.textContent = `${num} / 04`;
    if (folioActName) folioActName.textContent = label;
  }

  /* =========================================================================
     2B. ACT 02 — Swiss Precision HDL Live Trace, Netlist Sync & 5-Ch Waveform
         (Runs independently of GSAP CDN so 100% file:/// offline-safe)
     ========================================================================= */
  (function initHdlSwissInstruments() {
    const traceBody = document.getElementById('hdlTraceBody');
    const cycleReadout = document.getElementById('hdlCycleReadout');
    const chipMatrixEl = document.getElementById('hdlChipMatrix');
    const netlistCodeEl = document.getElementById('hdlNetlistCode');
    const activeProbeEl = document.getElementById('hdlActiveProbe');
    const wfCanvas = document.getElementById('hdlWaveformCanvas');
    const wfWrap = document.getElementById('hdlWaveformWrap');
    const wfReadout = document.getElementById('hdlWaveformReadout');

    if (!traceBody || !wfCanvas) return;

    const STEP_MS = 650;
    const TOTAL_CYCLES = 97;
    const VISIBLE_ROWS = 7;

    /* Authentic 16-bit Hack CPU micro-trace (100% Hack ISA spec-accurate) */
    const TRACE_PROGRAM = [
      {
        bits: '0000001100001001', kind: 'A', asm: '@777',
        a: 777, d: 0, outM: '—', pc: 1,
        inst15: 0, zr: 0, writeM: 0, loadPC: 0,
        groups: ['decode', 'areg'], copper: false,
        probe: 'OP: A-INST · loadA=1',
      },
      {
        bits: '1110110000010000', kind: 'C', asm: 'D=A',
        a: 777, d: 777, outM: '—', pc: 2,
        inst15: 1, zr: 0, writeM: 0, loadPC: 0,
        groups: ['decode', 'dreg', 'alu'], copper: false,
        probe: 'OP: C-INST · loadD=1',
      },
      {
        bits: '0000001111101000', kind: 'A', asm: '@1000',
        a: 1000, d: 777, outM: '—', pc: 3,
        inst15: 0, zr: 0, writeM: 0, loadPC: 0,
        groups: ['decode', 'areg'], copper: false,
        probe: 'OP: A-INST · addressM=1000',
      },
      {
        bits: '1110001100001000', kind: 'C', asm: 'M=D',
        a: 1000, d: 777, outM: '777', pc: 4,
        inst15: 1, zr: 0, writeM: 1, loadPC: 0,
        groups: ['decode', 'alu', 'writem'], copper: true,
        probe: 'MEM: writeM=1 · outM=777',
      },
      {
        bits: '0000001111101001', kind: 'A', asm: '@1001',
        a: 1001, d: 777, outM: '—', pc: 5,
        inst15: 0, zr: 0, writeM: 0, loadPC: 0,
        groups: ['decode', 'areg'], copper: false,
        probe: 'OP: A-INST · addressM=1001',
      },
      {
        bits: '1110010011010000', kind: 'C', asm: 'D=D-A',
        a: 1001, d: -224, outM: '—', pc: 6,
        inst15: 1, zr: 0, writeM: 0, loadPC: 0,
        groups: ['decode', 'dreg', 'alu', 'flags'], copper: false,
        probe: 'ALU: D-A=-224 · ng=1',
      },
      {
        bits: '1110011111001000', kind: 'C', asm: 'M=D+1',
        a: 1001, d: -224, outM: '-223', pc: 7,
        inst15: 1, zr: 0, writeM: 1, loadPC: 0,
        groups: ['decode', 'alu', 'writem'], copper: true,
        probe: 'MEM: writeM=1 · outM=-223',
      },
      {
        bits: '0101111111111111', kind: 'A', asm: '@24575',
        a: 24575, d: -224, outM: '—', pc: 8,
        inst15: 0, zr: 0, writeM: 0, loadPC: 0,
        groups: ['decode', 'areg', 'jump'], copper: true,
        probe: 'GUARD: i[15]=0 → loadPC=0',
      },
      {
        bits: '1110101010010000', kind: 'C', asm: 'D=0',
        a: 24575, d: 0, outM: '—', pc: 9,
        inst15: 1, zr: 1, writeM: 0, loadPC: 0,
        groups: ['decode', 'dreg', 'alu', 'flags'], copper: false,
        probe: 'ALU: out=0 · zr=1',
      },
      {
        bits: '0000000000001110', kind: 'A', asm: '@14',
        a: 14, d: 0, outM: '—', pc: 10,
        inst15: 0, zr: 0, writeM: 0, loadPC: 0,
        groups: ['decode', 'areg'], copper: false,
        probe: 'OP: A-INST · target=14',
      },
      {
        bits: '1110001100000010', kind: 'C', asm: 'D;JEQ',
        a: 14, d: 0, outM: '—', pc: 14,
        inst15: 1, zr: 1, writeM: 0, loadPC: 1,
        groups: ['decode', 'flags', 'jump', 'pc'], copper: true,
        probe: 'JUMP: zr=1 → loadPC=1',
      },
      {
        bits: '0100000000000000', kind: 'A', asm: '@16384',
        a: 16384, d: 0, outM: '—', pc: 15,
        inst15: 0, zr: 0, writeM: 0, loadPC: 0,
        groups: ['decode', 'areg'], copper: false,
        probe: 'MMIO: @SCREEN (0x4000)',
      },
      {
        bits: '1110111010001000', kind: 'C', asm: 'M=-1',
        a: 16384, d: 0, outM: '-1', pc: 16,
        inst15: 1, zr: 0, writeM: 1, loadPC: 0,
        groups: ['decode', 'alu', 'writem'], copper: true,
        probe: 'MMIO: writeM=1 · 0xFFFF',
      },
      {
        bits: '1110110111010000', kind: 'C', asm: 'D=A+1',
        a: 16384, d: 16385, outM: '—', pc: 17,
        inst15: 1, zr: 0, writeM: 0, loadPC: 0,
        groups: ['decode', 'dreg', 'alu'], copper: false,
        probe: 'ALU: A+1=16385 · loadD=1',
      },
      {
        bits: '1110001100100000', kind: 'C', asm: 'A=D',
        a: 16385, d: 16385, outM: '—', pc: 18,
        inst15: 1, zr: 0, writeM: 0, loadPC: 0,
        groups: ['decode', 'areg', 'alu'], copper: false,
        probe: 'OP: C-INST · ALUtoA=1',
      },
      {
        bits: '1110001100001000', kind: 'C', asm: 'M=D',
        a: 16385, d: 16385, outM: '16385', pc: 19,
        inst15: 1, zr: 0, writeM: 1, loadPC: 0,
        groups: ['decode', 'alu', 'writem'], copper: true,
        probe: 'MEM: writeM=1 · outM=16385',
      },
    ];

    const chipNodes = chipMatrixEl
      ? Array.from(chipMatrixEl.querySelectorAll('.chip-node'))
      : [];
    const netLines = netlistCodeEl
      ? Array.from(netlistCodeEl.querySelectorAll('.net-line'))
      : [];

    function formatTickLabel(seqIdx) {
      const half = seqIdx % TOTAL_CYCLES;
      const num = Math.floor(half / 2);
      return half % 2 === 0 ? `${num}+` : `${num + 1}`;
    }

    function getStepAt(seqIdx) {
      const len = TRACE_PROGRAM.length;
      const i = ((seqIdx % len) + len) % len;
      return TRACE_PROGRAM[i];
    }

    /* Render Panel A (Table + Cycle Counter + 27-Chip Matrix) & Panel B Netlist */
    function renderCycleState(seqIdx) {
      const cycleNum = (seqIdx % TOTAL_CYCLES) + 1;
      if (cycleReadout) {
        cycleReadout.textContent = `${String(cycleNum).padStart(2, '0')} / ${TOTAL_CYCLES}`;
      }

      /* Render 7-row rolling execution trace (newest highlighted at bottom) */
      const rowsHtml = [];
      const startSeq = Math.max(0, seqIdx - (VISIBLE_ROWS - 1));
      const endSeq = startSeq + VISIBLE_ROWS - 1;

      for (let s = startSeq; s <= endSeq; s += 1) {
        const st = getStepAt(s);
        const isLatest = s === seqIdx;
        const rowCls = [
          isLatest ? 'is-latest' : '',
          isLatest && st.kind === 'C' ? 'is-c-inst' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const tagCls = st.kind === 'A' ? 'is-a' : 'is-c';
        const tagTxt = st.kind === 'A' ? 'A-INST' : 'C-INST';
        const outCls = st.writeM ? 'trace-out-active' : 'trace-muted';

        rowsHtml.push(`
          <tr class="${rowCls}">
            <td class="trace-tick">${formatTickLabel(s)}</td>
            <td>
              <span class="trace-inst-cell">
                <span class="trace-bits">${st.bits}</span>
                <span class="trace-kind-tag ${tagCls}">${tagTxt}</span>
                <span class="trace-mnemonic">${st.asm}</span>
              </span>
            </td>
            <td class="col-num">${st.a}</td>
            <td class="col-num">${st.d}</td>
            <td class="col-num ${outCls}">${st.outM}</td>
            <td class="col-num">${st.pc}</td>
            <td class="col-status"><span class="trace-status">MATCH</span></td>
          </tr>
        `);
      }
      traceBody.innerHTML = rowsHtml.join('');

      /* Update 27-Chip Verification Progress Matrix sequentially */
      if (chipNodes.length) {
        const stage = Math.floor((seqIdx % 18) / 3); // 0..5 cycling cleanly
        chipNodes.forEach((node, idx) => {
          node.classList.toggle('is-done', idx <= stage);
          node.classList.toggle('is-active', idx === stage);
        });
      }

      /* Sync Panel B Left: Highlight active CPU.hdl control lines */
      const current = getStepAt(seqIdx);
      netLines.forEach((line) => {
        const grp = line.getAttribute('data-net-group');
        const hit = current.groups.indexOf(grp) !== -1;
        line.classList.toggle('is-active', hit && !current.copper);
        line.classList.toggle('is-active-copper', hit && current.copper);
      });

      if (activeProbeEl) {
        activeProbeEl.textContent = current.probe;
        activeProbeEl.classList.toggle('is-copper', current.copper);
      }

      if (wfReadout) {
        wfReadout.textContent = `SAMPLE: ${formatTickLabel(seqIdx)} · ${current.asm} · WRITE_M=${current.writeM} PC.LOAD=${current.loadPC}`;
      }
    }

    /* Panel B Right: Crisp 5-Channel Digital Logic Analyzer on Swiss Graph Paper */
    const ctx = wfCanvas.getContext('2d');
    const CHANNELS = [
      { key: 'clk',    label: 'CLK',      color: '#0E1116', fill: null },
      { key: 'inst15', label: 'INST[15]', color: '#1D4ED8', fill: 'rgba(29, 78, 216, 0.065)' },
      { key: 'zr',     label: 'ALU.ZR',   color: '#1D4ED8', fill: 'rgba(29, 78, 216, 0.065)' },
      { key: 'writeM', label: 'WRITE_M',  color: '#C2410C', fill: 'rgba(194, 65, 12, 0.075)' },
      { key: 'loadPC', label: 'PC.LOAD',  color: '#0E1116', fill: 'rgba(14, 17, 22, 0.055)' },
    ];

    let canvasW = 640;
    let canvasH = 360;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    function resizeWaveformCanvas() {
      if (!wfWrap) return;
      const rect = wfWrap.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 40) return;
      canvasW = Math.round(rect.width);
      canvasH = Math.round(rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      wfCanvas.width = Math.round(canvasW * dpr);
      wfCanvas.height = Math.round(canvasH * dpr);
    }

    function drawWaveform(continuousCycle) {
      if (!ctx || canvasW < 40 || canvasH < 40) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      const labelW = canvasW < 460 ? 78 : 96;
      const plotX = labelW;
      const plotW = Math.max(120, canvasW - labelW - 14);
      const padTop = 14;
      const padBottom = 14;
      const plotH = canvasH - padTop - padBottom;
      const rowH = plotH / CHANNELS.length;
      const stepPx = Math.max(44, Math.min(68, plotW / 8.5));

      const baseSeq = Math.floor(continuousCycle);
      const frac = continuousCycle - baseSeq;
      const sampleX = plotX + plotW - stepPx * 0.55;

      /* 1. Warm Archival Graph Paper Ground (#EFECE6) */
      ctx.fillStyle = '#EFECE6';
      ctx.fillRect(0, 0, canvasW, canvasH);

      /* Left channel label gutter slightly lighter (#F5F4F0) */
      ctx.fillStyle = '#F5F4F0';
      ctx.fillRect(0, 0, labelW, canvasH);

      /* 2. Fine Swiss Graph Grid inside Plot Area */
      ctx.save();
      ctx.beginPath();
      ctx.rect(plotX, 0, canvasW - plotX, canvasH);
      ctx.clip();

      const minorStep = 16;
      ctx.strokeStyle = 'rgba(14, 17, 22, 0.045)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let y = padTop; y <= canvasH - padBottom; y += minorStep) {
        const py = Math.round(y) + 0.5;
        ctx.moveTo(plotX, py);
        ctx.lineTo(canvasW, py);
      }
      ctx.stroke();

      /* Scrolling cycle vertical grid hairlines */
      const visibleCycles = Math.ceil(plotW / stepPx) + 3;
      ctx.strokeStyle = 'rgba(14, 17, 22, 0.095)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let k = -visibleCycles; k <= 2; k += 1) {
        const cx = sampleX + (k - frac) * stepPx;
        if (cx >= plotX - 1 && cx <= canvasW + 1) {
          const px = Math.round(cx) + 0.5;
          ctx.moveTo(px, 0);
          ctx.lineTo(px, canvasH);
        }
      }
      ctx.stroke();

      /* Horizontal row separator hairlines */
      ctx.strokeStyle = 'rgba(14, 17, 22, 0.12)';
      ctx.beginPath();
      for (let i = 1; i < CHANNELS.length; i += 1) {
        const sy = Math.round(padTop + i * rowH) + 0.5;
        ctx.moveTo(plotX, sy);
        ctx.lineTo(canvasW, sy);
      }
      ctx.stroke();

      /* 3. Draw 5 Crisp 1.5px Digital Square Waves */
      const curStep = getStepAt(baseSeq);

      CHANNELS.forEach((ch, rowIdx) => {
        const topY = padTop + rowIdx * rowH;
        const hiY = Math.round(topY + rowH * 0.24) + 0.5;
        const loY = Math.round(topY + rowH * 0.78) + 0.5;

        /* Subtle HIGH fill blocks */
        if (ch.fill) {
          ctx.fillStyle = ch.fill;
          for (let k = -visibleCycles; k <= 2; k += 1) {
            const st = getStepAt(baseSeq + k);
            if (st[ch.key]) {
              const x0 = sampleX + (k - frac) * stepPx;
              ctx.fillRect(x0, hiY, stepPx, loY - hiY);
            }
          }
        }

        /* Crisp 1.5px square-wave trace */
        ctx.strokeStyle = ch.color;
        ctx.lineWidth = 1.5;
        ctx.lineJoin = 'miter';
        ctx.beginPath();

        if (ch.key === 'clk') {
          let started = false;
          for (let k = -visibleCycles; k <= 2; k += 1) {
            const x0 = sampleX + (k - frac) * stepPx;
            const xMid = x0 + stepPx * 0.5;
            const x1 = x0 + stepPx;
            if (!started) {
              ctx.moveTo(x0, loY);
              started = true;
            }
            ctx.lineTo(x0, hiY);
            ctx.lineTo(xMid, hiY);
            ctx.lineTo(xMid, loY);
            ctx.lineTo(x1, loY);
          }
          ctx.stroke();
        } else {
          let prevVal = null;
          for (let k = -visibleCycles; k <= 2; k += 1) {
            const st = getStepAt(baseSeq + k);
            const val = st[ch.key] ? 1 : 0;
            const y = val ? hiY : loY;
            const x0 = sampleX + (k - frac) * stepPx;
            const x1 = x0 + stepPx;

            if (prevVal === null) {
              ctx.moveTo(x0, y);
            } else {
              if (val !== prevVal) {
                ctx.lineTo(x0, y);
              }
            }
            ctx.lineTo(x1, y);
            prevVal = val;
          }
          ctx.stroke();
        }

        /* Highlight rising-edge marker on PC.LOAD when active */
        if (ch.key === 'loadPC') {
          for (let k = -visibleCycles; k <= 2; k += 1) {
            const st = getStepAt(baseSeq + k);
            if (st.loadPC) {
              const xEdge = sampleX + (k - frac) * stepPx;
              ctx.fillStyle = '#C2410C';
              ctx.fillRect(Math.round(xEdge) - 2, hiY - 2, 5, 5);
            }
          }
        }

        /* Live sampling node dot at sampling cursor */
        const sampleVal =
          ch.key === 'clk' ? (frac < 0.5 ? 1 : 0) : curStep[ch.key] ? 1 : 0;
        const dotY = sampleVal ? hiY : loY;
        ctx.fillStyle = sampleVal ? ch.color : '#FAF9F5';
        ctx.strokeStyle = ch.color;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(Math.round(sampleX) + 0.5, dotY, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });

      /* 4. Live Vertical Sampling Cursor Hairline */
      const sx = Math.round(sampleX) + 0.5;
      ctx.strokeStyle = 'rgba(29, 78, 216, 0.55)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, canvasH);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore(); /* End plot clip */

      /* 5. Left Gutter Separator & Crisp Channel Labels + Live 0/1 Bit */
      ctx.strokeStyle = 'rgba(14, 17, 22, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(labelW) + 0.5, 0);
      ctx.lineTo(Math.round(labelW) + 0.5, canvasH);
      ctx.stroke();

      const liveStep = getStepAt(baseSeq);
      CHANNELS.forEach((ch, rowIdx) => {
        const topY = padTop + rowIdx * rowH;
        const midY = topY + rowH * 0.52;

        if (rowIdx > 0) {
          ctx.strokeStyle = 'rgba(14, 17, 22, 0.12)';
          ctx.beginPath();
          ctx.moveTo(0, Math.round(topY) + 0.5);
          ctx.lineTo(labelW, Math.round(topY) + 0.5);
          ctx.stroke();
        }

        const bitVal =
          ch.key === 'clk' ? (frac < 0.5 ? 1 : 0) : liveStep[ch.key] ? 1 : 0;

        ctx.font = '600 10.5px "JetBrains Mono", monospace';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        ctx.fillStyle = ch.color;
        ctx.fillText(ch.label, 12, midY);

        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'right';
        ctx.fillStyle = bitVal ? ch.color : '#767D8B';
        ctx.fillText(String(bitVal), labelW - 10, midY);
      });

      ctx.restore();
    }

    /* Master Synchronized 60fps Loop with Viewport Visibility Pausing */
    let currentSeq = 6; // Start with 7 crisp rows immediately visible (including writeM & A/C mix)
    let continuousCycle = currentSeq + 0.15;
    let lastTs = 0;
    let rafId = 0;
    let isVisible = true;

    resizeWaveformCanvas();
    renderCycleState(currentSeq);
    drawWaveform(continuousCycle);

    function tick(now) {
      if (!isVisible) {
        rafId = 0;
        return;
      }
      if (!lastTs) lastTs = now;
      const dt = Math.min(80, Math.max(0, now - lastTs));
      lastTs = now;

      continuousCycle += dt / STEP_MS;
      const nextSeq = Math.floor(continuousCycle);
      if (nextSeq !== currentSeq) {
        currentSeq = nextSeq;
        renderCycleState(currentSeq);
      }

      drawWaveform(continuousCycle);
      rafId = window.requestAnimationFrame(tick);
    }

    function startLoop() {
      if (prefersReduced || rafId) return;
      lastTs = 0;
      rafId = window.requestAnimationFrame(tick);
    }

    function stopLoop() {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    window.addEventListener(
      'resize',
      () => {
        resizeWaveformCanvas();
        drawWaveform(continuousCycle);
      },
      { passive: true }
    );

    window.addEventListener(
      'load',
      () => {
        resizeWaveformCanvas();
        drawWaveform(continuousCycle);
      },
      { once: true }
    );

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        resizeWaveformCanvas();
        drawWaveform(continuousCycle);
      });
    }

    if ('IntersectionObserver' in window && actManuscripts) {
      const io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          isVisible = Boolean(entry && entry.isIntersecting);
          if (isVisible) startLoop();
          else stopLoop();
        },
        { rootMargin: '160px 0px' }
      );
      io.observe(actManuscripts);
    } else {
      startLoop();
    }
  })();

  /* =========================================================================
     3. Lenis Smooth Scroll Setup
     ========================================================================= */
  let lenis = null;

  if (hasLenis && !prefersReduced) {
    lenis = new window.Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      touchMultiplier: 1.4,
    });
  }

  if (scrollToReadBtn && actManuscripts) {
    scrollToReadBtn.addEventListener('click', () => {
      if (lenis) {
        lenis.scrollTo(actManuscripts, { offset: -56, duration: 1.25 });
      } else {
        actManuscripts.scrollIntoView({
          behavior: prefersReduced ? 'auto' : 'smooth',
        });
      }
    });
  }

  /* =========================================================================
     4. Offline / Reduced-Motion Lightweight Fallback
     ========================================================================= */
  if (!hasGsap || prefersReduced) {
    if (lenis) {
      const rafFallback = (time) => {
        lenis.raf(time);
        window.requestAnimationFrame(rafFallback);
      };
      window.requestAnimationFrame(rafFallback);
    }

    const updateFallbackProgress = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      if (folioProgressBar) {
        folioProgressBar.style.transform = `scaleX(${ratio})`;
      }
      if (actClosing) {
        const rect = actClosing.getBoundingClientRect();
        document.body.classList.toggle(
          'is-dark-room',
          rect.top < window.innerHeight * 0.45
        );
      }
    };

    window.addEventListener('scroll', updateFallbackProgress, { passive: true });
    updateFallbackProgress();
    return;
  }

  /* =========================================================================
     5. GSAP 3.12.5 + ScrollTrigger Choreography
     ========================================================================= */
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

  gsap.registerPlugin(ScrollTrigger);
  document.documentElement.classList.add('has-gsap');

  /* Sync Lenis with GSAP ticker for 60fps jitter-free scrub */
  if (lenis) {
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => {
      lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);
  }

  /* Global 1px Top Progress Rule (transform: scaleX only) */
  if (folioProgressBar) {
    gsap.to(folioProgressBar, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: document.documentElement,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
      },
    });
  }

  /* Live Folio Act Indicator across all 4 sections */
  document.querySelectorAll('[data-act]').forEach((section) => {
    const actNum = section.getAttribute('data-act') || '01';
    const actLabel = section.getAttribute('data-act-label') || 'COVER';
    ScrollTrigger.create({
      trigger: section,
      start: 'top 55%',
      end: 'bottom 55%',
      onEnter: () => setFolioAct(actNum, actLabel),
      onEnterBack: () => setFolioAct(actNum, actLabel),
    });
  });

  /* -------------------------------------------------------------------------
     ACT 01: Museum Poster Cover — Masked Kinetic Typography Entrance
     ------------------------------------------------------------------------- */
  const coverLines = gsap.utils.toArray('[data-cover-line]');
  const coverReveals = gsap.utils.toArray('[data-cover-reveal]');

  if (coverLines.length || coverReveals.length) {
    gsap.set(coverLines, { yPercent: 112 });
    gsap.set(coverReveals, { y: 20, opacity: 0 });

    const coverTl = gsap.timeline({
      defaults: { ease: 'power4.out' },
      delay: 0.08,
    });

    coverTl
      .to(coverLines, {
        yPercent: 0,
        duration: 1.05,
        stagger: 0.14,
      })
      .to(
        coverReveals,
        {
          y: 0,
          opacity: 1,
          duration: 0.78,
          stagger: 0.09,
          ease: 'power3.out',
        },
        '-=0.58'
      );
  }

  /* Subtle GPU drift as Cover exits */
  if (actCover) {
    const coverStage = actCover.querySelector('.cover-stage');
    if (coverStage) {
      gsap.to(coverStage, {
        y: -38,
        opacity: 0.25,
        ease: 'none',
        scrollTrigger: {
          trigger: actCover,
          start: 'top top',
          end: 'bottom top',
          scrub: 1,
        },
      });
    }
  }

  /* -------------------------------------------------------------------------
     ACT 02: Manuscript Wall — Hollow Kinetic Marquee & Sharp Clip-Path Reveals
     ------------------------------------------------------------------------- */
  if (actManuscripts && strokeMarqueeTrack) {
    gsap.fromTo(
      strokeMarqueeTrack,
      { xPercent: 4 },
      {
        xPercent: -34,
        ease: 'none',
        scrollTrigger: {
          trigger: actManuscripts,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 1,
        },
      }
    );
  }

  /* Archival Hand-Drawn Plates: Razor-Sharp Clip-Path Unveil + Gentle Inner Settle */
  gsap.utils.toArray('[data-clip-reveal]').forEach((plate) => {
    const img = plate.querySelector('img');
    gsap.set(plate, { clipPath: 'inset(100% 0% 0% 0%)' });
    if (img) gsap.set(img, { scale: 1.08 });

    const plateTl = gsap.timeline({
      scrollTrigger: {
        trigger: plate,
        start: 'top 84%',
        once: true,
      },
    });

    plateTl.to(plate, {
      clipPath: 'inset(0% 0% 0% 0%)',
      duration: 1.08,
      ease: 'power4.inOut',
    });

    if (img) {
      plateTl.to(
        img,
        {
          scale: 1,
          duration: 1.25,
          ease: 'power3.out',
          clearProps: 'transform',
        },
        0
      );
    }
  });

  /* Curatorial Notes alongside Manuscripts */
  gsap.utils.toArray('[data-note-reveal]').forEach((note) => {
    gsap.fromTo(
      note,
      { y: 28, opacity: 0 },
      {
        y: 0,
        opacity: 1,
        duration: 0.85,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: note,
          start: 'top 84%',
          once: true,
        },
      }
    );
  });

  /* -------------------------------------------------------------------------
     ACT 03: Horizontal Pinned 4-Plate Spread (Desktop >= 900px Only)
     ------------------------------------------------------------------------- */
  const mm = gsap.matchMedia();

  mm.add('(min-width: 900px)', () => {
    if (!actSpread || !spreadTrack) return;

    const getScrollDistance = () => {
      const viewportW =
        actSpread.clientWidth || document.documentElement.clientWidth;
      return Math.max(0, spreadTrack.scrollWidth - viewportW);
    };

    const horizontalTween = gsap.to(spreadTrack, {
      x: () => -getScrollDistance(),
      ease: 'none',
      scrollTrigger: {
        trigger: actSpread,
        start: 'top top',
        end: () => `+=${getScrollDistance()}`,
        pin: true,
        scrub: 1,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const activeIdx = Math.min(3, Math.round(self.progress * 3));
          updateSpreadPager(activeIdx);
        },
      },
    });

    /* Subtle Editorial Registration Lift on Plates 02–04 via containerAnimation */
    const plates = gsap.utils.toArray('.spread-plate');
    plates.forEach((plate, idx) => {
      if (idx === 0) return; // Plate 01 stays immediately crisp upon pin
      const figure = plate.querySelector('.plate-hero-metric');
      const specRows = plate.querySelectorAll('.spec-row');

      if (figure) {
        gsap.fromTo(
          figure,
          { y: 26, opacity: 0.35 },
          {
            y: 0,
            opacity: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: plate,
              containerAnimation: horizontalTween,
              start: 'left 80%',
              end: 'left 25%',
              scrub: true,
            },
          }
        );
      }

      if (specRows.length) {
        gsap.fromTo(
          specRows,
          { y: 18, opacity: 0.25 },
          {
            y: 0,
            opacity: 1,
            stagger: 0.08,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: plate,
              containerAnimation: horizontalTween,
              start: 'left 72%',
              end: 'left 22%',
              scrub: true,
            },
          }
        );
      }
    });

    /* Allow clicking pager numbers 01..04 to glide cleanly to that spread */
    const onPagerClicks = [];
    spreadPagerItems.forEach((item, idx) => {
      item.style.cursor = 'pointer';
      const handler = () => {
        const st = horizontalTween.scrollTrigger;
        if (!st) return;
        const targetY = st.start + (st.end - st.start) * (idx / 3);
        if (lenis) {
          lenis.scrollTo(targetY, { duration: 1.05 });
        } else {
          window.scrollTo({ top: targetY, behavior: 'smooth' });
        }
      };
      item.addEventListener('click', handler);
      onPagerClicks.push({ item, handler });
    });

    return () => {
      onPagerClicks.forEach(({ item, handler }) => {
        item.removeEventListener('click', handler);
        item.style.cursor = '';
      });
    };
  });

  /* Mobile (< 900px): Gentle vertical booklet entrance for each plate */
  mm.add('(max-width: 899px)', () => {
    gsap.utils.toArray('.spread-plate').forEach((plate) => {
      gsap.fromTo(
        plate,
        { y: 24, opacity: 0.25 },
        {
          y: 0,
          opacity: 1,
          duration: 0.75,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: plate,
            start: 'top 86%',
            once: true,
          },
        }
      );
    });
  });

  /* -------------------------------------------------------------------------
     ACT 04: Smooth Whole-Viewport Dark Curatorial Closing (#F5F4F0 -> #101318)
     ------------------------------------------------------------------------- */
  if (actClosing && darkroomBackdrop) {
    const darkroomTl = gsap.timeline({
      scrollTrigger: {
        trigger: actClosing,
        start: 'top 92%',
        end: 'top 38%',
        scrub: 1,
        onUpdate: (self) => {
          document.body.classList.toggle('is-dark-room', self.progress > 0.35);
        },
        onLeaveBack: () => {
          document.body.classList.remove('is-dark-room');
        },
      },
    });

    darkroomTl.to(darkroomBackdrop, { opacity: 1, ease: 'none' }, 0);

    if (actSpread) {
      darkroomTl.to(actSpread, { opacity: 0.14, ease: 'none' }, 0);
    }
  }

  /* Closing Statement Line-Mask Kinetic Rise & Archive Portal Entrance */
  const closingLines = gsap.utils.toArray('[data-closing-line]');
  const closingReveals = gsap.utils.toArray('[data-closing-reveal]');

  if (actClosing && (closingLines.length || closingReveals.length)) {
    gsap.set(closingLines, { yPercent: 112 });
    gsap.set(closingReveals, { y: 20, opacity: 0 });

    const closingTl = gsap.timeline({
      scrollTrigger: {
        trigger: actClosing,
        start: 'top 64%',
        once: true,
      },
    });

    closingTl
      .to(closingLines, {
        yPercent: 0,
        duration: 0.98,
        stagger: 0.14,
        ease: 'power4.out',
      })
      .to(
        closingReveals,
        {
          y: 0,
          opacity: 1,
          duration: 0.76,
          stagger: 0.09,
          ease: 'power3.out',
        },
        '-=0.54'
      );
  }

  /* =========================================================================
     6. Post-Font & Post-Image ScrollTrigger Refresh Safety
     ========================================================================= */
  let refreshTimer = null;
  function scheduleRefresh() {
    if (refreshTimer) window.clearTimeout(refreshTimer);
    refreshTimer = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 120);
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(scheduleRefresh);
  }

  document.querySelectorAll('.plate-media img').forEach((img) => {
    if (!img.complete) {
      img.addEventListener('load', scheduleRefresh, { once: true });
    }
  });

  window.addEventListener('load', scheduleRefresh, { once: true });
})();
