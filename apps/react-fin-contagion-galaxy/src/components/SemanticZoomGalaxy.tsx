import { useEffect, useMemo, useRef, useState } from 'react';
import { formatMaskedValue } from '@loambase/osdk-react';
import {
  fmtWan,
  fmtYiOrWan,
  type FinCollateralRow,
  type FinCommercialBillRow,
  type FinCreditFacilityRow,
  type FinEntityRow,
  type FinGuaranteeRow,
  type FinPersonRow,
} from '../types';

interface SemanticZoomGalaxyProps {
  entities: FinEntityRow[];
  persons: FinPersonRow[];
  personMaskedProps: Record<string, string>;
  facilitiesNov: FinCreditFacilityRow[];
  guaranteesNov: FinGuaranteeRow[];
  billsNov: FinCommercialBillRow[];
  collateralsNov: FinCollateralRow[];
  zoomLevel: number;
  onZoomLevelChange: (z: number) => void;
  selectedEntityId: string;
  onSelectEntity: (id: string) => void;
  clsSimulateMasked: boolean;
  onOpenObject360: (objName: string, pk: string) => void;
  onNextAct: () => void;
}

interface ScreenNode {
  id: string;
  sx: number;
  sy: number;
  r: number;
  entity: FinEntityRow;
}

const ROLE_LABEL: Record<string, string> = {
  CORE_TRADER: '违约核心贸易商',
  SHELL_SPV: '隐形壳公司 SPV',
  UPSTREAM_MFG: '上游核心制造厂',
  LOGISTICS_NODE: '下游物流/仓单',
  CLUSTER_PEER: '同业健康集群',
};

const CLUSTER_META: Array<{
  code: string;
  name: string;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  color: string;
  exposure: string;
  risk: string;
}> = [
  { code: 'EAST_COMMODITY', name: '华东大宗贸易簇', cx: 0, cy: 0, rx: 390, ry: 280, color: '#f43f5e', exposure: '¥2.45 亿 (14家)', risk: 'CRITICAL · 互保穿透' },
  { code: 'YANGTZE_AUTO', name: '长三角新能源车簇', cx: -600, cy: -240, rx: 140, ry: 105, color: '#10b981', exposure: '¥0.70 亿', risk: 'AAA · 健康' },
  { code: 'SOUTH_ELECTRONICS', name: '华南消费电子簇', cx: 600, cy: -215, rx: 140, ry: 105, color: '#38bdf8', exposure: '¥0.60 亿', risk: 'AA · 健康' },
  { code: 'NORTH_STEEL', name: '华北特种钢簇', cx: 585, cy: 220, rx: 145, ry: 105, color: '#f59e0b', exposure: '¥0.82 亿', risk: 'AAA · 健康' },
];

