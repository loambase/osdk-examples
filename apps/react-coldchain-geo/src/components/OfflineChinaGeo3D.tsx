import { useEffect, useMemo, useRef, useState } from 'react';
import {
  loadChinaMapGeoJson,
  type ChinaMapDataset,
  type LngLat,
} from '../data/chinaGeo';
import {
  fmtWan,
  type ScHospitalDemandRow,
  type ScTransportRouteRow,
  type ScWarehouseRow,
  type SimulationOutcome,
} from '../types';

export type GeoCameraMode = 'national' | 'east_zoom' | 'reroute';

interface OfflineChinaGeo3DProps {
  warehouses: ScWarehouseRow[];
  routes: ScTransportRouteRow[];
  hospitals: ScHospitalDemandRow[];
  cameraMode: GeoCameraMode;
  focusedHubId: string;
  showIsochrone: boolean;
  rerouteStrength: number;
  wuhanFefoPct: number;
  nanjingDetourPct: number;
  outcome?: SimulationOutcome;
  compact?: boolean;
  onSelectHub?: (whId: string) => void;
  onCameraChange?: (mode: GeoCameraMode) => void;
  onToggleIsochrone?: () => void;
  onNextAct?: () => void;
}

interface CameraSpec {
  centerLng: number;
  centerLat: number;
  scale: number;
  tilt: number; // 0.50 .. 0.72 vertical squash for 3D perspective
  yawDeg: number; // subtle horizontal perspective rotation
}

