import { useEffect, useRef } from 'react';
import {
  REDLINE_KW,
  SOC_MIN_LIMIT,
  type EnergyBessUnitRow,
  type EnergyLoadClusterRow,
  type EnergyPvArrayRow,
  type HourlySimPoint,
} from '../types';

export interface IsometricTwinProps {
  point: HourlySimPoint;
  cloudDrop: boolean;
  pvUnits: EnergyPvArrayRow[];
  bessUnits: EnergyBessUnitRow[];
  loadUnits: EnergyLoadClusterRow[];
  selectedId: string | null;
  highlightFaults?: boolean;
  compact?: boolean;
  onSelectEquipment: (id: string) => void;
}

interface HitRegion {
  id: string;
  x: number;
  y: number;
  r: number;
}

/**
 * Pure Canvas Procedural 2.5D Isometric Microgrid Energy Twin
 * Auto-built from ontology entities:
 *  - 2 Rooftop Solar PV Halls (PV-ROOF-A, PV-ROOF-B) with animated solar current particles
 *  - 2 Translucent Glass BESS Battery Tanks (BESS-01, BESS-02) with live cyan SoC liquid & 15% redline
 *  - Main Substation Transformer (TR-MAIN-01) with live thermal glow aura vs 4,500 kW redline
 *  - 3 Production Lines (CNC, ASSY, PRESS-03) + EV Supercharger Canopy (12 stalls) with animated flow
 */
