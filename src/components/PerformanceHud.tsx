import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Code2,
  Cpu,
  Database,
  Layers,
  RefreshCw,
  Server,
  Zap,
} from 'lucide-react';
import {
  LaravelPerformanceMeta,
  LaravelPostFilterParams,
} from '../services/api';
import {
  PaginationMode,
  QueryOptimizationMode,
  TelemetrySnapshot,
} from '../types/platform';
import { formatCountdown, formatNumber } from '../utils/engine';

interface PerformanceHudProps {
  isOpen: boolean;
  cacheEnabled: boolean;
  onToggleCache: (enabled: boolean) => void;
  onFlushCache: () => void;
  ttlSeconds: number;
  cachedKeysCount: number;
  eloquentMode: QueryOptimizationMode;
  onChangeEloquentMode: (mode: QueryOptimizationMode) => void;
  paginationMode: PaginationMode;
  onChangePaginationMode: (mode: PaginationMode) => void;
  telemetry: TelemetrySnapshot;
  isSimulatingMiss: boolean;
  laravelFilterParams: LaravelPostFilterParams;
  laravelMetaPayload: LaravelPerformanceMeta;
}

export const PerformanceHud: React.FC<PerformanceHudProps> = ({
  isOpen,
  cacheEnabled,
  onToggleCache,
  onFlushCache,
  ttlSeconds,
  cachedKeysCount,
  eloquentMode,
  onChangeEloquentMode,
  paginationMode,
  onChangePaginationMode,
  telemetry,
  isSimulatingMiss,
  laravelFilterParams,
  laravelMetaPayload,
}) => {
  const [isSqlDrawerOpen, setIsSqlDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'sql' | 'meta_json'>('sql');

  if (!isOpen) {
    return null;
  }

  const isHit = telemetry.cacheStatus === 'HIT';
  const isNPlusOne = eloquentMode === 'n_plus_one';

  return (
    <section
      aria-label="Live performance, Redis cache and SQL telemetry HUD"
      className="border-b border-slate-200 dark:border-slate-800 bg-slate-900 text-slate-100"
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-4 space-y-4">
        {/* Top Row: Live Status Banner & Quick Controls */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400">
              <Server className="w-4 h-4" />
              <span>Performance, Redis Cache &amp; SQL Telemetry HUD</span>
            </div>

            {/* Live Cache HIT / MISS Status Badge */}
            {isSimulatingMiss ? (
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md text-xs font-medium bg-amber-500/20 text-amber-300 border border-amber-500/40">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Querying database (simulating ~320ms Cache MISS)...</span>
              </div>
            ) : isHit ? (
              <div
                data-testid="cache-status-badge"
                className="inline-flex items-center gap-2 px-3 py-1 rounded-md text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 tabular-nums"
              >
                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Status: Cache HIT (Redis) | Latency: {telemetry.responseTimeMs}ms | DB Load: 0 queries
                </span>
              </div>
            ) : (
              <div
                data-testid="cache-status-badge"
                className="inline-flex items-center gap-2 px-3 py-1 rounded-md text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/30 tabular-nums"
              >
                <Database className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  Status: {telemetry.cacheStatus === 'BYPASS' ? 'Cache BYPASSED' : 'Cache MISS'} (Database) | Latency: {telemetry.responseTimeMs}ms | DB Load: {formatNumber(telemetry.dbQueryCount)} queries
                </span>
              </div>
            )}
          </div>

          {/* TTL Countdown & Flush Cache Button */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5 text-xs text-slate-300 bg-slate-800/90 px-3 py-1.5 rounded-md border border-slate-700 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-indigo-400" />
              <span>Taxonomy Cache TTL:</span>
              <strong className="font-mono text-white">
                {formatCountdown(ttlSeconds)}
              </strong>
              <span className="text-slate-400 ml-1">
                ({cachedKeysCount} {cachedKeysCount === 1 ? 'key' : 'keys'} in Redis)
              </span>
            </div>

            <button
              type="button"
              onClick={onFlushCache}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:text-white bg-amber-500/10 hover:bg-amber-600/30 border border-amber-500/30 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Flush Redis Cache</span>
            </button>
          </div>
        </div>

        {/* Second Row: 3 Engineering Control Modules */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Module 1: Redis Cache Simulator Toggle */}
          <div className="p-3.5 rounded-lg bg-slate-800/60 border border-slate-700/80 flex flex-col justify-between gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                  <span>1. Server-Side Redis Cache Layer</span>
                </h2>
                <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  When enabled, repeat filtered queries resolve straight from RAM with ~9ms latency and zero database contention.
                </p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onToggleCache(true)}
                className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-colors text-center cursor-pointer ${
                  cacheEnabled
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-900/70 text-slate-400 hover:text-slate-200 border border-slate-700'
                }`}
              >
                Redis Cache ON
              </button>
              <button
                type="button"
                onClick={() => onToggleCache(false)}
                className={`flex-1 py-1.5 px-3 rounded-md text-xs font-semibold transition-colors text-center cursor-pointer ${
                  !cacheEnabled
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-slate-900/70 text-slate-400 hover:text-slate-200 border border-slate-700'
                }`}
              >
                Bypass Cache (Direct DB)
              </button>
            </div>
          </div>

          {/* Module 2: N+1 Query Problem vs Eager Loading Toggle */}
          <div className="p-3.5 rounded-lg bg-slate-800/60 border border-slate-700/80 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-indigo-400" />
                  <span>2. Eloquent ORM N+1 Inspector</span>
                </h2>
                {!isNPlusOne ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400 tabular-nums">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>2 optimal queries</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-400 tabular-nums">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>26 duplicate queries!</span>
                  </span>
                )}
              </div>

              <div className="mt-2 flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onChangeEloquentMode('eager');
                  }}
                  className={`flex-1 py-1.5 px-2.5 rounded-md text-[11px] font-semibold transition-colors text-left cursor-pointer ${
                    !isNPlusOne
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-900/70 text-slate-400 hover:text-slate-200 border border-slate-700'
                  }`}
                >
                  <span>Optimized </span>
                  <span className="font-mono text-[10px]">
                    (with(&apos;author&apos;, &apos;category&apos;, &apos;tags&apos;))
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onChangeEloquentMode('n_plus_one');
                    setIsSqlDrawerOpen(true);
                  }}
                  className={`flex-1 py-1.5 px-2.5 rounded-md text-[11px] font-semibold transition-colors text-left cursor-pointer ${
                    isNPlusOne
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-900/70 text-slate-400 hover:text-slate-200 border border-slate-700'
                  }`}
                >
                  <span>Unoptimized </span>
                  <span className="font-mono text-[10px]">
                    (Simulate N+1 Lazy Loop)
                  </span>
                </button>
              </div>
            </div>

            {isNPlusOne && (
              <div
                role="alert"
                className="px-2.5 py-1.5 rounded bg-rose-500/15 border border-rose-500/30 text-[11px] text-rose-200 flex items-center justify-between gap-2"
              >
                <span>
                  N+1 Alert: 26 redundant SQL queries executed for authors &amp; tags!
                </span>
                <button
                  type="button"
                  onClick={() => setIsSqlDrawerOpen((prev) => !prev)}
                  className="underline font-semibold text-white whitespace-nowrap cursor-pointer"
                >
                  {isSqlDrawerOpen ? 'Hide SQL Log' : 'Inspect SQL Log'}
                </button>
              </div>
            )}
          </div>

          {/* Module 3: Pagination Strategy Switcher */}
          <div className="p-3.5 rounded-lg bg-slate-800/60 border border-slate-700/80 flex flex-col justify-between gap-3">
            <div>
              <h2 className="text-xs font-bold text-white flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-amber-400" />
                <span>3. Pagination Strategy</span>
              </h2>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Compare O(1) index-backed keyset Cursor Seek pagination against traditional OFFSET pagination.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => onChangePaginationMode('cursor')}
                className={`flex-1 py-1.5 px-2.5 rounded-md text-[11px] font-semibold transition-colors text-center cursor-pointer ${
                  paginationMode === 'cursor'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900/70 text-slate-400 hover:text-slate-200 border border-slate-700'
                }`}
              >
                Cursor Seek (Million-Row Scale)
              </button>
              <button
                type="button"
                onClick={() => onChangePaginationMode('numbered')}
                className={`flex-1 py-1.5 px-2.5 rounded-md text-[11px] font-semibold transition-colors text-center cursor-pointer ${
                  paginationMode === 'numbered'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-slate-900/70 text-slate-400 hover:text-slate-200 border border-slate-700'
                }`}
              >
                Numbered Offset (OFFSET)
              </button>
            </div>
          </div>
        </div>

        {/* SQL Query Log Drawer Toggle Bar */}
        <div className="pt-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-950/80 border border-slate-800 rounded-lg p-2.5 sm:px-3.5 sm:py-2">
            <div className="flex items-center gap-2 text-xs min-w-0">
              <Code2 className="w-4 h-4 text-indigo-400 shrink-0" />
              <span className="text-slate-300 font-medium shrink-0">
                Active Redis Key:
              </span>
              <code
                className="text-[10px] sm:text-[11px] font-mono text-emerald-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-800 truncate max-w-[200px] sm:max-w-[400px] lg:max-w-[520px]"
              >
                {telemetry.cacheKey}
              </code>
            </div>

            <button
              type="button"
              onClick={() => setIsSqlDrawerOpen((prev) => !prev)}
              aria-expanded={isSqlDrawerOpen}
              className="flex items-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer self-end sm:self-center"
            >
              <span>
                {isSqlDrawerOpen
                  ? 'Close Live SQL Query Log'
                  : `Inspect SQL Query Log (${isNPlusOne ? 26 : isHit ? 0 : 2} queries)`}
              </span>
              {isSqlDrawerOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Expandable SQL Query & Laravel API Meta Inspector Drawer */}
          {isSqlDrawerOpen && (
            <div
              data-testid="sql-log-drawer"
              className="mt-2 rounded-lg bg-slate-950 border border-slate-800 p-4 space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-800">
                <div>
                  <h3 className="text-xs font-bold text-white">
                    Live SQL Query Trace &amp; Laravel Meta Contract (<code className="font-mono text-indigo-300">response.data.meta</code>)
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {!isNPlusOne
                      ? 'Eager Loading active: related authors, categories, and tags resolved via batched WHERE IN (...) queries.'
                      : 'N+1 warning: separate SELECT * FROM tags WHERE post_id = ? queries are firing inside the serialization loop!'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] font-mono">
                  <button
                    type="button"
                    onClick={() => setDrawerTab('sql')}
                    className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                      drawerTab === 'sql'
                        ? 'bg-indigo-600 text-white font-semibold'
                        : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    SQL Queries ({telemetry.dbQueryCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab('meta_json')}
                    className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                      drawerTab === 'meta_json'
                        ? 'bg-indigo-600 text-white font-semibold'
                        : 'bg-slate-900 border border-slate-700 text-slate-300 hover:text-white'
                    }`}
                  >
                    Laravel JSON Meta (services/api.ts)
                  </button>
                </div>
              </div>

              {drawerTab === 'meta_json' ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 font-mono text-[11px]">
                  <div className="p-3 rounded bg-slate-900/90 border border-slate-800 space-y-1.5 overflow-x-auto">
                    <div className="text-indigo-400 font-semibold">
                      // Axios Request Params (services/api.ts)
                    </div>
                    <pre className="text-slate-200 leading-relaxed">
                      {JSON.stringify(laravelFilterParams, null, 2)}
                    </pre>
                  </div>
                  <div className="p-3 rounded bg-slate-900/90 border border-slate-800 space-y-1.5 max-h-60 overflow-y-auto">
                    <div className="text-emerald-400 font-semibold">
                      // Laravel Response Metadata (response.data.meta)
                    </div>
                    <pre className="text-emerald-300 leading-relaxed">
                      {JSON.stringify(laravelMetaPayload, null, 2)}
                    </pre>
                  </div>
                </div>
              ) : isHit && !isNPlusOne ? (
                <div className="py-4 text-center text-xs text-emerald-300 bg-emerald-950/20 rounded border border-emerald-900/40">
                  Served directly from <strong>Redis Cache HIT</strong> (0 SQL queries executed). Click &ldquo;Flush Redis Cache&rdquo; or simulate N+1 to inspect live SQL statements.
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1 font-mono text-[11px]">
                  {telemetry.sqlLogs.map((log, index) => (
                    <div
                      key={log.id}
                      className={`p-2 rounded border flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        log.isDuplicateNPlusOne
                          ? 'bg-rose-950/30 border-rose-900/60 text-rose-200'
                          : 'bg-slate-900/90 border-slate-800 text-emerald-300'
                      }`}
                    >
                      <div className="space-y-0.5 overflow-x-auto min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 select-none shrink-0">
                            #{index + 1}
                          </span>
                          <code className="break-all">{log.sql}</code>
                        </div>
                        <div className="text-[10px] text-slate-400 truncate max-w-full">
                          Bindings: {log.bindings} | Source: {log.caller}
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-2 self-end sm:self-center">
                        {log.isDuplicateNPlusOne && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px] font-semibold">
                            N+1 Duplicate
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-200 tabular-nums">
                          {log.durationMs}ms
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
