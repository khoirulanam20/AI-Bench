import { useState } from 'react';
import { Columns2, Copy, Eye, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import BenchmarkOutput from '@/components/BenchmarkOutput';
import { useToast } from '@/components/ui/toast';
import type { BenchmarkResult } from '@/types';

const USD_TO_IDR = 16500; // ponytail: fixed FX; upgrade via admin setting

// ponytail: mirrors backend DEFAULT_PRICING for rows stored as cost=0 (unknown models)
const DEFAULT_PROMPT_PER_1K = 0.00015;
const DEFAULT_COMPLETION_PER_1K = 0.0006;

const PROVIDER_LABELS: Record<string, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  cohere: 'Cohere',
  openai_compatible: 'OpenAI Compatible',
};

const AVATAR_COLORS = [
  'bg-accent',
  'bg-indigo-500',
  'bg-violet-500',
  'bg-blue-600',
  'bg-sky-600',
  'bg-teal-600',
];

function hashColor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h + name.charCodeAt(i)) % AVATAR_COLORS.length;
  return AVATAR_COLORS[h];
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatTokens(n: number | null) {
  if (n == null) return '-';
  return n.toLocaleString('en-US');
}

function resolveCost(r: BenchmarkResult): number {
  const stored = Number(r.cost ?? 0);
  if (stored > 0) return stored;

  const pt = r.prompt_tokens ?? 0;
  const ct = r.completion_tokens ?? 0;
  if (!pt && !ct) return 0;

  return (pt / 1000) * DEFAULT_PROMPT_PER_1K + (ct / 1000) * DEFAULT_COMPLETION_PER_1K;
}

function formatCostUsd(cost: number) {
  return `$${cost.toFixed(6)}`;
}

function formatCostIdr(cost: number) {
  const rp = Math.round(cost * USD_TO_IDR);
  return `≈ Rp ${rp.toLocaleString('id-ID')}`;
}

function formatSpeed(r: BenchmarkResult) {
  const tokens = r.completion_tokens ?? 0;
  const ms = r.latency_ms ?? 0;
  if (!ms || !tokens) return '-';
  return `${(tokens / (ms / 1000)).toFixed(1)} t/s`;
}