export function IsometricMicrogrid25D({
  point,
  cloudDrop,
  pvUnits,
  bessUnits,
  loadUnits,
  selectedId,
  highlightFaults = false,
  compact = false,
  onSelectEquipment,
}: IsometricTwinProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitsRef = useRef<HitRegion[]>([]);
  const stateRef = useRef({
    point,
    cloudDrop,
    pvUnits,
    bessUnits,
    loadUnits,
    selectedId,
    highlightFaults,
    compact,
  });

  stateRef.current = {
    point,
    cloudDrop,
    pvUnits,
    bessUnits,
    loadUnits,
    selectedId,
    highlightFaults,
    compact,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let t = 0;

    const draw = () => {
      t += 0.018;
      const st = stateRef.current;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(260, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const isStorm = st.cloudDrop && st.point.hour >= 13 && st.point.hour <= 16;
      const isNight = st.point.hour < 6 || st.point.hour >= 19;
      const overload = st.point.netTransformerKw > REDLINE_KW;
      const socAlert = st.point.bess2SocPct < SOC_MIN_LIMIT || st.point.bess1SocPct < SOC_MIN_LIMIT;

      // 1. Atmospheric sky gradient (reacts dynamically to Cloud-Drop storm & hour)
      const skyGrad = ctx.createRadialGradient(
        w * 0.5,
        h * 0.22,
        20,
        w * 0.5,
        h * 0.55,
        Math.max(w, h) * 0.78,
      );
      if (isStorm) {
        skyGrad.addColorStop(0, '#13182a');
        skyGrad.addColorStop(0.5, '#090d18');
        skyGrad.addColorStop(1, '#04060c');
      } else if (isNight) {
        skyGrad.addColorStop(0, '#0a1829');
        skyGrad.addColorStop(0.55, '#060e18');
        skyGrad.addColorStop(1, '#03070c');
      } else {
        skyGrad.addColorStop(0, '#0e2838');
        skyGrad.addColorStop(0.55, '#071521');
        skyGrad.addColorStop(1, '#040a11');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);

      // Isometric projection helper (tile space gx, gy in [-5..5])
      const scale = Math.min(w / 10.6, h / 6.1);
      const originX = w * 0.5;
      const originY = h * (st.compact ? 0.54 : 0.53);
      const iso = (gx: number, gy: number, gz = 0): [number, number] => [
        originX + (gx - gy) * scale * 0.86,
        originY + (gx + gy) * scale * 0.43 - gz * scale * 0.88,
      ];

      // Helpers for crisp low-poly 2.5D prisms
      const drawPoly = (pts: Array<[number, number]>, fill: string, stroke?: string, lw = 1) => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if (stroke) {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = lw;
          ctx.stroke();
        }
      };

      const drawIsoBox = (
        cx: number,
        cy: number,
        dx: number,
        dy: number,
        z0: number,
        dz: number,
        topCol: string,
        leftCol: string,
        rightCol: string,
        edgeCol = 'rgba(148,163,184,0.22)',
      ) => {
        const x0 = cx - dx / 2;
        const x1 = cx + dx / 2;
        const y0 = cy - dy / 2;
        const y1 = cy + dy / 2;
        const z1 = z0 + dz;

        const p000 = iso(x0, y0, z0);
        const p100 = iso(x1, y0, z0);
        const p110 = iso(x1, y1, z0);
        const p010 = iso(x0, y1, z0);

        const p001 = iso(x0, y0, z1);
        const p101 = iso(x1, y0, z1);
        const p111 = iso(x1, y1, z1);
        const p011 = iso(x0, y1, z1);

        // Left-front face (x0->x1 at y1)
        drawPoly([p010, p110, p111, p011], leftCol, edgeCol, 0.9);
        // Right-front face (y0->y1 at x1)
        drawPoly([p100, p110, p111, p101], rightCol, edgeCol, 0.9);
        // Top face
        drawPoly([p001, p101, p111, p011], topCol, edgeCol, 1.0);
        void p000;
      };

      // 2. Isometric Campus Ground Platform & Circuit Grid
      const gridN = 4.6;
      const plat = [
        iso(-gridN, -gridN, -0.06),
        iso(gridN, -gridN, -0.06),
        iso(gridN, gridN, -0.06),
        iso(-gridN, gridN, -0.06),
      ];
      drawPoly(plat, isStorm ? 'rgba(10,16,28,0.92)' : 'rgba(9,22,34,0.92)', 'rgba(34,211,238,0.26)', 1.2);
      // Platform bevel edge
      drawPoly(
        [iso(-gridN, gridN, -0.06), iso(gridN, gridN, -0.06), iso(gridN, gridN, -0.26), iso(-gridN, gridN, -0.26)],
        '#06111c',
        'rgba(34,211,238,0.18)',
      );
      drawPoly(
        [iso(gridN, -gridN, -0.06), iso(gridN, gridN, -0.06), iso(gridN, gridN, -0.26), iso(gridN, -gridN, -0.26)],
        '#040b13',
        'rgba(34,211,238,0.14)',
      );

      // Grid lines
      ctx.strokeStyle = isStorm ? 'rgba(99,102,241,0.11)' : 'rgba(34,211,238,0.11)';
      ctx.lineWidth = 0.8;
      for (let g = -4; g <= 4; g += 1) {
        const [a1, a2] = [iso(g, -gridN, -0.05), iso(g, gridN, -0.05)];
        ctx.beginPath();
        ctx.moveTo(a1[0], a1[1]);
        ctx.lineTo(a2[0], a2[1]);
        ctx.stroke();
        const [b1, b2] = [iso(-gridN, g, -0.05), iso(gridN, g, -0.05)];
        ctx.beginPath();
        ctx.moveTo(b1[0], b1[1]);
        ctx.lineTo(b2[0], b2[1]);
        ctx.stroke();
      }

      // Equipment coordinates in isometric grid space
      const POS = {
        pvA: { x: -2.9, y: -2.6 },
        pvB: { x: 0.4, y: -3.0 },
        bess1: { x: -3.1, y: 0.6 },
        bess2: { x: -1.8, y: 1.9 },
        tr: { x: 0.0, y: 0.1 },
        cnc: { x: 2.8, y: -1.7 },
        assy: { x: 3.1, y: 0.5 },
        press: { x: 1.8, y: 2.3 },
        ev: { x: -0.2, y: 3.3 },
      };

      // 3. Animated 10kV Bus Cables & Particle Streams
      const drawPowerStream = (
        from: { x: number; y: number },
        to: { x: number; y: number },
        color: string,
        glow: string,
        speed: number,
        density: number,
        reverse = false,
        pulseFault = false,
      ) => {
        const midX = (from.x + to.x) * 0.5;
        const midY = (from.y + to.y) * 0.5;
        const p0 = iso(from.x, from.y, 0.04);
        const pm = iso(midX, from.y, 0.04);
        const p1 = iso(to.x, to.y, 0.04);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p0[0], p0[1]);
        ctx.lineTo(pm[0], pm[1]);
        ctx.lineTo(p1[0], p1[1]);
        ctx.strokeStyle = pulseFault
          ? `rgba(244,63,94,${0.55 + 0.35 * Math.sin(t * 5)})`
          : glow;
        ctx.lineWidth = pulseFault ? 3.2 : 2.2;
        ctx.stroke();

        // Moving energy particles along piecewise path
        const count = Math.max(1, Math.round(density));
        for (let i = 0; i < count; i++) {
          let u = ((t * speed + i / count) % 1 + 1) % 1;
          if (reverse) u = 1 - u;
          let px: number;
          let py: number;
          if (u < 0.5) {
            const k = u * 2;
            px = p0[0] + (pm[0] - p0[0]) * k;
            py = p0[1] + (pm[1] - p0[1]) * k;
          } else {
            const k = (u - 0.5) * 2;
            px = pm[0] + (p1[0] - pm[0]) * k;
            py = pm[1] + (p1[1] - pm[1]) * k;
          }
          ctx.beginPath();
          ctx.arc(px, py, pulseFault ? 3.5 : 2.8, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.shadowColor = color;
          ctx.shadowBlur = 10;
          ctx.fill();
        }
        ctx.restore();
      };

      const pvFlowSpeed = st.point.pvActualKw > 0 ? (isStorm ? 0.14 : 0.42) : 0.03;
      const pvFlowDensity = st.point.pvActualKw > 0 ? (isStorm ? 2 : 6) : 1;
      const pvColor = isStorm ? '#d97706' : '#fbbf24';
      drawPowerStream(POS.pvA, POS.tr, pvColor, 'rgba(251,191,36,0.28)', pvFlowSpeed, pvFlowDensity);
      drawPowerStream(POS.pvB, POS.tr, pvColor, 'rgba(251,191,36,0.28)', pvFlowSpeed, pvFlowDensity);

      const bessDischarging = st.point.bessPowerKw >= 0;
      const bessSpeed = Math.min(0.65, 0.14 + Math.abs(st.point.bessPowerKw) / 1800);
      const bessColor = socAlert ? '#f43f5e' : bessDischarging ? '#34d399' : '#22d3ee';
      const bessGlow = socAlert
        ? 'rgba(244,63,94,0.35)'
        : bessDischarging
          ? 'rgba(52,211,153,0.3)'
          : 'rgba(34,211,238,0.3)';
      drawPowerStream(POS.bess1, POS.tr, bessColor, bessGlow, bessSpeed, 4, !bessDischarging);
      drawPowerStream(
        POS.bess2,
        POS.tr,
        st.highlightFaults || socAlert ? '#f43f5e' : bessColor,
        st.highlightFaults || socAlert ? 'rgba(244,63,94,0.38)' : bessGlow,
        bessSpeed,
        4,
        !bessDischarging,
        st.highlightFaults || socAlert,
      );

      // Load feeders (from Transformer -> Production & EV)
      drawPowerStream(POS.tr, POS.cnc, '#38bdf8', 'rgba(56,189,248,0.24)', 0.34, 4);
      drawPowerStream(POS.tr, POS.assy, '#38bdf8', 'rgba(56,189,248,0.24)', 0.32, 4);
      drawPowerStream(
        POS.tr,
        POS.press,
        overload ? '#fb7185' : '#60a5fa',
        overload ? 'rgba(244,63,94,0.36)' : 'rgba(96,165,250,0.26)',
        0.48,
        overload ? 6 : 4,
        false,
        overload || st.highlightFaults,
      );
      drawPowerStream(
        POS.tr,
        POS.ev,
        overload ? '#fb7185' : '#34d399',
        overload ? 'rgba(244,63,94,0.36)' : 'rgba(52,211,153,0.26)',
        st.point.evKw > 800 ? 0.52 : 0.28,
        st.point.evKw > 800 ? 6 : 3,
        false,
        overload || st.highlightFaults,
      );

      const newHits: HitRegion[] = [];
      const registerHit = (id: string, gx: number, gy: number, gz: number, radius = 44) => {
        const [sx, sy] = iso(gx, gy, gz);
        newHits.push({ id, x: sx, y: sy, r: radius });
      };

      const drawLabelTag = (
        gx: number,
        gy: number,
        gz: number,
        title: string,
        metric: string,
        tone: 'gold' | 'cyan' | 'emerald' | 'crimson' | 'amber' | 'sky',
        selected: boolean,
      ) => {
        const [sx, sy] = iso(gx, gy, gz);
        const palette = {
          gold: { bg: 'rgba(30,22,8,0.88)', bd: '#fbbf24', tx: '#fde68a' },
          cyan: { bg: 'rgba(6,24,34,0.9)', bd: '#22d3ee', tx: '#67e8f9' },
          emerald: { bg: 'rgba(6,28,22,0.9)', bd: '#34d399', tx: '#6ee7b7' },
          crimson: { bg: 'rgba(42,8,18,0.92)', bd: '#f43f5e', tx: '#fda4af' },
          amber: { bg: 'rgba(36,22,6,0.9)', bd: '#f59e0b', tx: '#fcd34d' },
          sky: { bg: 'rgba(8,22,36,0.9)', bd: '#38bdf8', tx: '#bae6fd' },
        }[tone];

        ctx.save();
        ctx.font = '600 11px -apple-system, "PingFang SC", sans-serif';
        const tw1 = ctx.measureText(title).width;
        ctx.font = '700 11.5px ui-monospace, Menlo, monospace';
        const tw2 = ctx.measureText(metric).width;
        const bw = Math.max(tw1, tw2) + 18;
        const bh = 34;
        const bx = sx - bw / 2;
        const by = sy - bh - 8;

        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 7);
        ctx.fillStyle = palette.bg;
        ctx.fill();
        ctx.strokeStyle = selected ? '#ffffff' : palette.bd;
        ctx.lineWidth = selected ? 2 : 1.1;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '600 10.5px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(title, sx, by + 13);
        ctx.fillStyle = palette.tx;
        ctx.font = '700 11.5px ui-monospace, Menlo, monospace';
        ctx.fillText(metric, sx, by + 27);
        ctx.restore();
      };

      // 4. Rooftop Solar PV Buildings (Back layer first for painter's algorithm!)
      const drawPvHall = (id: string, gx: number, gy: number, title: string, share: number) => {
        const kw = Math.round(st.point.pvActualKw * share);
        const sel = st.selectedId === id;
        drawIsoBox(gx, gy, 2.0, 1.45, 0, 0.72, '#1e293b', '#0f172a', '#162234', sel ? '#fbbf24' : 'rgba(148,163,184,0.3)');
        // Draw tilted PV solar panel rows on roof
        const panelGlow = isStorm ? 0.25 : isNight ? 0.12 : 0.78 + 0.15 * Math.sin(t * 2 + gx);
        for (let r = -0.45; r <= 0.45; r += 0.45) {
          for (let c = -0.65; c <= 0.65; c += 0.65) {
            drawIsoBox(
              gx + c,
              gy + r,
              0.52,
              0.32,
              0.74,
              0.12,
              isStorm
                ? `rgba(51,65,95,${0.85})`
                : `rgba(30,90,158,${0.85 + panelGlow * 0.12})`,
              '#0d2847',
              '#173a61',
              isStorm ? 'rgba(251,191,36,0.22)' : `rgba(251,191,36,${0.4 + panelGlow * 0.45})`,
            );
          }
        }
        registerHit(id, gx, gy, 0.6, 52);
        drawLabelTag(
          gx,
          gy,
          1.12,
          title,
          `${kw} kW${isStorm ? ' (-65%)' : ''}`,
          isStorm ? 'amber' : 'gold',
          sel,
        );
      };

      drawPvHall('PV-ROOF-A', POS.pvA.x, POS.pvA.y, 'A区屋顶光伏', 0.59);
      drawPvHall('PV-ROOF-B', POS.pvB.x, POS.pvB.y, 'B区屋顶光伏', 0.41);

      // 5. Production Line 1 (CNC) & Line 2 (ASSY) — right-back
      const drawFactoryBlock = (
        id: string,
        gx: number,
        gy: number,
        title: string,
        kw: number,
        accent: string,
        tone: 'sky' | 'crimson' | 'amber' | 'emerald',
        height = 0.85,
      ) => {
        const sel = st.selectedId === id;
        drawIsoBox(
          gx,
          gy,
          1.45,
          1.2,
          0,
          height,
          '#162538',
          '#0c1724',
          '#111e30',
          sel ? '#ffffff' : accent,
        );
        // Illuminated factory roof status bar
        drawIsoBox(gx, gy, 0.9, 0.28, height, 0.14, accent, '#0b1622', '#0e1d2d', accent);
        registerHit(id, gx, gy, height * 0.6, 46);
        drawLabelTag(gx, gy, height + 0.34, title, `${kw} kW`, tone, sel);
      };

      const cncKw = Math.round(st.point.prodBaseKw * 0.54);
      const assyKw = st.point.prodBaseKw - cncKw;
      drawFactoryBlock('LOAD-CNC-01', POS.cnc.x, POS.cnc.y, '1号精密CNC线', cncKw, '#38bdf8', 'sky', 0.82);
      drawFactoryBlock('LOAD-ASSY-02', POS.assy.x, POS.assy.y, '2号自动总装线', assyKw, '#38bdf8', 'sky', 0.78);

      // 6. Main Substation Transformer (Center Hero Block!)
      {
        const trSel = st.selectedId === 'TR-MAIN-01';
        const loadRatio = st.point.netTransformerKw / REDLINE_KW;
        const [trCx, trCy] = iso(POS.tr.x, POS.tr.y, 0.45);

        // Live thermal glow aura beneath & around transformer
        const auraR = (overload ? 86 : 62) + (overload ? 14 * Math.sin(t * 6) : 4 * Math.sin(t * 2));
        const aura = ctx.createRadialGradient(trCx, trCy, 8, trCx, trCy, auraR);
        if (overload) {
          aura.addColorStop(0, 'rgba(244,63,94,0.62)');
          aura.addColorStop(0.55, 'rgba(244,63,94,0.22)');
          aura.addColorStop(1, 'rgba(244,63,94,0)');
        } else if (loadRatio > 0.92) {
          aura.addColorStop(0, 'rgba(245,158,11,0.45)');
          aura.addColorStop(1, 'rgba(245,158,11,0)');
        } else {
          aura.addColorStop(0, 'rgba(16,185,129,0.42)');
          aura.addColorStop(1, 'rgba(16,185,129,0)');
        }
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(trCx, trCy, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Concentric shockwave ring on overload!
        if (overload) {
          const wave = (t * 0.9) % 1;
          ctx.beginPath();
          ctx.ellipse(
            trCx,
            trCy + 24,
            (46 + wave * 68),
            (23 + wave * 34),
            0,
            0,
            Math.PI * 2,
          );
          ctx.strokeStyle = `rgba(244,63,94,${(1 - wave) * 0.85})`;
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }

        // Base plinth
        drawIsoBox(POS.tr.x, POS.tr.y, 1.75, 1.75, 0, 0.22, '#1e293b', '#0f172a', '#162032', 'rgba(148,163,184,0.35)');
        // Transformer main core body (thermal tint!)
        const coreTop = overload ? '#9f1239' : loadRatio > 0.92 ? '#92400e' : '#065f46';
        const coreLeft = overload ? '#7f1d1d' : loadRatio > 0.92 ? '#78350f' : '#064e3b';
        const coreRight = overload ? '#58121f' : loadRatio > 0.92 ? '#451a03' : '#022c22';
        const coreEdge = trSel ? '#ffffff' : overload ? '#fb7185' : loadRatio > 0.92 ? '#fbbf24' : '#34d399';
        drawIsoBox(POS.tr.x, POS.tr.y, 1.25, 1.25, 0.22, 1.05, coreTop, coreLeft, coreRight, coreEdge);

        // 3 HV ceramic bushings on top
        for (const bx of [-0.34, 0, 0.34]) {
          drawIsoBox(POS.tr.x + bx, POS.tr.y, 0.16, 0.16, 1.27, 0.36, '#cbd5e1', '#64748b', '#475569', coreEdge);
        }

        // Floating vertical Redline vs Load thermal gauge next to Transformer
        const [gx0, gy0] = iso(POS.tr.x + 0.95, POS.tr.y - 0.65, 0.15);
        const gaugeH = 68;
        const fillH = Math.min(1.12, st.point.netTransformerKw / 5000) * gaugeH;
        const redY = gy0 - (REDLINE_KW / 5000) * gaugeH;
        ctx.fillStyle = 'rgba(15,23,42,0.85)';
        ctx.fillRect(gx0 - 5, gy0 - gaugeH, 10, gaugeH);
        ctx.fillStyle = overload ? '#f43f5e' : '#34d399';
        ctx.fillRect(gx0 - 4, gy0 - fillH, 8, fillH);
        // 4,500 kW redline tick
        ctx.strokeStyle = '#fda4af';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(gx0 - 10, redY);
        ctx.lineTo(gx0 + 10, redY);
        ctx.stroke();

        registerHit('TR-MAIN-01', POS.tr.x, POS.tr.y, 0.85, 58);
        drawLabelTag(
          POS.tr.x,
          POS.tr.y,
          1.88,
          overload ? '⚠ 1号主变 · 超容告警' : '1号主变压器 (4,500红线)',
          `${st.point.netTransformerKw.toLocaleString()} kW`,
          overload ? 'crimson' : loadRatio > 0.92 ? 'amber' : 'emerald',
          trSel,
        );
      }

      // 7. 2 Translucent Glass BESS Battery Tanks (Live Animated Cyan SoC Liquid!)
      const drawBessTank = (
        id: string,
        gx: number,
        gy: number,
        title: string,
        socPct: number,
        isPolicyWarn: boolean,
      ) => {
        const sel = st.selectedId === id;
        const tankH = 1.48;
        const clampedSoc = Math.max(4, Math.min(98, socPct));
        const liqH = (clampedSoc / 100) * (tankH - 0.14);
        const isLowBreach = socPct < SOC_MIN_LIMIT;

        // Concrete base
        drawIsoBox(gx, gy, 1.32, 1.02, 0, 0.14, '#1e293b', '#0f172a', '#152033', 'rgba(148,163,184,0.35)');

        // Inner live cyan/crimson liquid column with animated subtle ripple
        const ripple = 0.025 * Math.sin(t * 3.5 + gx);
        const liqTop = isLowBreach ? '#fb7185' : isPolicyWarn ? '#fbbf24' : '#22d3ee';
        const liqLeft = isLowBreach ? 'rgba(244,63,94,0.82)' : isPolicyWarn ? 'rgba(245,158,11,0.75)' : 'rgba(6,182,212,0.82)';
        const liqRight = isLowBreach ? 'rgba(190,18,60,0.85)' : isPolicyWarn ? 'rgba(180,83,9,0.78)' : 'rgba(8,145,178,0.86)';
        drawIsoBox(gx, gy, 1.06, 0.78, 0.15, Math.max(0.08, liqH + ripple), liqTop, liqLeft, liqRight, liqTop);

        // 15% Hard Guardrail dashed ring around glass tank
        const redZ = 0.15 + (SOC_MIN_LIMIT / 100) * (tankH - 0.14);
        const r0 = iso(gx - 0.58, gy + 0.44, redZ);
        const r1 = iso(gx + 0.58, gy + 0.44, redZ);
        const r2 = iso(gx + 0.58, gy - 0.44, redZ);
        ctx.save();
        ctx.setLineDash([4, 3]);
        ctx.strokeStyle = isLowBreach ? '#ff4d6d' : 'rgba(244,63,94,0.72)';
        ctx.lineWidth = isLowBreach ? 2.2 : 1.3;
        ctx.beginPath();
        ctx.moveTo(r0[0], r0[1]);
        ctx.lineTo(r1[0], r1[1]);
        ctx.lineTo(r2[0], r2[1]);
        ctx.stroke();
        ctx.restore();

        // Outer translucent glass shell
        drawIsoBox(
          gx,
          gy,
          1.18,
          0.9,
          0.14,
          tankH,
          'rgba(186,230,253,0.14)',
          'rgba(56,189,248,0.09)',
          'rgba(14,116,144,0.11)',
          sel ? '#ffffff' : isLowBreach ? '#f43f5e' : 'rgba(103,232,249,0.58)',
        );

        // Top metallic BMS cap
        drawIsoBox(
          gx,
          gy,
          1.22,
          0.94,
          0.14 + tankH,
          0.1,
          '#1e293b',
          '#0f172a',
          '#142030',
          isLowBreach ? '#f43f5e' : '#22d3ee',
        );

        registerHit(id, gx, gy, 0.9, 50);
        drawLabelTag(
          gx,
          gy,
          tankH + 0.46,
          title,
          `SoC ${socPct.toFixed(1)}%${isLowBreach ? ' 越限!' : ''}`,
          isLowBreach ? 'crimson' : isPolicyWarn ? 'amber' : 'cyan',
          sel,
        );
      };

      drawBessTank('BESS-01', POS.bess1.x, POS.bess1.y, '1号储能舱', st.point.bess1SocPct, false);
      drawBessTank(
        'BESS-02',
        POS.bess2.x,
        POS.bess2.y,
        '2号储能舱',
        st.point.bess2SocPct,
        st.point.bess2SocPct < 24 && st.point.bess2SocPct >= SOC_MIN_LIMIT,
      );

      // 8. Heavy Press Line 3 & EV Supercharger Canopy (Front layer)
      const pressAlert = st.point.pressKw >= 1500 && overload;
      drawFactoryBlock(
        'LOAD-PRESS-03',
        POS.press.x,
        POS.press.y,
        '3号重型冲压线',
        st.point.pressKw,
        pressAlert ? '#f43f5e' : '#34d399',
        pressAlert ? 'crimson' : 'emerald',
        1.02,
      );

      // EV Supercharger Canopy (12 stalls + tiny isometric EVs)
      {
        const evSel = st.selectedId === 'LOAD-EV-01';
        const evAlert = st.point.evKw >= 950 && overload;
        const evAccent = evAlert ? '#f43f5e' : '#34d399';
        // Charging bay floor pad
        drawIsoBox(POS.ev.x, POS.ev.y, 2.0, 1.15, 0, 0.08, '#132030', '#0b1420', '#0f1b2b', evAccent);
        // 3 mini EV cars charging
        for (const ox of [-0.58, 0, 0.58]) {
          drawIsoBox(POS.ev.x + ox, POS.ev.y + 0.1, 0.34, 0.52, 0.08, 0.22, '#38bdf8', '#0284c7', '#0369a1', '#7dd3fc');
        }
        // Canopy roof pillars + glowing canopy top
        for (const px of [-0.82, 0.82]) {
          drawIsoBox(POS.ev.x + px, POS.ev.y - 0.35, 0.1, 0.1, 0.08, 0.68, '#64748b', '#475569', '#334155', evAccent);
        }
        drawIsoBox(POS.ev.x, POS.ev.y, 1.96, 1.05, 0.76, 0.1, '#1e293b', '#0f172a', '#162234', evSel ? '#ffffff' : evAccent);
        registerHit('LOAD-EV-01', POS.ev.x, POS.ev.y, 0.55, 54);
        drawLabelTag(
          POS.ev.x,
          POS.ev.y,
          1.15,
          'EV超充站 (12桩)',
          `${st.point.evKw} kW`,
          evAlert ? 'crimson' : 'emerald',
          evSel,
        );
      }

      // 9. Volumetric Convective Storm Clouds when Cloud-Drop Stress is active!
      if (isStorm) {
        ctx.save();
        const drift = Math.sin(t * 0.6) * 24;
        const clouds = [
          { x: w * 0.28 + drift, y: h * 0.16, r: 78 },
          { x: w * 0.37 + drift, y: h * 0.13, r: 92 },
          { x: w * 0.47 + drift, y: h * 0.17, r: 74 },
          { x: w * 0.58 - drift * 0.7, y: h * 0.14, r: 84 },
        ];
        for (const cl of clouds) {
          const cg = ctx.createRadialGradient(cl.x, cl.y, 10, cl.x, cl.y, cl.r);
          cg.addColorStop(0, 'rgba(30,41,59,0.88)');
          cg.addColorStop(0.6, 'rgba(15,23,42,0.58)');
          cg.addColorStop(1, 'rgba(15,23,42,0)');
          ctx.fillStyle = cg;
          ctx.beginPath();
          ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2);
          ctx.fill();
        }
        // Subtle cloud shadow over PV rooftops
        const [shX, shY] = iso(-1.2, -2.8, 0.9);
        const sg = ctx.createRadialGradient(shX, shY, 10, shX, shY, 155);
        sg.addColorStop(0, 'rgba(2,6,23,0.52)');
        sg.addColorStop(1, 'rgba(2,6,23,0)');
        ctx.fillStyle = sg;
        ctx.beginPath();
        ctx.ellipse(shX, shY, 165, 85, 0, 0, Math.PI * 2);
        ctx.fill();

        // Storm banner badge top-left inside canvas
        ctx.fillStyle = 'rgba(127,29,29,0.86)';
        ctx.strokeStyle = 'rgba(251,113,133,0.75)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(14, 14, 246, 30, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fecdd3';
        ctx.font = '700 12px -apple-system, "PingFang SC", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('⛈ 14:00 强对流云团过境 · 光伏骤降 -65%', 24, 33);
        ctx.restore();
      } else {
        ctx.save();
        ctx.fillStyle = 'rgba(6,38,34,0.84)';
        ctx.strokeStyle = 'rgba(52,211,153,0.5)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(14, 14, 210, 30, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#a7f3d0';
        ctx.font = '700 12px -apple-system, "PingFang SC", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`☀ 晴朗光照工况 · ${st.point.label} 实时孪生`, 24, 33);
        ctx.restore();
      }

      // Top-right mini legend inside canvas
      ctx.save();
      const lx = w - 210;
      ctx.fillStyle = 'rgba(7,15,24,0.82)';
      ctx.strokeStyle = 'rgba(148,163,184,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(lx, 14, 196, 30, 8);
      ctx.fill();
      ctx.stroke();
      ctx.font = '600 11px -apple-system, "PingFang SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fbbf24';
      ctx.fillText('● 光伏', lx + 12, 33);
      ctx.fillStyle = '#22d3ee';
      ctx.fillText('● 储能SoC', lx + 62, 33);
      ctx.fillStyle = overload ? '#f43f5e' : '#34d399';
      ctx.fillText(overload ? '● 超红线' : '● 需量绿区', lx + 128, 33);
      ctx.restore();

      hitsRef.current = newHits;
      ctx.restore();
      rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    for (const hit of hitsRef.current) {
      const dist = Math.hypot(x - hit.x, y - hit.y);
      if (dist <= hit.r) {
        onSelectEquipment(hit.id);
        return;
      }
    }
  };

  return (
    <div className={`iso-twin-wrap ${compact ? 'is-compact' : ''}`}>
      <canvas
        ref={canvasRef}
        className="iso-twin-canvas"
        onClick={handleClick}
        aria-label="2.5D 光储充微电网等距能源积木沙盘"
      />
    </div>
  );
}