const CAMERA_PRESETS: Record<GeoCameraMode, CameraSpec> = {
  national: {
    centerLng: 108.4,
    centerLat: 33.4,
    scale: 18.2,
    tilt: 0.62,
    yawDeg: -4.5,
  },
  east_zoom: {
    centerLng: 118.9,
    centerLat: 30.8,
    scale: 52.0,
    tilt: 0.58,
    yawDeg: -8.0,
  },
  reroute: {
    centerLng: 117.6,
    centerLat: 30.85,
    scale: 43.0,
    tilt: 0.56,
    yawDeg: -7.5,
  },
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function OfflineChinaGeo3D({
  warehouses,
  routes,
  hospitals,
  cameraMode,
  focusedHubId,
  showIsochrone,
  rerouteStrength,
  wuhanFefoPct,
  nanjingDetourPct,
  outcome,
  compact = false,
  onSelectHub,
  onCameraChange,
  onToggleIsochrone,
  onNextAct,
}: OfflineChinaGeo3DProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapDataRef = useRef<ChinaMapDataset | null>(null);
  const camRef = useRef<CameraSpec>({ ...CAMERA_PRESETS[cameraMode] });
  const targetCamRef = useRef<CameraSpec>({ ...CAMERA_PRESETS[cameraMode] });
  const [hoveredInfo, setHoveredInfo] = useState<{ title: string; detail: string; tone: string } | null>(null);
  const hitPointsRef = useRef<Array<{ x: number; y: number; r: number; whId?: string; title: string; detail: string; tone: string }>>([]);

  useEffect(() => {
    let cancelled = false;
    loadChinaMapGeoJson()
      .then((ds) => {
        if (!cancelled) mapDataRef.current = ds;
      })
      .catch(() => {
        // Leave mapDataRef null when asset unavailable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    targetCamRef.current = { ...CAMERA_PRESETS[cameraMode] };
  }, [cameraMode]);

  const whById = useMemo(() => {
    const m = new Map<string, ScWarehouseRow>();
    for (const w of warehouses) m.set(w.wh_id, w);
    return m;
  }, [warehouses]);

  const propsRef = useRef({
    warehouses,
    routes,
    hospitals,
    focusedHubId,
    showIsochrone,
    rerouteStrength,
    wuhanFefoPct,
    nanjingDetourPct,
    outcome,
    whById,
    cameraMode,
  });
  propsRef.current = {
    warehouses,
    routes,
    hospitals,
    focusedHubId,
    showIsochrone,
    rerouteStrength,
    wuhanFefoPct,
    nanjingDetourPct,
    outcome,
    whById,
    cameraMode,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const startTs = performance.now();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(260, Math.floor(rect.height));
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    resize();

    const render = (now: number) => {
      const t = Math.max(0, (now - startTs) / 1000);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = canvas.width / dpr;
      const H = canvas.height / dpr;
      const P = propsRef.current;

      // Smooth camera interpolation
      const cam = camRef.current;
      const tgt = targetCamRef.current;
      cam.centerLng = lerp(cam.centerLng, tgt.centerLng, 0.085);
      cam.centerLat = lerp(cam.centerLat, tgt.centerLat, 0.085);
      cam.scale = lerp(cam.scale, tgt.scale, 0.085);
      cam.tilt = lerp(cam.tilt, tgt.tilt, 0.085);
      cam.yawDeg = lerp(cam.yawDeg, tgt.yawDeg, 0.085);

      const scaleFactor = Math.min(W / 1180, H / 640);
      const effScale = cam.scale * Math.max(0.62, scaleFactor);
      const yawRad = (cam.yawDeg * Math.PI) / 180;
      const cosY = Math.cos(yawRad);
      const sinY = Math.sin(yawRad);

      // 3D perspective projector: (lng, lat, zPx) -> { x, y, persp }
      const project = (lng: number, lat: number, z = 0) => {
        const dx0 = (lng - cam.centerLng) * Math.cos((cam.centerLat * Math.PI) / 180) * 1.15;
        const dy0 = -(lat - cam.centerLat);
        const rx = dx0 * cosY - dy0 * sinY;
        const ry = dx0 * sinY + dy0 * cosY;
        // Perspective depth factor: south (higher ry) slightly closer to viewer
        const persp = 1 / (1 - ry * 0.0115);
        const sx = W * 0.51 + rx * effScale * persp;
        const sy = H * 0.54 + ry * effScale * cam.tilt * persp - z * persp;
        return { x: sx, y: sy, persp };
      };

      // Clear & deep arctic obsidian gradient background
      const bgGrad = ctx.createRadialGradient(W * 0.56, H * 0.45, 30, W * 0.5, H * 0.5, W * 0.85);
      bgGrad.addColorStop(0, '#091b2b');
      bgGrad.addColorStop(0.55, '#05101b');
      bgGrad.addColorStop(1, '#03080f');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, W, H);

      // 1. Subtle 3D perspective tactical graticule grid
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.07)';
      ctx.lineWidth = 1;
      for (let lng = 75; lng <= 135; lng += 5) {
        ctx.beginPath();
        for (let lat = 18; lat <= 54; lat += 2) {
          const pt = project(lng, lat, 0);
          if (lat === 18) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }
      for (let lat = 20; lat <= 52; lat += 4) {
        ctx.beginPath();
        for (let lng = 74; lng <= 136; lng += 2) {
          const pt = project(lng, lat, 0);
          if (lng === 74) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
      }
      ctx.restore();

      const drawPolygon = (pts: LngLat[], zOffset: number) => {
        ctx.beginPath();
        pts.forEach(([lng, lat], idx) => {
          const p = project(lng, lat, zOffset);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
      };

      // 2. 2.5D China Continental Extruded Slab (loaded dynamically from ./assets/china-map.geojson)
      const geo = mapDataRef.current;
      if (geo && geo.mainland.length > 0) {
        ctx.save();
        drawPolygon(geo.mainland, -16);
        ctx.fillStyle = 'rgba(2, 9, 18, 0.82)';
        ctx.fill();

        drawPolygon(geo.mainland, -7);
        ctx.fillStyle = 'rgba(14, 48, 72, 0.55)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.fill();
        ctx.stroke();

        // Main illuminated landmass
        drawPolygon(geo.mainland, 0);
        const landGrad = ctx.createLinearGradient(W * 0.2, H * 0.15, W * 0.85, H * 0.85);
        landGrad.addColorStop(0, '#0d2236');
        landGrad.addColorStop(0.55, '#0b1e30');
        landGrad.addColorStop(1, '#112a40');
        ctx.fillStyle = landGrad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.58)';
        ctx.lineWidth = 1.6;
        ctx.shadowColor = 'rgba(56, 189, 248, 0.35)';
        ctx.shadowBlur = 10;
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Islands from GeoJSON
        for (const island of geo.islands) {
          drawPolygon(island, -5);
          ctx.fillStyle = 'rgba(14, 48, 72, 0.45)';
          ctx.fill();
          drawPolygon(island, 0);
          ctx.fillStyle = '#0e253b';
          ctx.fill();
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.lineWidth = 1.3;
          ctx.stroke();
        }
        ctx.restore();

        // 3. Internal province borders + Yangtze & Yellow rivers
        ctx.save();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.16)';
        ctx.lineWidth = 1;
        for (const b of geo.provinces) {
          ctx.beginPath();
          b.points.forEach(([lng, lat], i) => {
            const p = project(lng, lat, 0.5);
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.stroke();
        }

        if (geo.yangtze.length > 0) {
          ctx.beginPath();
          geo.yangtze.forEach(([lng, lat], i) => {
            const p = project(lng, lat, 1);
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.32)';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        if (geo.yellow.length > 0) {
          ctx.beginPath();
          geo.yellow.forEach(([lng, lat], i) => {
            const p = project(lng, lat, 1);
            if (i === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.18)';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }

        if (P.cameraMode === 'national') {
          ctx.font = '600 11px "PingFang SC", "Hiragino Sans GB", sans-serif';
          ctx.fillStyle = 'rgba(148, 163, 184, 0.34)';
          ctx.textAlign = 'center';
          for (const r of geo.regionLabels) {
            const rp = project(r.pos[0], r.pos[1], 1);
            ctx.fillText(r.name, rp.x, rp.y);
          }
        }
        ctx.restore();
      }

      // 4. 2.5D 12h / 24h / 48h Cold-Chain Isochrone Coverage Rings
      const focusWh = P.whById.get(P.focusedHubId) || P.warehouses[0];
      if (P.showIsochrone && focusWh) {
        const isFaultHub = focusWh.wh_id === 'WH-SH-01' && P.rerouteStrength < 0.5;
        const ringColor = isFaultHub
          ? [244, 63, 94]
          : focusWh.wh_id === 'WH-WH-02'
            ? [245, 158, 11]
            : [52, 211, 153];
        const rings = [
          { label: '12h 极速冷链圈', degRadius: 2.1, alpha: 0.42 },
          { label: '24h 应急履约圈', degRadius: 4.3, alpha: 0.28 },
          { label: '48h 跨区协同圈', degRadius: 6.9, alpha: 0.17 },
        ];
        ctx.save();
        for (const ring of rings) {
          const pulse = 1 + 0.015 * Math.sin(t * 2.4 + ring.degRadius);
          const rad = ring.degRadius * pulse;
          ctx.beginPath();
          const steps = 64;
          for (let i = 0; i <= steps; i++) {
            const ang = (i / steps) * Math.PI * 2;
            const lng = focusWh.lng + Math.cos(ang) * rad * 1.15;
            const lat = focusWh.lat + Math.sin(ang) * rad * 0.92;
            const pt = project(lng, lat, 1.5);
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          }
          ctx.closePath();
          ctx.fillStyle = `rgba(${ringColor[0]}, ${ringColor[1]}, ${ringColor[2]}, ${ring.alpha * 0.16})`;
          ctx.fill();
          ctx.setLineDash([6, 4]);
          ctx.strokeStyle = `rgba(${ringColor[0]}, ${ringColor[1]}, ${ringColor[2]}, ${ring.alpha + 0.24})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.setLineDash([]);

          // Ring label at top-west rim
          const lblPt = project(focusWh.lng - rad * 0.78, focusWh.lat + rad * 0.65, 2);
          ctx.font = '700 10px "PingFang SC", "Hiragino Sans GB", sans-serif';
          ctx.fillStyle = `rgba(${ringColor[0]}, ${ringColor[1]}, ${ringColor[2]}, 0.92)`;
          ctx.textAlign = 'left';
          ctx.fillText(ring.label, lblPt.x, lblPt.y);
        }
        ctx.restore();
      }

      // 5. Crimson Swirling Typhoon Storm Front ("超强台风·海燕") over Yangtze Delta
      ctx.save();
      const tyAnchor: LngLat = geo?.typhoonEye ?? [122.35, 30.45];
      const tyPt = project(tyAnchor[0], tyAnchor[1], 14);
      const tyRadius = Math.max(44, effScale * 2.15);

      // Outer crimson danger halo
      const tyGrad = ctx.createRadialGradient(tyPt.x, tyPt.y, 4, tyPt.x, tyPt.y, tyRadius * 1.25);
      tyGrad.addColorStop(0, 'rgba(244, 63, 94, 0.52)');
      tyGrad.addColorStop(0.45, 'rgba(244, 63, 94, 0.22)');
      tyGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
      ctx.fillStyle = tyGrad;
      ctx.beginPath();
      ctx.ellipse(tyPt.x, tyPt.y, tyRadius * 1.35, tyRadius * 0.85, -0.18, 0, Math.PI * 2);
      ctx.fill();

      // Rotating 3-arm typhoon spiral bands
      for (let arm = 0; arm < 3; arm++) {
        ctx.beginPath();
        const baseAngle = -t * 1.45 + (arm * Math.PI * 2) / 3;
        for (let step = 0; step <= 28; step++) {
          const u = step / 28;
          const r = 6 + u * tyRadius;
          const ang = baseAngle + u * 2.9;
          const x = tyPt.x + Math.cos(ang) * r * 1.12;
          const y = tyPt.y + Math.sin(ang) * r * 0.68;
          if (step === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(253, 164, 175, 0.65)';
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      // Pulsing storm radar ring
      const stormWave = (t * 0.55) % 1;
      ctx.beginPath();
      ctx.ellipse(
        tyPt.x,
        tyPt.y,
        tyRadius * (0.35 + stormWave * 1.05),
        tyRadius * 0.62 * (0.35 + stormWave * 1.05),
        -0.12,
        0,
        Math.PI * 2,
      );
      ctx.strokeStyle = `rgba(244, 63, 94, ${(1 - stormWave) * 0.62})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Eye core + badge
      ctx.beginPath();
      ctx.arc(tyPt.x, tyPt.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#ffe4e6';
      ctx.fill();

      const badgeText = '台风“海燕”封路区';
      ctx.font = '700 11px "PingFang SC", "Hiragino Sans GB", sans-serif';
      const bw = ctx.measureText(badgeText).width + 16;
      const bx = tyPt.x + 16;
      const by = tyPt.y + 10;
      ctx.fillStyle = 'rgba(136, 19, 55, 0.88)';
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 22, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffe4e6';
      ctx.textAlign = 'left';
      ctx.fillText(badgeText, bx + 8, by + 15);
      ctx.restore();

      // 6. Animated 3D Parabolic ArcLayer Supply Routes
      const drawArc3D = (
        from: LngLat,
        to: LngLat,
        peakZ: number,
        strokeColor: string,
        glowColor: string,
        opts: { dashed?: boolean; width?: number; packets?: number; speed?: number; blocked?: boolean } = {},
      ) => {
        const samples = 32;
        const pts: Array<{ x: number; y: number }> = [];
        for (let i = 0; i <= samples; i++) {
          const u = i / samples;
          const lng = lerp(from[0], to[0], u);
          const lat = lerp(from[1], to[1], u);
          const z = 4 * peakZ * u * (1 - u) + 6;
          pts.push(project(lng, lat, z));
        }

        ctx.save();
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = opts.width ?? 2.2;
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 10;
        if (opts.dashed) {
          ctx.setLineDash([7, 6]);
          ctx.lineDashOffset = -t * 28;
        }
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.shadowBlur = 0;

        if (opts.blocked) {
          const mid = pts[Math.floor(samples / 2)]!;
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(mid.x, mid.y, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(mid.x - 3, mid.y - 3);
          ctx.lineTo(mid.x + 3, mid.y + 3);
          ctx.moveTo(mid.x + 3, mid.y - 3);
          ctx.lineTo(mid.x - 3, mid.y + 3);
          ctx.stroke();
        } else if ((opts.packets ?? 0) > 0) {
          const count = opts.packets ?? 2;
          const spd = opts.speed ?? 0.32;
          for (let k = 0; k < count; k++) {
            const u = (((t * spd + k / count) % 1) + 1) % 1;
            const idx = Math.max(0, Math.min(samples - 1, Math.floor(u * samples)));
            const frac = u * samples - idx;
            const p0 = pts[idx]!;
            const p1 = pts[Math.min(samples, idx + 1)]!;
            const px = lerp(p0.x, p1.x, frac);
            const py = lerp(p0.y, p1.y, frac);

            ctx.beginPath();
            ctx.arc(px, py, 3.8, 0, Math.PI * 2);
            ctx.fillStyle = '#ffffff';
            ctx.shadowColor = glowColor;
            ctx.shadowBlur = 12;
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }
        ctx.restore();
      };

      const shWh = P.whById.get('WH-SH-01');
      const whWh = P.whById.get('WH-WH-02');
      const njWh = P.whById.get('WH-NJ-03');
      const bjWh = P.whById.get('WH-BJ-04');
      const gzWh = P.whById.get('WH-GZ-05');
      const cdWh = P.whById.get('WH-CD-06');

      // National healthy trunk arcs (subtle cyan)
      if (bjWh && njWh) {
        drawArc3D([bjWh.lng, bjWh.lat], [njWh.lng, njWh.lat], 62, 'rgba(56, 189, 248, 0.35)', '#38bdf8', { width: 1.5, packets: 1, speed: 0.2 });
      }
      if (gzWh && whWh) {
        drawArc3D([gzWh.lng, gzWh.lat], [whWh.lng, whWh.lat], 58, 'rgba(56, 189, 248, 0.35)', '#38bdf8', { width: 1.5, packets: 1, speed: 0.22 });
      }
      if (cdWh && whWh) {
        drawArc3D([cdWh.lng, cdWh.lat], [whWh.lng, whWh.lat], 66, 'rgba(56, 189, 248, 0.32)', '#38bdf8', { width: 1.5, packets: 1, speed: 0.18 });
      }

      // Disrupted Shanghai outbound arcs (crimson broken dashed lines)
      const crisisRoutes = P.routes.filter((r) => r.period_date === '20261120');
      for (const rt of crisisRoutes) {
        if (rt.disruption_status === 'BLOCKED_TYPHOON' && shWh) {
          drawArc3D(
            [shWh.lng, shWh.lat],
            [rt.to_lng, rt.to_lat],
            38,
            'rgba(244, 63, 94, 0.82)',
            '#f43f5e',
            { dashed: true, width: 2.3, blocked: true },
          );
        }
      }

      // Live Reroute Emerald 3D Arcs (Wuhan FEFO -> Shanghai/Hangzhou/Ningbo, Nanjing Detour -> Suzhou/Hangzhou/Wuxi)
      const wuhanAlpha = Math.max(0, Math.min(1, P.wuhanFefoPct / 100));
      const nanjingAlpha = Math.max(0, Math.min(1, P.nanjingDetourPct / 100));
      const isUncertified = P.outcome && !P.outcome.guardrails.gspCompliant;
      const rescueStroke = isUncertified ? 'rgba(245, 158, 11, 0.88)' : 'rgba(52, 211, 153, 0.92)';
      const rescueGlow = isUncertified ? '#f59e0b' : '#34d399';

      if (whWh && wuhanAlpha > 0.05) {
        const wuhanTargets: Array<[LngLat, number]> = [
          [[121.45, 31.19], 74], // Shanghai Zhongshan / Ruijin
          [[120.18, 30.26], 64], // Hangzhou ZJU 1st/2nd
          [[121.54, 29.86], 70], // Ningbo
        ];
        for (const [toCoord, peak] of wuhanTargets) {
          drawArc3D(
            [whWh.lng, whWh.lat],
            toCoord,
            peak * (0.55 + 0.45 * wuhanAlpha),
            rescueStroke.replace('0.92', (0.35 + 0.6 * wuhanAlpha).toFixed(2)),
            rescueGlow,
            { width: 1.8 + 1.8 * wuhanAlpha, packets: wuhanAlpha > 0.5 ? 3 : 1, speed: 0.38 },
          );
        }
      }

      if (njWh && nanjingAlpha > 0.05) {
        const njTargets: Array<[LngLat, number]> = [
          [[120.62, 31.32], 42], // Suzhou
          [[120.32, 31.51], 34], // Wuxi
          [[120.18, 30.26], 46], // Hangzhou
          [[121.47, 31.21], 48], // Shanghai
        ];
        for (const [toCoord, peak] of njTargets) {
          drawArc3D(
            [njWh.lng, njWh.lat],
            toCoord,
            peak * (0.55 + 0.45 * nanjingAlpha),
            rescueStroke.replace('0.92', (0.35 + 0.6 * nanjingAlpha).toFixed(2)),
            rescueGlow,
            { width: 1.5 + 1.6 * nanjingAlpha, packets: nanjingAlpha > 0.4 ? 2 : 1, speed: 0.46 },
          );
        }
      }

      const nextHits: typeof hitPointsRef.current = [];

      // 7. 18 East-China Grade-3A Hospital Needles (sorted north-to-south for clean 3D painter order)
      const crisisHospitals = P.hospitals
        .filter((h) => h.period_date === '20261130')
        .sort((a, b) => b.lat - a.lat);

      for (const hosp of crisisHospitals) {
        const resShort =
          P.outcome && P.rerouteStrength > 0.02
            ? P.outcome.residualShortageByHospital[hosp.hospital_code] ?? hosp.shortage_qty
            : hosp.shortage_qty;
        const covered = resShort <= 80;
        const isP0 = hosp.priority_level === 'P0';
        const basePt = project(hosp.lng, hosp.lat, 2);
        const pinHeight = covered
          ? 12
          : isP0
            ? 24 + (resShort / 980) * 20
            : 14 + (resShort / 400) * 10;
        const topPt = project(hosp.lng, hosp.lat, pinHeight);

        const pinColor = covered ? '#34d399' : isP0 ? '#f43f5e' : '#f59e0b';

        ctx.save();
        // Base glow dot
        ctx.beginPath();
        ctx.arc(basePt.x, basePt.y, isP0 ? 3.4 : 2.3, 0, Math.PI * 2);
        ctx.fillStyle = pinColor;
        ctx.globalAlpha = 0.6;
        ctx.fill();
        ctx.globalAlpha = 1;

        // Vertical 3D needle
        ctx.beginPath();
        ctx.moveTo(basePt.x, basePt.y);
        ctx.lineTo(topPt.x, topPt.y);
        ctx.strokeStyle = pinColor;
        ctx.lineWidth = isP0 ? 2.4 : 1.5;
        ctx.stroke();

        // Top glowing sphere
        ctx.beginPath();
        ctx.arc(topPt.x, topPt.y, isP0 ? 4.2 : 2.8, 0, Math.PI * 2);
        ctx.fillStyle = covered ? '#a7f3d0' : isP0 ? '#ffe4e6' : '#fef3c7';
        ctx.shadowColor = pinColor;
        ctx.shadowBlur = isP0 ? 12 : 6;
        ctx.fill();
        ctx.shadowBlur = 0;

        // Pulsing distress ring on uncovered P0 hospitals
        if (isP0 && !covered) {
          const pWave = (t * 1.1 + hosp.lat) % 1;
          ctx.beginPath();
          ctx.ellipse(basePt.x, basePt.y, 4 + pWave * 14, (4 + pWave * 14) * 0.56, 0, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(244, 63, 94, ${(1 - pWave) * 0.75})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.restore();

        nextHits.push({
          x: topPt.x,
          y: topPt.y,
          r: 10,
          title: `${hosp.hospital_name} (${hosp.priority_level})`,
          detail: covered
            ? `已由应急冷链走廊覆盖 · 残余缺口 ${resShort} 支`
            : `剩余 ${hosp.stock_hours_left}h · 缺口 ${resShort} 支 · 违约敞口 ¥${fmtWan(hosp.penalty_risk_cny)}万`,
          tone: covered ? 'emerald' : isP0 ? 'crimson' : 'amber',
        });
      }

      // 8. 6 Regional Cold Hubs as 3D Extruded Prism Columns (north-to-south painter order)
      const sortedWhs = [...P.warehouses].sort((a, b) => b.lat - a.lat);
      for (const wh of sortedWhs) {
        const isSH = wh.wh_id === 'WH-SH-01';
        const isWH = wh.wh_id === 'WH-WH-02';
        const isNJ = wh.wh_id === 'WH-NJ-03';
        const isFocused = wh.wh_id === P.focusedHubId;

        const base = project(wh.lng, wh.lat, 2);
        const colH = Math.max(28, (wh.current_stock_value_cny / 13000000) * 68);
        const top = project(wh.lng, wh.lat, colH);
        const halfW = isFocused ? 11.5 : 9.2;
        const depthY = halfW * 0.52;

        const mainHex = isSH ? '#f43f5e' : isWH ? '#f59e0b' : isNJ ? '#38bdf8' : '#10b981';
        const lightHex = isSH ? '#fda4af' : isWH ? '#fcd34d' : isNJ ? '#7dd3fc' : '#6ee7b7';
        const darkHex = isSH ? '#9f1239' : isWH ? '#92400e' : isNJ ? '#075985' : '#065f46';

        ctx.save();
        // Base ripple ring
        const pulse = (t * 0.9 + wh.lng * 0.1) % 1;
        ctx.beginPath();
        ctx.ellipse(base.x, base.y, halfW * (1.2 + pulse * 1.4), depthY * (1.2 + pulse * 1.4), 0, 0, Math.PI * 2);
        ctx.strokeStyle = isSH
          ? `rgba(244, 63, 94, ${(1 - pulse) * 0.85})`
          : isWH
            ? `rgba(245, 158, 11, ${(1 - pulse) * 0.78})`
            : `rgba(56, 189, 248, ${(1 - pulse) * 0.55})`;
        ctx.lineWidth = isFocused ? 2.2 : 1.4;
        ctx.stroke();

        // 3D Isometric Prism: Left face
        ctx.beginPath();
        ctx.moveTo(base.x - halfW, base.y);
        ctx.lineTo(base.x, base.y + depthY);
        ctx.lineTo(top.x, top.y + depthY);
        ctx.lineTo(top.x - halfW, top.y);
        ctx.closePath();
        const leftG = ctx.createLinearGradient(0, top.y, 0, base.y);
        leftG.addColorStop(0, mainHex);
        leftG.addColorStop(1, darkHex);
        ctx.fillStyle = leftG;
        ctx.fill();

        // Right face (shaded)
        ctx.beginPath();
        ctx.moveTo(base.x + halfW, base.y);
        ctx.lineTo(base.x, base.y + depthY);
        ctx.lineTo(top.x, top.y + depthY);
        ctx.lineTo(top.x + halfW, top.y);
        ctx.closePath();
        ctx.fillStyle = darkHex;
        ctx.fill();

        // Near-expiry glowing amber crown segment on Wuhan column
        if (isWH && wh.near_expiry_value_cny > 0) {
          const digestedFrac = Math.min(1, P.wuhanFefoPct / 100) * 0.62;
          const capRatio = Math.max(0.14, 0.38 * (1 - digestedFrac));
          const midPt = project(wh.lng, wh.lat, colH * (1 - capRatio));
          ctx.beginPath();
          ctx.moveTo(midPt.x - halfW, midPt.y);
          ctx.lineTo(midPt.x, midPt.y + depthY);
          ctx.lineTo(top.x, top.y + depthY);
          ctx.lineTo(top.x - halfW, top.y);
          ctx.closePath();
          ctx.fillStyle = '#fbbf24';
          ctx.fill();
        }

        // Top glowing diamond cap
        ctx.beginPath();
        ctx.moveTo(top.x, top.y - depthY);
        ctx.lineTo(top.x + halfW, top.y);
        ctx.lineTo(top.x, top.y + depthY);
        ctx.lineTo(top.x - halfW, top.y);
        ctx.closePath();
        ctx.fillStyle = lightHex;
        ctx.shadowColor = mainHex;
        ctx.shadowBlur = isFocused ? 18 : 10;
        ctx.fill();
        ctx.shadowBlur = 0;

        // Crisp tactical floating callout label
        const label = isSH
          ? `上海中心库 · ${wh.current_temp_c}°C 冷机故障`
          : isWH
            ? `武汉冷库 · ¥${fmtWan(wh.near_expiry_value_cny)}万近效期`
            : isNJ
              ? `南京副仓 · 绕行枢纽`
              : `${wh.city}冷库`;

        ctx.font = `700 ${isSH || isWH || isNJ ? 11.5 : 10.5}px "PingFang SC", "Hiragino Sans GB", sans-serif`;
        const tw = ctx.measureText(label).width + 14;
        const lx = isSH
          ? top.x + 14
          : isNJ
            ? top.x - tw - 12
            : isWH
              ? top.x - tw - 12
              : top.x - tw * 0.5;
        const ly = isSH
          ? top.y - 34
          : isNJ
            ? top.y - 30
            : top.y - 24;

        ctx.fillStyle = isSH
          ? 'rgba(136, 19, 55, 0.9)'
          : isWH
            ? 'rgba(120, 53, 15, 0.9)'
            : isNJ
              ? 'rgba(7, 89, 133, 0.9)'
              : 'rgba(8, 22, 36, 0.82)';
        ctx.strokeStyle = mainHex;
        ctx.lineWidth = isFocused ? 1.5 : 1;
        ctx.beginPath();
        ctx.roundRect(lx, ly, tw, 21, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.textAlign = 'left';
        ctx.fillText(label, lx + 7, ly + 14.5);
        ctx.restore();

        nextHits.push({
          x: top.x,
          y: top.y,
          r: 22,
          whId: wh.wh_id,
          title: `${wh.wh_name} (${wh.wh_id})`,
          detail: `实时温度 ${wh.current_temp_c}°C · 在库 ¥${fmtWan(wh.current_stock_value_cny)}万 · 近效期 ¥${fmtWan(wh.near_expiry_value_cny)}万`,
          tone: isSH ? 'crimson' : isWH ? 'amber' : 'emerald',
        });
      }

      hitPointsRef.current = nextHits;
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handlePointerMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const hit = hitPointsRef.current.find((p) => Math.hypot(p.x - mx, p.y - my) <= p.r);
    setHoveredInfo(hit ? { title: hit.title, detail: hit.detail, tone: hit.tone } : null);
  };

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!onSelectHub) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const hit = hitPointsRef.current.find((p) => p.whId && Math.hypot(p.x - mx, p.y - my) <= p.r);
    if (hit?.whId) onSelectHub(hit.whId);
  };

  return (
    <div className={`geo3d-panel ${compact ? 'is-compact' : ''}`}>
      <canvas
        ref={canvasRef}
        className="geo3d-canvas"
        onMouseMove={handlePointerMove}
        onMouseLeave={() => setHoveredInfo(null)}
        onClick={handleClick}
      />

      {/* Top-Left Tactical Camera & Isochrone Toolbar */}
      <div className="geo-hud-top">
        <div className="geo-hud-pill-group">
          <span className="geo-hud-badge">OFFLINE 3D GEO ENGINE · ZERO CDN</span>
          {onCameraChange && (
            <>
              <button
                className={`geo-chip ${cameraMode === 'national' ? 'is-active' : ''}`}
                onClick={() => onCameraChange('national')}
              >
                全国 6 仓全景
              </button>
              <button
                className={`geo-chip ${cameraMode === 'east_zoom' ? 'is-active' : ''}`}
                onClick={() => onCameraChange('east_zoom')}
              >
                长三角台风聚焦
              </button>
              <button
                className={`geo-chip ${cameraMode === 'reroute' ? 'is-active' : ''}`}
                onClick={() => onCameraChange('reroute')}
              >
                武汉-华东救援走廊
              </button>
            </>
          )}
          {onToggleIsochrone && (
            <button
              className={`geo-chip ${showIsochrone ? 'is-cyan' : ''}`}
              onClick={onToggleIsochrone}
            >
              {showIsochrone ? '◎ 2.5D 等时圈 ON' : '○ 2.5D 等时圈 OFF'}
            </button>
          )}
        </div>

        {onNextAct && !compact && (
          <button className="btn-primary-sm" onClick={onNextAct}>
            穿透 GSP 与效期沙漏 →
          </button>
        )}
      </div>

      {/* Hover Tooltip */}
      {hoveredInfo && (
        <div className={`geo-hover-card tone-${hoveredInfo.tone}`}>
          <strong>{hoveredInfo.title}</strong>
          <span>{hoveredInfo.detail}</span>
        </div>
      )}

      {/* Bottom-Left Compact Legend & Hub Quick Focus */}
      <div className="geo-hud-bottom">
        <div className="geo-legend">
          <span className="leg-item"><i className="dot dot-crimson" />冷机故障/封路断链</span>
          <span className="leg-item"><i className="dot dot-amber" />武汉 ¥420万 近效期</span>
          <span className="leg-item"><i className="dot dot-emerald" />GSP 绿色替代航线</span>
          <span className="leg-item"><i className="dot dot-cyan" />2.5D 12h/24h/48h 等时圈</span>
        </div>
        {onSelectHub && !compact && (
          <div className="hub-focus-bar">
            {(['WH-SH-01', 'WH-WH-02', 'WH-NJ-03'] as const).map((id) => {
              const label = id === 'WH-SH-01' ? '聚焦上海库' : id === 'WH-WH-02' ? '聚焦武汉库' : '聚焦南京副仓';
              return (
                <button
                  key={id}
                  className={`geo-chip ${focusedHubId === id ? 'is-active' : ''}`}
                  onClick={() => onSelectHub(id)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
