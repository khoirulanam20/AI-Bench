import { Copy } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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

export default function BenchmarkRunDetail({ results }: { results: BenchmarkResult[] }) {
  const { addToast } = useToast();

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    addToast('Copied to clipboard', 'success');
  };

  if (results.length === 0) {
    return <p className="text-sm text-ink-muted py-8 text-center">Belum ada hasil. Menunggu worker...</p>;
  }

  return (
    <div className="min-w-0 space-y-0 border border-border rounded-md overflow-hidden">
      <div className="hidden sm:grid grid-cols-[minmax(0,1.6fr)_72px_minmax(0,0.9fr)_56px_56px_88px_64px] gap-2 px-3 py-2 bg-surface-1 border-b border-border text-[11px] font-semibold text-ink-muted uppercase tracking-wider">
        <span>Model</span>
        <span>Status</span>
        <span>Provider</span>
        <span className="text-right">In</span>
        <span className="text-right">Out</span>
        <span className="text-right">Cost</span>
        <span className="text-right">Speed</span>
      </div>

      {results.map((r) => {
        const cost = resolveCost(r);
        const estimated = Number(r.cost ?? 0) <= 0 && cost > 0;
        const provider = providerLabel(r.provider);

        return (
          <details key={r.id} className="group border-b border-border-subtle last:border-b-0">
            <summary className="cursor-pointer list-none hover:bg-surface-1 [&::-webkit-details-marker]:hidden px-3 py-3">
              {/* Desktop row */}
              <div className="hidden sm:grid grid-cols-[minmax(0,1.6fr)_72px_minmax(0,0.9fr)_56px_56px_88px_64px] gap-2 items-center">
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
              </div>

              {/* Mobile stacked */}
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
                  <Badge variant={r.status === 'success' ? 'success' : 'error'}>
                    {r.status === 'success' ? 'Success' : 'Failed'}
                  </Badge>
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
            </summary>

            <div className="px-3 pb-4 pt-1 bg-surface-1/60">
              <div className="flex items-center justify-between mb-2 gap-2">
                <p className="text-xs text-ink-subdued">
                  Latency {formatLatency(r.latency_ms)}
                  {estimated && ' · cost estimasi (model belum punya harga pasti)'}
                </p>
                {(r.raw_output || r.error_message) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => copy(r.raw_output || r.error_message || '')}
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </Button>
                )}
              </div>
              {r.status === 'failed' ? (
                <div className="rounded-md border border-error/30 bg-error/5 p-3 text-sm text-error whitespace-pre-wrap">
                  {r.error_message || 'Unknown error'}
                </div>
              ) : r.raw_output ? (
                <div className="max-h-[480px] overflow-y-auto rounded-md border border-border bg-canvas p-4">
                  <BenchmarkOutput content={r.raw_output} />
                </div>
              ) : (
                <p className="text-sm text-ink-muted">No output</p>
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
}
