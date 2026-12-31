import { useMemo, useState } from 'react';
import {
  useActionRuns,
  useAppStorage,
  useAskAi,
  useDataInvalidation,
  useHostActions,
  useMediaAssets,
  useObjectSchema,
  useOntologyAction,
  usePermissions,
  useQueryExport,
  useReasoningBreakdown,
  useReasoningTrend,
  useWorkflow,
} from '@loambase/osdk-react';

export interface SdkGovernanceBarProps {
  theme?: 'light' | 'dark';
  primaryObject: string;
  primaryAction?: { objectName: string; actionName: string; label?: string; sampleInput?: Record<string, unknown> };
  selection?: Record<string, unknown> | null;
  dataAsOf?: string;
  simulationBadge?: string;
  presetValue?: Record<string, unknown>;
  onLoadPreset?: (value: Record<string, unknown>) => void;
  extraBadge?: string;
  aiPlaceholder?: string;
  /** 可选：启用 A 类零代码 L0 下钻与多期趋势分析的目标变量（Object.metric） */
  reasoningTarget?: string;
  /** 可选：对应的推理场景名称 */
  reasoningScenario?: string;
  /** 可选：启用工作流人工待办审批面板 */
  enableWorkflow?: boolean;
  /** 可选：挂载非结构化媒体附件预览的对象与主键 */
  mediaTarget?: { objectName: string; primaryKey: string; propertyApiName?: string; label?: string };
}

type OpenPanel = 'none' | 'storage' | 'schema' | 'runs' | 'reasoning' | 'workflow' | 'media' | 'ai';

interface BreakdownDim {
  dimension: string;
  displayName?: string;
  slices?: Array<{ sliceValue: string; sliceLabel?: string; windowValue?: number; delta?: number }>;
}

interface TrendResp {
  points?: Array<{ label?: string; values?: Record<string, number> }>;
}