export function SemanticZoomGalaxy({
  entities,
  persons,
  personMaskedProps,
  facilitiesNov,
  guaranteesNov,
  billsNov,
  collateralsNov,
  zoomLevel,
  onZoomLevelChange,
  selectedEntityId,
  onSelectEntity,
  clsSimulateMasked,
  onOpenObject360,
  onNextAct,
}: SemanticZoomGalaxyProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenNodesRef = useRef<ScreenNode[]>([]);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const dragRef = useRef<{ active: boolean; sx: number; sy: number; ox: number; oy: number }>({
    active: false,
    sx: 0,
    sy: 0,
    ox: 0,
    oy: 0,
  });

  const zoomTier: 'macro' | 'meso' | 'micro' =
    zoomLevel < 1.0 ? 'macro' : zoomLevel < 1.85 ? 'meso' : 'micro';

  const facMap = useMemo(() => {
    const m = new Map<string, FinCreditFacilityRow>();
    for (const f of facilitiesNov) m.set(f.entity_id, f);
    return m;
  }, [facilitiesNov]);

  const billByEndorsee = useMemo(() => {
    const m = new Map<string, FinCommercialBillRow[]>();
    for (const b of billsNov) {
      const list = m.get(b.endorsee_entity_id) || [];
      list.push(b);
      m.set(b.endorsee_entity_id, list);
    }
    return m;
  }, [billsNov]);

  const collByEntity = useMemo(() => {
    const m = new Map<string, FinCollateralRow>();
    for (const c of collateralsNov) m.set(c.entity_id, c);
    return m;
  }, [collateralsNov]);

  const selectedEntity = useMemo(
    () => entities.find((e) => e.entity_id === selectedEntityId) ?? entities[0],
    [entities, selectedEntityId],
  );

  const selectedPerson = useMemo(() => {
    const pid = selectedEntity?.controller_person_id || 'FIN-PER-01';
    return persons.find((p) => p.person_id === pid) ?? persons[0];
  }, [persons, selectedEntity]);

  const selectedFacility = selectedEntity ? facMap.get(selectedEntity.entity_id) : undefined;
  const selectedColl = selectedEntity ? collByEntity.get(selectedEntity.entity_id) : undefined;
  const selectedBills = selectedEntity ? billByEndorsee.get(selectedEntity.entity_id) || [] : [];

  // Effective CLS projected row + maskedProperties (matches real WS_MEMBER AccessPolicy '***' payload)
  const effectiveMaskedProps = useMemo(() => {
    if (!clsSimulateMasked) return personMaskedProps;
    return {
      ...personMaskedProps,
      id_card_no: 'CLS_MASKED',
      mobile_phone: 'CLS_MASKED',
      personal_bank_acct: 'CLS_MASKED',
      home_address: 'CLS_MASKED',
    };
  }, [clsSimulateMasked, personMaskedProps]);

  const projectedPerson = useMemo(() => {
    if (!selectedPerson) return undefined;
    if (!clsSimulateMasked) return selectedPerson;
    return {
      ...selectedPerson,
      id_card_no: '***',
      mobile_phone: '***',
      personal_bank_acct: '***',
      home_address: '***',
    };
  }, [selectedPerson, clsSimulateMasked]);

  // High-DPI animated Canvas galaxy renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastDraw = 0;
    const stars = Array.from({ length: 110 }, (_, i) => ({
      x: ((i * 197.3) % 1000) / 1000,
      y: ((i * 353.7) % 1000) / 1000,
      r: (i % 3 === 0 ? 1.4 : 0.8),
      phase: i * 0.7,
    }));

    const entMap = new Map<string, FinEntityRow>();
    for (const e of entities) entMap.set(e.entity_id, e);

    const render = (now: number) => {
      if (now - lastDraw < 33) {
        rafId = window.requestAnimationFrame(render);
        return;
      }
      lastDraw = now;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.round(rect.width));
      const h = Math.max(320, Math.round(rect.height));
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const t = now * 0.001;

      // 1. Deep obsidian cosmic background
      const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      bg.addColorStop(0, '#0c1226');
      bg.addColorStop(0.55, '#060917');
      bg.addColorStop(1, '#03050d');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle starfield dust
      for (const s of stars) {
        const a = 0.16 + 0.18 * Math.sin(t * 1.4 + s.phase);
        ctx.fillStyle = `rgba(196, 181, 253, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Coordinate transform (world -> screen)
      const baseScale = Math.min(w / 1080, h / 650) * zoomLevel;
      const cx0 = w * 0.5 + pan.x;
      const cy0 = h * 0.52 + pan.y;
      const toScreen = (wx: number, wy: number) => ({
        x: cx0 + wx * baseScale,
        y: cy0 + wy * baseScale,
      });

      // Subtle orbital reference rings around ENT-TRADE-09
      const origin = toScreen(0, 0);
      for (const rad of [170, 305, 420]) {
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.09)';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, rad * baseScale, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 2. Macro Nebulae (4 industry clusters)
      for (const cl of CLUSTER_META) {
        const p = toScreen(cl.cx, cl.cy);
        const rx = cl.rx * baseScale;
        const ry = cl.ry * baseScale;
        const isEast = cl.code === 'EAST_COMMODITY';
        const alpha = zoomLevel < 1.1 ? (isEast ? 0.18 : 0.14) : isEast ? 0.1 : 0.04;

        ctx.save();
        const grad = ctx.createRadialGradient(p.x, p.y, 12, p.x, p.y, Math.max(rx, ry));
        grad.addColorStop(0, `${cl.color}${Math.round(alpha * 255).toString(16).padStart(2, '0')}`);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();

        if (zoomLevel < 1.25 || isEast) {
          ctx.strokeStyle = isEast ? 'rgba(244, 63, 94, 0.32)' : `${cl.color}40`;
          ctx.lineWidth = isEast ? 1.5 : 1;
          ctx.setLineDash(isEast ? [8, 5] : [3, 6]);
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.setLineDash([]);
          ctx.font = `700 ${zoomLevel < 1.0 ? 13 : 11}px -apple-system, "PingFang SC", sans-serif`;
          ctx.fillStyle = isEast ? '#fda4af' : '#cbd5e1';
          ctx.textAlign = 'center';
          ctx.fillText(cl.name, p.x, p.y - ry * 0.98 - 8);
          if (zoomLevel < 1.05) {
            ctx.font = '600 10px ui-monospace, monospace';
            ctx.fillStyle = isEast ? '#fb7185' : '#94a3b8';
            ctx.fillText(`${cl.exposure} · ${cl.risk}`, p.x, p.y - ry * 0.98 + 8);
          }
        }
        ctx.restore();
      }

      // 3. Hidden Shared Controller Halo & Violet Triangle Guarantee Loop (visible prominently in Meso & Micro)
      const s1 = entMap.get('ENT-SHELL-01');
      const s2 = entMap.get('ENT-SHELL-02');
      const s3 = entMap.get('ENT-SHELL-03');
      if (s1 && s2 && s3) {
        const p1 = toScreen(s1.galaxy_x, s1.galaxy_y);
        const p2 = toScreen(s2.galaxy_x, s2.galaxy_y);
        const p3 = toScreen(s3.galaxy_x, s3.galaxy_y);
        const pulse = 0.55 + 0.45 * Math.sin(t * 3.4);

        // Glowing violet triangle fill
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fillStyle = `rgba(168, 85, 247, ${(0.08 + 0.09 * pulse).toFixed(3)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(192, 132, 252, ${(0.55 + 0.4 * pulse).toFixed(3)})`;
        ctx.lineWidth = zoomLevel >= 1.0 ? 2.8 : 1.6;
        ctx.shadowColor = '#a855f7';
        ctx.shadowBlur = 16 * pulse;
        ctx.stroke();
        ctx.restore();

        // Center badge inside the triangle loop (Hidden Controller + 8.2x Multiplier)
        if (zoomLevel >= 0.95) {
          const tx = (p1.x + p2.x + p3.x) / 3;
          const ty = (p1.y + p2.y + p3.y) / 3;
          ctx.save();
          ctx.fillStyle = 'rgba(24, 11, 46, 0.92)';
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.85)';
          ctx.lineWidth = 1.4;
          const bw = 152;
          const bh = 44;
          ctx.beginPath();
          ctx.roundRect(tx - bw / 2, ty - bh / 2, bw, bh, 10);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#e9d5ff';
          ctx.font = '700 11px -apple-system, "PingFang SC", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('⚡ 隐形三角交叉互保环', tx, ty - 4);
          ctx.fillStyle = '#c084fc';
          ctx.font = '700 10px ui-monospace, monospace';
          ctx.fillText('共控人:赵振宇 · 放大 8.2×', tx, ty + 12);
          ctx.restore();
        }
      }

      // 4. Draw Edges: Guarantee edges (violet/crimson) + Commercial Bill edges (amber) + Equity edges (slate)
      for (const g of guaranteesNov) {
        const a = entMap.get(g.guarantor_entity_id);
        const b = entMap.get(g.guaranteed_entity_id);
        if (!a || !b) continue;
        const pa = toScreen(a.galaxy_x, a.galaxy_y);
        const pb = toScreen(b.galaxy_x, b.galaxy_y);
        const isCircle = g.is_circle_edge === 1;

        ctx.save();
        ctx.strokeStyle = isCircle ? 'rgba(192, 132, 252, 0.85)' : 'rgba(244, 63, 94, 0.55)';
        ctx.lineWidth = isCircle ? 2.6 : 1.5;
        if (!isCircle) ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();

        // Moving energy particle along edge
        const prog = (t * (isCircle ? 0.55 : 0.35) + g.guarantee_amt * 0.001) % 1;
        const px = pa.x + (pb.x - pa.x) * prog;
        const py = pa.y + (pb.y - pa.y) * prog;
        ctx.setLineDash([]);
        ctx.fillStyle = isCircle ? '#e879f9' : '#fb7185';
        ctx.shadowColor = isCircle ? '#c084fc' : '#f43f5e';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(px, py, isCircle ? 3.5 : 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Meso/Micro edge amount label
        if (zoomLevel >= 1.35) {
          const mx = (pa.x + pb.x) / 2;
          const my = (pa.y + pb.y) / 2;
          ctx.shadowBlur = 0;
          ctx.fillStyle = 'rgba(11, 16, 30, 0.86)';
          ctx.fillRect(mx - 36, my - 9, 72, 16);
          ctx.fillStyle = isCircle ? '#e9d5ff' : '#fda4af';
          ctx.font = '600 9.5px ui-monospace, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`保 ¥${fmtWan(g.guarantee_amt)}万`, mx, my + 3);
        }
        ctx.restore();
      }

      // Commercial Bill endorsement edges (amber dashed)
      for (const bill of billsNov) {
        const a = entMap.get(bill.drawer_entity_id);
        const b = entMap.get(bill.endorsee_entity_id);
        if (!a || !b) continue;
        const pa = toScreen(a.galaxy_x, a.galaxy_y);
        const pb = toScreen(b.galaxy_x, b.galaxy_y);
        ctx.save();
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.52)';
        ctx.lineWidth = 1.4;
        ctx.setLineDash([4, 5]);
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();

        const prog = (t * 0.28 + bill.bill_amt * 0.002) % 1;
        ctx.setLineDash([]);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(pa.x + (pb.x - pa.x) * prog, pa.y + (pb.y - pa.y) * prog, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Parent equity edges
      for (const e of entities) {
        if (!e.parent_entity_id) continue;
        const parent = entMap.get(e.parent_entity_id);
        if (!parent) continue;
        const pa = toScreen(parent.galaxy_x, parent.galaxy_y);
        const pb = toScreen(e.galaxy_x, e.galaxy_y);
        ctx.save();
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
        ctx.restore();
      }

      // 5. Draw Entity Star Nodes
      const hitList: ScreenNode[] = [];
      for (const e of entities) {
        const p = toScreen(e.galaxy_x, e.galaxy_y);
        const isCore = e.entity_id === 'ENT-TRADE-09';
        const isShell = e.entity_role === 'SHELL_SPV';
        const isMfg = e.entity_role === 'UPSTREAM_MFG';
        const isPeer = e.entity_role === 'CLUSTER_PEER';
        const isSelected = e.entity_id === selectedEntityId;
        const isHovered = e.entity_id === hoveredId;

        const baseR = isCore ? 19 : isShell ? 14 : isMfg ? 12 : isPeer ? 11 : 10;
        const r = baseR * Math.max(0.75, Math.min(1.38, zoomLevel * 0.85));

        const nodeColor = isCore
          ? '#f43f5e'
          : isShell
            ? '#a855f7'
            : isMfg
              ? '#f59e0b'
              : isPeer
                ? '#10b981'
                : '#38bdf8';

        // Crimson blast wave ring on ENT-TRADE-09
        if (isCore) {
          const wave = (t * 0.8) % 1;
          ctx.save();
          ctx.strokeStyle = `rgba(244, 63, 94, ${(1 - wave) * 0.72})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r + wave * 42 * Math.min(1.4, zoomLevel), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Glow halo
        ctx.save();
        const glow = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 2.5);
        glow.addColorStop(0, `${nodeColor}66`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 2.5, 0, Math.PI * 2);
        ctx.fill();

        // Node body
        ctx.fillStyle = '#070b18';
        ctx.strokeStyle = isSelected || isHovered ? '#ffffff' : nodeColor;
        ctx.lineWidth = isSelected ? 3.2 : isCore ? 2.6 : 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Inner core dot
        ctx.fillStyle = nodeColor;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.48, 0, Math.PI * 2);
        ctx.fill();

        // Semantic Zoom Labels
        const shortName = e.entity_name
          .replace(/（.*?）/g, '')
          .replace(/(有限公司|股份有限公司|集团|公司)$/g, '')
          .slice(0, 7);

        const showLabel = isCore || isShell || isSelected || isHovered || zoomLevel >= 0.95;
        if (showLabel) {
          ctx.font = `${isCore || isSelected ? '700' : '600'} ${isCore ? 12 : 10.5}px -apple-system, "PingFang SC", sans-serif`;
          ctx.fillStyle = isSelected ? '#ffffff' : isCore ? '#ffe4e6' : isShell ? '#f3e8ff' : '#e2e8f0';
          ctx.textAlign = 'center';
          ctx.fillText(shortName, p.x, p.y + r + 14);
        }

        // Micro Semantic Zoom: Credit Facility / Unused Limit / Collateral Gauge Card right under each East entity!
        if (zoomLevel >= 1.85 && !isPeer) {
          const fac = facMap.get(e.entity_id);
          if (fac) {
            const cardW = 126;
            const cardH = 38;
            const cx = p.x - cardW / 2;
            const cy = p.y + r + 19;
            ctx.fillStyle = 'rgba(7, 11, 24, 0.92)';
            ctx.strokeStyle = `${nodeColor}88`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(cx, cy, cardW, cardH, 6);
            ctx.fill();
            ctx.stroke();

            ctx.font = '600 9.5px ui-monospace, monospace';
            ctx.fillStyle = '#cbd5e1';
            ctx.textAlign = 'left';
            ctx.fillText(`敞口 ¥${fmtWan(fac.penetrated_exposure_amt)}万`, cx + 6, cy + 13);
            ctx.fillStyle = fac.unused_limit_amt > 0 ? '#c084fc' : '#fbbf24';
            ctx.fillText(
              fac.unused_limit_amt > 0
                ? `未用 ¥${fmtWan(fac.unused_limit_amt)}万`
                : `押覆 ${fac.collateral_coverage_pct}%`,
              cx + 6,
              cy + 27,
            );

            // Mini collateral coverage progress bar
            const barW = 42;
            ctx.fillStyle = 'rgba(148,163,184,0.2)';
            ctx.fillRect(cx + cardW - barW - 6, cy + 21, barW, 5);
            ctx.fillStyle = fac.collateral_coverage_pct < 45 ? '#f43f5e' : '#10b981';
            ctx.fillRect(
              cx + cardW - barW - 6,
              cy + 21,
              barW * Math.min(1, fac.collateral_coverage_pct / 100),
              5,
            );
          }
        }

        ctx.restore();
        hitList.push({ id: e.entity_id, sx: p.x, sy: p.y, r: Math.max(r + 6, 16), entity: e });
      }
      screenNodesRef.current = hitList;
      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [entities, guaranteesNov, billsNov, facMap, zoomLevel, pan, selectedEntityId, hoveredId]);

  const findHit = (clientX: number, clientY: number): ScreenNode | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (let i = screenNodesRef.current.length - 1; i >= 0; i--) {
      const n = screenNodesRef.current[i]!;
      const dx = x - n.sx;
      const dy = y - n.sy;
      if (dx * dx + dy * dy <= n.r * n.r) return n;
    }
    return null;
  };

  return (
    <div className="act-grid act1-grid">
      <section className="glass-card galaxy-stage-card">
        <div className="card-head compact-head">
          <div>
            <span className="eyebrow">ACT 01 · SEMANTIC ZOOM CONTAGION GALAXY · CANVAS 2D</span>
            <h2>担保链星系穿透沙盘（宏观 4 大星云 → 中观三角互保环 → 微观授信/商票/押品）</h2>
          </div>
          <div className="zoom-pill-group" role="group" aria-label="语义缩放层级">
            <button
              className={`zoom-pill ${zoomTier === 'macro' ? 'is-active' : ''}`}
              onClick={() => {
                setPan({ x: 0, y: 0 });
                onZoomLevelChange(0.75);
              }}
            >
              宏观星云 0.75×
            </button>
            <button
              className={`zoom-pill ${zoomTier === 'meso' ? 'is-active' : ''}`}
              onClick={() => {
                setPan({ x: 0, y: 18 });
                onZoomLevelChange(1.45);
              }}
            >
              中观互保环 1.45×
            </button>
            <button
              className={`zoom-pill ${zoomTier === 'micro' ? 'is-active' : ''}`}
              onClick={() => {
                setPan({ x: 0, y: 30 });
                onZoomLevelChange(2.15);
              }}
            >
              微观授信 2.15×
            </button>
          </div>
        </div>

        <div className="galaxy-canvas-wrap">
          <canvas
            ref={canvasRef}
            className="galaxy-canvas"
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY > 0 ? -0.15 : 0.15;
              onZoomLevelChange(Math.max(0.55, Math.min(2.6, Number((zoomLevel + delta).toFixed(2)))));
            }}
            onMouseDown={(e) => {
              dragRef.current = { active: true, sx: e.clientX, sy: e.clientY, ox: pan.x, oy: pan.y };
            }}
            onMouseMove={(e) => {
              if (dragRef.current.active) {
                setPan({
                  x: dragRef.current.ox + (e.clientX - dragRef.current.sx),
                  y: dragRef.current.oy + (e.clientY - dragRef.current.sy),
                });
                return;
              }
              const hit = findHit(e.clientX, e.clientY);
              setHoveredId(hit ? hit.id : null);
            }}
            onMouseUp={(e) => {
              const moved = Math.hypot(e.clientX - dragRef.current.sx, e.clientY - dragRef.current.sy);
              dragRef.current.active = false;
              if (moved < 5) {
                const hit = findHit(e.clientX, e.clientY);
                if (hit) onSelectEntity(hit.id);
              }
            }}
            onMouseLeave={() => {
              dragRef.current.active = false;
              setHoveredId(null);
            }}
          />

          <div className="galaxy-overlay-badges">
            <span className="legend-dot dot-crimson">违约源 ENT-TRADE-09</span>
            <span className="legend-dot dot-violet">三角互保壳公司 SPV</span>
            <span className="legend-dot dot-amber">持票上游制造厂</span>
            <span className="legend-dot dot-cyan">二层物流/仓单</span>
            <span className="legend-dot dot-emerald">健康同业集群</span>
          </div>

          <div className="galaxy-zoom-hud">
            <span>语义缩放</span>
            <strong>{zoomLevel.toFixed(2)}×</strong>
            <span className="tier-chip">
              {zoomTier === 'macro' ? 'MACRO 集群态势' : zoomTier === 'meso' ? 'MESO 三角互保环' : 'MICRO 授信/押品明细'}
            </span>
          </div>
        </div>
      </section>

      <aside className="side-stack">
        <div className="glass-card exposure-shock-card">
          <div className="kpi-alert-top">
            <span className="pill-violet">4 跳图谱穿透警报 · 8.17× 隐形放大</span>
            <span className="mono-dim">EAST_COMMODITY</span>
          </div>
          <div className="exposure-compare">
            <div className="exp-box">
              <span>传统报表账面直贷</span>
              <strong className="val-amber">¥3,000 万</strong>
              <small>仅 ENT-TRADE-09 单户</small>
            </div>
            <div className="exp-arrow">→</div>
            <div className="exp-box exp-box-danger">
              <span>穿透关联真实总敞口</span>
              <strong className="val-crimson">¥2.45 亿</strong>
              <small>3 壳公司互保环 + 14 家主体</small>
            </div>
          </div>
        </div>

        {selectedEntity && (
          <div className="glass-card inspector-card">
            <div className="card-subhead">
              <span>选中主体穿透情报</span>
              <button
                className="tiny-link-btn"
                onClick={() => onOpenObject360('FinEntity', selectedEntity.entity_id)}
              >
                打开对象 360 ↗
              </button>
            </div>
            <div className="entity-title-row">
              <div>
                <div className="entity-name">{selectedEntity.entity_name}</div>
                <div className="entity-meta">
                  {selectedEntity.entity_id} · {ROLE_LABEL[selectedEntity.entity_role] || selectedEntity.entity_role} · 评级 {selectedEntity.credit_rating}
                </div>
              </div>
              <span className={`risk-pill sev-${selectedEntity.risk_status.toLowerCase()}`}>
                {selectedEntity.risk_status === 'DEFAULTED'
                  ? '已爆雷'
                  : selectedEntity.risk_status === 'CONTAGION_HIGH'
                    ? '高危传染'
                    : selectedEntity.risk_status === 'WATCH'
                      ? '关注波及'
                      : '健康'}
              </span>
            </div>

            <div className="metric-pair-grid">
              <div className="mini-stat">
                <span className="mini-label">关联授信敞口</span>
                <strong className="mini-val val-amber">
                  {fmtYiOrWan(selectedFacility?.penetrated_exposure_amt ?? selectedEntity.penetrated_exposure_amt)}
                </strong>
                <span className="mini-sub">
                  未用额度 ¥{fmtWan(selectedFacility?.unused_limit_amt ?? 0)} 万
                </span>
              </div>
              <div className="mini-stat">
                <span className="mini-label">预期信用损失 ECL</span>
                <strong className="mini-val val-crimson">
                  {fmtYiOrWan(selectedFacility?.expected_credit_loss_amt ?? selectedEntity.expected_credit_loss_amt)}
                </strong>
                <span className="mini-sub">
                  押品覆盖率 {selectedFacility?.collateral_coverage_pct ?? selectedEntity.collateral_coverage_pct}%
                </span>
              </div>
            </div>

            {selectedColl && (
              <div className="sub-evidence-box">
                <span className="sub-ev-tag">抵质押资产</span>
                <span>{selectedColl.collateral_name} · 有效值 ¥{fmtWan(selectedColl.effective_value_amt)}万</span>
              </div>
            )}
            {selectedBills.length > 0 && (
              <div className="sub-evidence-box warn">
                <span className="sub-ev-tag">持票追索</span>
                <span>{selectedBills[0]!.bill_title} · 拒付 ¥{fmtWan(selectedBills[0]!.overdue_amt)}万</span>
              </div>
            )}
          </div>
        )}

        {selectedPerson && (
          <div className="glass-card cls-person-card">
            <div className="card-subhead">
              <span>穿透实控自然人 · CLS 敏感脱敏保护</span>
              <span className={`cls-badge ${Object.keys(effectiveMaskedProps).length > 0 ? 'is-masked' : ''}`}>
                {Object.keys(effectiveMaskedProps).length > 0 ? '🔒 CLS 脱敏态' : '🛡 委员会授权态'}
              </span>
            </div>
            <div className="person-header">
              <strong>{selectedPerson.person_name}</strong>
              <span className="pill-violet">{selectedPerson.role_label}</span>
            </div>
            <div className="pii-grid">
              <div className="pii-row">
                <span>身份证号</span>
                <code>
                  {formatMaskedValue(
                    projectedPerson as unknown as Record<string, unknown>,
                    'id_card_no',
                    effectiveMaskedProps,
                    {
                      maskedLabel: '310***********4821 (CLS)',
                      formatter: (v) => String(v),
                    },
                  )}
                </code>
              </div>
              <div className="pii-row">
                <span>实名手机</span>
                <code>
                  {formatMaskedValue(
                    projectedPerson as unknown as Record<string, unknown>,
                    'mobile_phone',
                    effectiveMaskedProps,
                    {
                      maskedLabel: '139****4691 (CLS)',
                      formatter: (v) => String(v),
                    },
                  )}
                </code>
              </div>
              <div className="pii-row">
                <span>核心收款账户</span>
                <code>
                  {formatMaskedValue(
                    projectedPerson as unknown as Record<string, unknown>,
                    'personal_bank_acct',
                    effectiveMaskedProps,
                    {
                      maskedLabel: '6222 **** **** 2618 (CLS)',
                      formatter: (v) => String(v),
                    },
                  )}
                </code>
              </div>
            </div>
            <button className="next-act-btn" onClick={onNextAct}>
              进入第 2 幕：引爆 ENT-TRADE-09 多米诺违约传染波 →
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