function formatLatency(ms: number | null) {
  if (!ms) return '-';
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${ms}ms`;
}

function providerLabel(provider: string | null) {
  if (!provider) return null;
  return PROVIDER_LABELS[provider] ?? provider;
}

function defaultCompareIds(results: BenchmarkResult[]): number[] {
  return results
    .filter((r) => r.status === 'success' && r.raw_output)
    .slice(0, 2)
    .map((r) => r.id);
}

export default function BenchmarkRunDetail({ results }: { results: BenchmarkResult[] }) {
  const { addToast } = useToast();
  const [compareMode, setCompareMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<number[]>(() => defaultCompareIds(results));
  const [activeResult, setActiveResult] = useState<BenchmarkResult | null>(null);

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    addToast('Copied to clipboard', 'success');
  };

  const toggleCompare = () => {
    if (!compareMode) {
      setSelectedIds(defaultCompareIds(results));
      setActiveResult(null);
    }
    setCompareMode((v) => !v);
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  if (results.length === 0) {
    return <p className="text-sm text-ink-muted py-8 text-center">Belum ada hasil. Menunggu worker...</p>;
  }

  const comparable = results.filter((r) => r.raw_output || r.error_message);
  const selected = results.filter((r) => selectedIds.includes(r.id));
  const compareGridClass =
    selected.length <= 1
      ? 'grid-cols-1'
      : selected.length === 2
        ? 'grid-cols-1 lg:grid-cols-2'
        : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3';

  const activeCost = activeResult ? resolveCost(activeResult) : 0;
  const activeEstimated = activeResult ? Number(activeResult.cost ?? 0) <= 0 && activeCost > 0 : false;

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs text-ink-subdued">
          {compareMode
            ? `Pilih model untuk dibanding (${selectedIds.length} dipilih)`
            : 'Klik baris atau Lihat untuk membuka output'}
        </p>
        <Button
          variant={compareMode ? 'default' : 'outline'}
          size="sm"
          onClick={toggleCompare}
          disabled={comparable.length < 2}
        >
          {compareMode ? <X className="h-3.5 w-3.5" /> : <Columns2 className="h-3.5 w-3.5" />}
          {compareMode ? 'Tutup Bandingkan' : 'Bandingkan Hasil'}
        </Button>
      </div>

      {compareMode && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {results.map((r) => {
              const active = selectedIds.includes(r.id);
              const disabled = !r.raw_output && !r.error_message;
              return (
                <button
                  key={r.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => toggleSelect(r.id)}
                  className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                    active
                      ? 'border-accent bg-accent/5 text-ink'
                      : 'border-border text-ink-muted hover:bg-surface-1'
                  } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  <span className={`h-5 w-5 rounded-full ${hashColor(r.model_name)} text-white text-[10px] font-semibold flex items-center justify-center`}>
                    {r.model_name.charAt(0).toUpperCase()}
                  </span>
                  <span className="font-medium max-w-[140px] truncate">{r.model_name}</span>
                </button>
              );
            })}
          </div>

          {selected.length === 0 ? (
            <p className="text-sm text-ink-muted py-8 text-center border border-dashed border-border rounded-md">
              Pilih minimal 1 model di atas
            </p>
          ) : (
            <div className={`grid gap-3 ${compareGridClass}`}>
              {selected.map((r) => {
                const cost = resolveCost(r);
                return (
                  <div key={r.id} className="min-w-0 border border-border rounded-md overflow-hidden flex flex-col bg-canvas">
                    <div className="px-3 py-2 border-b border-border bg-surface-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`h-6 w-6 shrink-0 rounded-full ${hashColor(r.model_name)} text-white text-[10px] font-semibold flex items-center justify-center`}>
                            {r.model_name.charAt(0).toUpperCase()}
                          </span>
                          <p className="text-sm font-medium truncate" title={r.model_name}>{r.model_name}</p>
                        </div>
                        <Badge variant={r.status === 'success' ? 'success' : 'error'}>
                          {r.status === 'success' ? 'Success' : 'Failed'}
                        </Badge>
                      </div>
                      <p className="text-[11px] text-ink-subdued tabular-nums">
                        {formatLatency(r.latency_ms)} · {formatTokens(r.prompt_tokens)}/{formatTokens(r.completion_tokens)} tok · {formatCostUsd(cost)} · {formatSpeed(r)}
                      </p>
                    </div>
                    <div className="p-3 flex-1 max-h-[560px] overflow-y-auto">
                      {r.status === 'failed' ? (
                        <p className="text-sm text-error whitespace-pre-wrap">{r.error_message || 'Unknown error'}</p>
                      ) : r.raw_output ? (
                        <BenchmarkOutput content={r.raw_output} />
                      ) : (
                        <p className="text-sm text-ink-muted">No output</p>
                      )}
                    </div>
                    {(r.raw_output || r.error_message) && (
                      <div className="px-2 py-1.5 border-t border-border bg-surface-1">
                        <Button variant="ghost" size="sm" onClick={() => copy(r.raw_output || r.error_message || '')}>
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {!compareMode && (
        <div className="min-w-0 border border-border rounded-md overflow-hidden">
          <div className="hidden sm:grid grid-cols-[minmax(0,1.5fr)_72px_minmax(0,0.9fr)_56px_56px_88px_64px_40px] gap-2 px-3 py-2 bg-surface-1 border-b border-border text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
            <span>Model</span>
            <span>Status</span>
            <span>Provider</span>
            <span className="text-right">In</span>
            <span className="text-right">Out</span>
            <span className="text-right">Cost</span>
            <span className="text-right">Speed</span>
            <span />
          </div>

          {results.map((r) => {
            const cost = resolveCost(r);
            const estimated = Number(r.cost ?? 0) <= 0 && cost > 0;
            const provider = providerLabel(r.provider);

            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setActiveResult(r)}
                className="w-full text-left border-b border-border-subtle last:border-b-0 hover:bg-surface-1 transition-colors px-3 py-3"
              >
                <div className="hidden sm:grid grid-cols-[minmax(0,1.5fr)_72px_minmax(0,0.9fr)_56px_56px_88px_64px_40px] gap-2 items-center">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`h-6 w-6 shrink-0 rounded-full ${hashColor(r.model_name)} text-white text-[10px] font-semibold flex items-center justify-center`}>
                      {r.model_name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" title={r.model_name}>{r.model_name}</p>
                      <p className="text-[11px] text-ink-subdued truncate">{formatDate(r.created_at)}</p>
                    </div>
                  </div>
                  <div>
                    <Badge variant={r.status === 'success' ? 'success' : 'error'}>
                      {r.status === 'success' ? 'Success' : 'Failed'}
                    </Badge>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm truncate">{provider ?? '-'}</p>
                    {r.provider_host && (
                      <p className="text-[11px] text-ink-subdued truncate">{r.provider_host}</p>
                    )}
                  </div>
                  <span className="text-sm text-right tabular-nums">{formatTokens(r.prompt_tokens)}</span>
                  <span className="text-sm text-right tabular-nums">{formatTokens(r.completion_tokens)}</span>
                  <div className="text-right min-w-0">
                    <p className="text-sm font-medium tabular-nums truncate">{formatCostUsd(cost)}</p>
                    <p className="text-[11px] text-warning tabular-nums truncate">
                      {formatCostIdr(cost)}{estimated ? ' *' : ''}
                    </p>
                  </div>
                  <span className="text-sm text-right tabular-nums">{formatSpeed(r)}</span>
                  <span className="flex justify-end text-ink-subdued">
                    <Eye className="h-4 w-4" />
                  </span>
                </div>

                <div className="sm:hidden space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`h-7 w-7 shrink-0 rounded-full ${hashColor(r.model_name)} text-white text-xs font-semibold flex items-center justify-center`}>
                        {r.model_name.charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{r.model_name}</p>
                        <p className="text-[11px] text-ink-subdued">{formatDate(r.created_at)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant={r.status === 'success' ? 'success' : 'error'}>
                        {r.status === 'success' ? 'Success' : 'Failed'}
                      </Badge>
                      <Eye className="h-4 w-4 text-ink-subdued" />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
                    <span className="text-ink-subdued">Provider</span>
                    <span className="text-right truncate">{provider ?? '-'}{r.provider_host ? ` · ${r.provider_host}` : ''}</span>
                    <span className="text-ink-subdued">Tokens</span>
                    <span className="text-right tabular-nums">{formatTokens(r.prompt_tokens)} / {formatTokens(r.completion_tokens)}</span>
                    <span className="text-ink-subdued">Cost</span>
                    <span className="text-right tabular-nums">{formatCostUsd(cost)} <span className="text-warning">{formatCostIdr(cost)}</span></span>
                    <span className="text-ink-subdued">Speed</span>
                    <span className="text-right tabular-nums">{formatSpeed(r)}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <Dialog open={!!activeResult} onOpenChange={(open) => !open && setActiveResult(null)} className="max-w-3xl">
        {activeResult && (
          <DialogContent onClose={() => setActiveResult(null)} className="relative max-h-[85vh] flex flex-col p-5">
            <DialogHeader className="pr-8 shrink-0">
              <DialogTitle className="flex items-center gap-2 min-w-0">
                <span className={`h-7 w-7 shrink-0 rounded-full ${hashColor(activeResult.model_name)} text-white text-xs font-semibold flex items-center justify-center`}>
                  {activeResult.model_name.charAt(0).toUpperCase()}
                </span>
                <span className="truncate">{activeResult.model_name}</span>
              </DialogTitle>
              <p className="text-xs text-ink-subdued tabular-nums">
                {formatLatency(activeResult.latency_ms)}
                {' · '}
                {formatTokens(activeResult.prompt_tokens)}/{formatTokens(activeResult.completion_tokens)} tok
                {' · '}
                {formatCostUsd(activeCost)} {formatCostIdr(activeCost)}
                {' · '}
                {formatSpeed(activeResult)}
                {activeEstimated ? ' · cost estimasi' : ''}
              </p>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto rounded-md border border-border bg-surface-1 p-4">
              {activeResult.status === 'failed' ? (
                <p className="text-sm text-error whitespace-pre-wrap">{activeResult.error_message || 'Unknown error'}</p>
              ) : activeResult.raw_output ? (
                <BenchmarkOutput content={activeResult.raw_output} />
              ) : (
                <p className="text-sm text-ink-muted">No output</p>
              )}
            </div>

            <DialogFooter className="shrink-0 mt-4 mb-0">
              {(activeResult.raw_output || activeResult.error_message) && (
                <Button
                  variant="outline"
                  onClick={() => copy(activeResult.raw_output || activeResult.error_message || '')}
                >
                  <Copy className="h-4 w-4" /> Copy
                </Button>
              )}
              <Button onClick={() => setActiveResult(null)}>Tutup</Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </div>
  );
}