export function SdkGovernanceBar({
  theme = 'dark',
  primaryObject,
  primaryAction,
  selection,
  dataAsOf,
  simulationBadge,
  presetValue,
  onLoadPreset,
  extraBadge,
  aiPlaceholder = '向 AI 副驾提问当前本体数据与止损建议…',
  reasoningTarget,
  reasoningScenario,
  enableWorkflow = false,
  mediaTarget,
}: SdkGovernanceBarProps) {
  const isLight = theme === 'light';
  const [open, setOpen] = useState<OpenPanel>('none');
  const [presetName, setPresetName] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [dryRunResult, setDryRunResult] = useState<string>('');
  const [aiPrompt, setAiPrompt] = useState('');

  const { lastEvent, eventCount } = useDataInvalidation();
  const storage = useAppStorage<Record<string, unknown>>({ scope: 'USER', prefix: 'preset:' });
  const schemaHook = useObjectSchema(primaryObject, { enabled: open === 'schema' });
  const exportHook = useQueryExport();
  const actionHook = useOntologyAction();
  const askAi = useAskAi();
  const hostActions = useHostActions();

  // Wave P0/P1 new declarative Hooks
  const permissions = usePermissions();
  const actionRuns = useActionRuns({
    objectName: primaryAction?.objectName,
    actionName: primaryAction?.actionName,
    size: 8,
    enabled: open === 'runs' && Boolean(primaryAction),
  });

  const reasoningWindow = useMemo(() => {
    const to = new Date();
    const from = new Date(to.getTime() - 60 * 86400_000);
    return { from: from.toISOString(), to: to.toISOString() };
  }, []);

  const breakdown = useReasoningBreakdown<{ dimensions?: BreakdownDim[] }>({
    target: reasoningTarget,
    scenario: reasoningScenario,
    window: reasoningWindow,
    includeZeroDeltaSlices: true,
    autoRun: false,
  });
  const trend = useReasoningTrend<TrendResp>({
    target: reasoningTarget,
    scenario: reasoningScenario,
    window: reasoningWindow,
    periods: 4,
    granularity: 'MONTH',
    autoRun: false,
  });

  const workflow = useWorkflow({ autoLoadTasks: enableWorkflow && open === 'workflow' });
  const media = useMediaAssets(mediaTarget?.objectName || '', mediaTarget?.primaryKey || '', {
    propertyApiName: mediaTarget?.propertyApiName,
    enabled: Boolean(mediaTarget?.objectName && mediaTarget?.primaryKey) && open === 'media',
  });

  const canExecutePrimaryAction =
    !primaryAction ||
    permissions.loading ||
    !permissions.data ||
    permissions.can('ACTION', `${primaryAction.objectName}.${primaryAction.actionName}`, 'EXECUTE');

  const toggle = (panel: OpenPanel) => {
    setStatusMsg('');
    const next = open === panel ? 'none' : panel;
    setOpen(next);
    if (next === 'reasoning' && reasoningTarget) {
      void breakdown.run();
      void trend.run();
    }
  };

  const handleSavePreset = async () => {
    const clean = presetName.trim() || `方案-${new Date().toISOString().slice(11, 16)}`;
    try {
      await storage.save(`preset:${clean}`, presetValue ?? {});
      setPresetName('');
      setStatusMsg(`已保存方案 preset:${clean}`);
    } catch (e) {
      setStatusMsg(`保存失败：${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleExport = async (format: 'CSV' | 'XLSX') => {
    try {
      const res = await exportHook.exportData(primaryObject, { format, pageSize: 200 });
      setStatusMsg(`已导出 ${res.fileName || `${primaryObject}.${format}`}`);
    } catch (e) {
      setStatusMsg(`导出提示：${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleDryRun = async () => {
    if (!primaryAction) return;
    setDryRunResult('校验中…');
    try {
      const res = await actionHook.dryRun(primaryAction.objectName, primaryAction.actionName, {
        input: primaryAction.sampleInput ?? {},
      });
      setDryRunResult(`Dry-Run 通过：${JSON.stringify(res).slice(0, 140)}`);
    } catch (e) {
      setDryRunResult(`Dry-Run 提示：${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleSyncSelection = async () => {
    try {
      await hostActions.setActiveSelection(selection ?? { objectName: primaryObject });
      setStatusMsg('已同步当前选中实体至宿主上下文');
    } catch (e) {
      setStatusMsg(`同步提示：${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const handleAsk = async () => {
    const q = aiPrompt.trim();
    if (!q) return;
    try {
      await askAi.ask(q, { primaryObject, selection, dataAsOf });
    } catch (e) {
      setStatusMsg(`AI 提示：${e instanceof Error ? e.message : String(e)}`);
    }
  };

  const bg = isLight ? 'rgba(248, 250, 252, 0.96)' : 'rgba(9, 15, 29, 0.88)';
  const fg = isLight ? '#0f172a' : '#cbd5e1';
  const border = isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.22)';
  const popBg = isLight ? '#ffffff' : 'rgba(15, 23, 42, 0.97)';
  const btnBg = isLight ? '#ffffff' : 'rgba(30, 41, 59, 0.85)';
  const accent = isLight ? '#0369a1' : '#38bdf8';

  const asOfShort = dataAsOf ? dataAsOf.replace('T', ' ').slice(0, 19) : '实时';

  return (
    <div
      data-testid="sdk-gov-bar"
      style={{
        position: 'relative',
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 8,
        padding: '5px 12px',
        fontSize: 11,
        color: fg,
        background: bg,
        borderTop: `1px solid ${border}`,
        zIndex: 40,
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <span
          data-testid="sdk-live-badge"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            padding: '2px 7px',
            borderRadius: 999,
            border: `1px solid ${border}`,
            background: isLight ? '#ecfdf5' : 'rgba(16, 185, 129, 0.12)',
            color: isLight ? '#047857' : '#34d399',
            fontWeight: 600,
          }}
        >
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} />
          SDK v2.2 · dataAsOf {asOfShort}
          {eventCount > 0 ? ` · SSE:${eventCount}` : ''}
          {lastEvent?.objectNames?.[0] ? ` (${lastEvent.objectNames[0]})` : ''}
        </span>

        {primaryAction && (
          <span
            data-testid="sdk-rbac-badge"
            style={{
              padding: '2px 7px',
              borderRadius: 999,
              border: `1px solid ${canExecutePrimaryAction ? 'rgba(16,185,129,0.35)' : 'rgba(245,158,11,0.4)'}`,
              background: canExecutePrimaryAction
                ? isLight ? '#f0fdf4' : 'rgba(16,185,129,0.1)'
                : isLight ? '#fffbeb' : 'rgba(245,158,11,0.12)',
              color: canExecutePrimaryAction
                ? isLight ? '#15803d' : '#6ee7b7'
                : isLight ? '#b45309' : '#fcd34d',
              fontSize: 10.5,
            }}
          >
            {canExecutePrimaryAction ? 'RBAC 可写回' : 'RBAC 只读'}
          </span>
        )}

        {simulationBadge && (
          <span
            data-testid="sdk-sim-badge"
            style={{
              padding: '2px 7px',
              borderRadius: 999,
              border: `1px solid ${isLight ? 'rgba(217,119,6,0.35)' : 'rgba(251,191,36,0.35)'}`,
              background: isLight ? '#fffbeb' : 'rgba(245, 158, 11, 0.12)',
              color: isLight ? '#b45309' : '#fcd34d',
              fontSize: 10.5,
            }}
          >
            {simulationBadge}
          </span>
        )}

        {extraBadge && (
          <span
            style={{
              padding: '2px 7px',
              borderRadius: 999,
              border: `1px solid ${border}`,
              color: accent,
              fontSize: 10.5,
            }}
          >
            {extraBadge}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 5 }}>
        {statusMsg && (
          <span style={{ color: accent, fontSize: 10.5, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {statusMsg}
          </span>
        )}
        <button
          type="button"
          data-testid="sdk-btn-storage"
          onClick={() => toggle('storage')}
          style={{ padding: '2px 7px', fontSize: 10.5, borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg, cursor: 'pointer' }}
        >
          方案存档 ({storage.items.length})
        </button>
        <button
          type="button"
          data-testid="sdk-btn-export-csv"
          disabled={exportHook.exporting}
          onClick={() => void handleExport('CSV')}
          style={{ padding: '2px 7px', fontSize: 10.5, borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg, cursor: 'pointer' }}
        >
          CSV
        </button>
        <button
          type="button"
          data-testid="sdk-btn-export-xlsx"
          disabled={exportHook.exporting}
          onClick={() => void handleExport('XLSX')}
          style={{ padding: '2px 7px', fontSize: 10.5, borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg, cursor: 'pointer' }}
        >
          XLSX
        </button>
        {reasoningTarget && (
          <button
            type="button"
            data-testid="sdk-btn-reasoning"
            onClick={() => toggle('reasoning')}
            style={{ padding: '2px 7px', fontSize: 10.5, borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg, cursor: 'pointer' }}
          >
            因果下钻
          </button>
        )}
        {enableWorkflow && (
          <button
            type="button"
            data-testid="sdk-btn-workflow"
            onClick={() => toggle('workflow')}
            style={{ padding: '2px 7px', fontSize: 10.5, borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg, cursor: 'pointer' }}
          >
            待办审批
          </button>
        )}
        {mediaTarget && (
          <button
            type="button"
            data-testid="sdk-btn-media"
            onClick={() => toggle('media')}
            style={{ padding: '2px 7px', fontSize: 10.5, borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg, cursor: 'pointer' }}
          >
            {mediaTarget.label || '附件原件'}
          </button>
        )}
        {primaryAction && (
          <button
            type="button"
            data-testid="sdk-btn-runs"
            onClick={() => toggle('runs')}
            style={{ padding: '2px 7px', fontSize: 10.5, borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg, cursor: 'pointer' }}
          >
            预演/历史
          </button>
        )}
        <button
          type="button"
          data-testid="sdk-btn-schema"
          onClick={() => toggle('schema')}
          style={{ padding: '2px 7px', fontSize: 10.5, borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg, cursor: 'pointer' }}
        >
          Schema
        </button>
        <button
          type="button"
          data-testid="sdk-btn-selection"
          onClick={() => void handleSyncSelection()}
          style={{ padding: '2px 7px', fontSize: 10.5, borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg, cursor: 'pointer' }}
        >
          同步选中
        </button>
        <button
          type="button"
          data-testid="sdk-btn-ai"
          onClick={() => toggle('ai')}
          style={{ padding: '2px 8px', fontSize: 10.5, borderRadius: 6, border: `1px solid ${accent}`, background: isLight ? '#e0f2fe' : 'rgba(56,189,248,0.16)', color: accent, fontWeight: 600, cursor: 'pointer' }}
        >
          AI 副驾
        </button>
      </div>

      {open !== 'none' && (
        <div
          data-testid={`sdk-popover-${open}`}
          style={{
            position: 'absolute',
            right: 12,
            bottom: 'calc(100% + 6px)',
            width: open === 'ai' || open === 'reasoning' ? 400 : 340,
            maxHeight: 320,
            overflowY: 'auto',
            padding: 12,
            borderRadius: 10,
            border: `1px solid ${border}`,
            background: popBg,
            color: fg,
            boxShadow: '0 14px 36px rgba(2,6,23,0.38)',
            zIndex: 60,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <strong style={{ fontSize: 11.5 }}>
              {open === 'storage' && 'USER 方案存档（KV list() 预加载）'}
              {open === 'schema' && `对象元数据 · ${primaryObject}`}
              {open === 'runs' && `动作预演与历史 · ${primaryAction?.actionName}`}
              {open === 'reasoning' && `A 类零代码下钻与趋势 · ${reasoningTarget}`}
              {open === 'workflow' && '工作流人工待办（useWorkflow）'}
              {open === 'media' && `媒体附件原件 · ${mediaTarget?.objectName} (${mediaTarget?.primaryKey})`}
              {open === 'ai' && '流式 AI 副驾（Host SSE）'}
            </strong>
            <button
              type="button"
              onClick={() => setOpen('none')}
              style={{ border: 'none', background: 'transparent', color: fg, cursor: 'pointer', fontSize: 13 }}
            >
              ×
            </button>
          </div>

          {open === 'storage' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="方案名称"
                  style={{ flex: 1, padding: '4px 7px', fontSize: 11, borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg }}
                />
                <button
                  type="button"
                  disabled={storage.saving}
                  onClick={() => void handleSavePreset()}
                  style={{ padding: '4px 9px', fontSize: 11, borderRadius: 6, border: `1px solid ${accent}`, background: btnBg, color: accent, cursor: 'pointer' }}
                >
                  保存当前
                </button>
              </div>
              {storage.items.length === 0 ? (
                <div style={{ opacity: 0.7, fontSize: 10.5 }}>暂无已保存方案</div>
              ) : (
                storage.items.map((it) => (
                  <div
                    key={it.key}
                    style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '4px 6px', borderRadius: 6, border: `1px solid ${border}` }}
                  >
                    <span style={{ fontSize: 10.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.key}</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {onLoadPreset && (
                        <button
                          type="button"
                          onClick={() => {
                            if (it.value && typeof it.value === 'object') onLoadPreset(it.value);
                            setStatusMsg(`已加载 ${it.key}`);
                          }}
                          style={{ padding: '1px 6px', fontSize: 10, borderRadius: 4, border: `1px solid ${border}`, background: btnBg, color: accent, cursor: 'pointer' }}
                        >
                          载入
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void storage.remove(it.key)}
                        style={{ padding: '1px 6px', fontSize: 10, borderRadius: 4, border: `1px solid ${border}`, background: btnBg, color: '#f43f5e', cursor: 'pointer' }}
                      >
                        删
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {open === 'schema' && (
            <div style={{ fontSize: 10.5, lineHeight: 1.5 }}>
              {schemaHook.loading && <div>加载元数据中…</div>}
              {schemaHook.error && <div style={{ color: '#f43f5e' }}>加载提示：{schemaHook.error.message}</div>}
              {schemaHook.schema && (
                <>
                  <div>主键：<code>{String(schemaHook.schema.primaryKeyProperty || '—')}</code></div>
                  <div>字段数：<strong>{Array.isArray(schemaHook.schema.properties) ? schemaHook.schema.properties.length : 0}</strong></div>
                  <div style={{ marginTop: 6, maxHeight: 180, overflowY: 'auto', display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {(Array.isArray(schemaHook.schema.properties) ? schemaHook.schema.properties : []).map((p) => {
                      const rec = p as Record<string, unknown>;
                      const name = String(rec.apiName ?? rec.name ?? '');
                      const masked = Boolean(rec.masked);
                      return (
                        <span
                          key={name}
                          style={{
                            padding: '1px 5px',
                            borderRadius: 4,
                            border: `1px solid ${masked ? '#f59e0b' : border}`,
                            color: masked ? '#f59e0b' : fg,
                          }}
                        >
                          {name}{masked ? ' (CLS)' : ''}
                        </span>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          )}

          {open === 'runs' && primaryAction && (
            <div style={{ fontSize: 10.5, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  disabled={!canExecutePrimaryAction}
                  title={!canExecutePrimaryAction ? '当前角色无该 Action 执行权限' : undefined}
                  onClick={() => void handleDryRun()}
                  style={{ padding: '4px 8px', borderRadius: 6, border: `1px solid ${accent}`, background: btnBg, color: accent, cursor: canExecutePrimaryAction ? 'pointer' : 'not-allowed', opacity: canExecutePrimaryAction ? 1 : 0.5 }}
                >
                  执行 Dry-Run 校验
                </button>
                <button
                  type="button"
                  onClick={() => void actionRuns.refresh()}
                  disabled={actionRuns.loading}
                  style={{ padding: '4px 8px', borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg, cursor: 'pointer' }}
                >
                  刷新历史 ({actionRuns.total})
                </button>
              </div>
              {dryRunResult && <div style={{ padding: 6, borderRadius: 6, border: `1px solid ${border}`, wordBreak: 'break-all' }}>{dryRunResult}</div>}
              {actionRuns.loading && <div>读取历史记录…</div>}
              {actionRuns.error && <div style={{ color: '#f43f5e' }}>查询失败：{actionRuns.error.message}</div>}
              {!actionRuns.loading && actionRuns.records.length === 0 && <div style={{ opacity: 0.7 }}>暂无执行历史</div>}
              {actionRuns.records.map((r, idx) => {
                const rid = String(r.runId || r.id || `run-${idx}`);
                return (
                  <div key={rid} style={{ padding: '4px 6px', borderRadius: 6, border: `1px solid ${border}` }}>
                    <div><strong>{r.status || '—'}</strong> · <code>{rid.slice(0, 14)}</code></div>
                    <div style={{ opacity: 0.75 }}>{String(r.createdTime || r.startTime || '—')}</div>
                  </div>
                );
              })}
            </div>
          )}

          {open === 'reasoning' && reasoningTarget && (
            <div style={{ fontSize: 10.5, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ opacity: 0.8 }}>useReasoningBreakdown + useReasoningTrend</span>
                <button
                  type="button"
                  onClick={() => {
                    void breakdown.run();
                    void trend.run();
                  }}
                  style={{ padding: '2px 7px', borderRadius: 5, border: `1px solid ${accent}`, background: btnBg, color: accent, cursor: 'pointer', fontSize: 10 }}
                >
                  重新计算
                </button>
              </div>
              {(breakdown.loading || trend.loading) && <div>推理引擎计算中…</div>}
              {breakdown.error && <div style={{ color: '#f43f5e' }}>下钻提示：{breakdown.error.message}</div>}
              {breakdown.data?.dimensions && breakdown.data.dimensions.length > 0 && (
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>
                    L0 维度切片 · {breakdown.data.dimensions[0].displayName || breakdown.data.dimensions[0].dimension}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {(breakdown.data.dimensions[0].slices || []).slice(0, 6).map((s) => (
                      <span key={s.sliceValue} style={{ padding: '2px 6px', borderRadius: 5, border: `1px solid ${border}` }}>
                        {s.sliceLabel || s.sliceValue}: {s.windowValue != null ? Number(s.windowValue).toFixed(1) : '0'}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {trend.data?.points && trend.data.points.length > 0 && (
                <div>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>近 {trend.data.points.length} 期趋势</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {trend.data.points.map((pt, i) => {
                      const val = pt.values?.[reasoningTarget];
                      return (
                        <div key={pt.label || i} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 6px', borderRadius: 4, border: `1px solid ${border}` }}>
                          <span>{pt.label || `P${i + 1}`}</span>
                          <strong>{val != null ? Number(val).toFixed(2) : '—'}</strong>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {open === 'workflow' && enableWorkflow && (
            <div style={{ fontSize: 10.5, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button
                type="button"
                onClick={() => void workflow.refreshTasks()}
                disabled={workflow.loading}
                style={{ padding: '4px 8px', borderRadius: 6, border: `1px solid ${accent}`, background: btnBg, color: accent, cursor: 'pointer', alignSelf: 'flex-start' }}
              >
                刷新待办 ({workflow.tasks.length})
              </button>
              {workflow.loading && <div>加载待办任务…</div>}
              {workflow.error && <div style={{ color: '#f43f5e' }}>待办提示：{workflow.error.message}</div>}
              {!workflow.loading && workflow.tasks.length === 0 && <div style={{ opacity: 0.7 }}>当前无待办审批任务</div>}
              {workflow.tasks.slice(0, 6).map((t, idx) => {
                const tid = String(t.id ?? t.taskId ?? idx);
                return (
                  <div key={tid} style={{ padding: '5px 7px', borderRadius: 6, border: `1px solid ${border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <div>
                      <div style={{ fontWeight: 600 }}>{String(t.name ?? t.nodeName ?? '审批节点')}</div>
                      <div style={{ opacity: 0.75 }}>{String(t.status ?? 'PENDING')} · {tid.slice(0, 12)}</div>
                    </div>
                    <button
                      type="button"
                      disabled={workflow.submitting}
                      onClick={() => void workflow.completeTask(tid, { approved: true })}
                      style={{ padding: '2px 7px', borderRadius: 5, border: `1px solid ${accent}`, background: btnBg, color: accent, cursor: 'pointer', fontSize: 10 }}
                    >
                      同意
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {open === 'media' && mediaTarget && (
            <div style={{ fontSize: 10.5, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <button
                type="button"
                onClick={() => void media.refresh()}
                disabled={media.loading}
                style={{ padding: '4px 8px', borderRadius: 6, border: `1px solid ${accent}`, background: btnBg, color: accent, cursor: 'pointer', alignSelf: 'flex-start' }}
              >
                刷新附件 ({media.assets.length})
              </button>
              {media.loading && <div>加载媒体附件中…</div>}
              {media.error && <div style={{ color: '#f43f5e' }}>附件提示：{media.error.message}</div>}
              {!media.loading && media.assets.length === 0 && <div style={{ opacity: 0.7 }}>当前实体暂无绑定附件</div>}
              {media.assets.map((a, idx) => {
                const aid = String(a.assetId ?? a.id ?? idx);
                return (
                  <div key={aid} style={{ padding: '5px 7px', borderRadius: 6, border: `1px solid ${border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {String(a.fileName ?? a.title ?? aid)}
                    </span>
                    <button
                      type="button"
                      onClick={() => void media.openPreview(aid)}
                      style={{ padding: '2px 7px', borderRadius: 5, border: `1px solid ${accent}`, background: btnBg, color: accent, cursor: 'pointer', fontSize: 10 }}
                    >
                      预览
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {open === 'ai' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleAsk();
                  }}
                  placeholder={aiPlaceholder}
                  style={{ flex: 1, padding: '5px 8px', fontSize: 11, borderRadius: 6, border: `1px solid ${border}`, background: btnBg, color: fg }}
                />
                <button
                  type="button"
                  disabled={askAi.streaming}
                  onClick={() => void handleAsk()}
                  style={{ padding: '4px 10px', fontSize: 11, borderRadius: 6, border: `1px solid ${accent}`, background: btnBg, color: accent, cursor: 'pointer' }}
                >
                  {askAi.streaming ? '生成中' : '发送'}
                </button>
              </div>
              {askAi.error && <div style={{ color: '#f43f5e', fontSize: 10.5 }}>{askAi.error.message}</div>}
              {askAi.text && (
                <div
                  style={{
                    padding: 8,
                    borderRadius: 6,
                    border: `1px solid ${border}`,
                    whiteSpace: 'pre-wrap',
                    fontSize: 11,
                    lineHeight: 1.5,
                    maxHeight: 180,
                    overflowY: 'auto',
                  }}
                >
                  {askAi.text}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
