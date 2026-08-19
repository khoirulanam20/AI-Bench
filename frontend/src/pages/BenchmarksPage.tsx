import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { PlayCircle, Trash2, RefreshCw, Eye } from 'lucide-react';
import type { Prompt, BenchmarkRun, BenchmarkResult } from '@/types';

const AVAILABLE_MODELS = [
  { value: 'gpt-4o', label: 'GPT-4o (OpenAI)' },
  { value: 'gpt-4o-mini', label: 'GPT-4o Mini (OpenAI)' },
  { value: 'claude-sonnet-4-20250514', label: 'Claude Sonnet 4 (Anthropic)' },
  { value: 'claude-3-haiku-20240307', label: 'Claude 3 Haiku (Anthropic)' },
];

export default function BenchmarksPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { addToast } = useToast();

  const [tab, setTab] = useState('run');
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [runs, setRuns] = useState<BenchmarkRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [selectedRun, setSelectedRun] = useState<BenchmarkRun | null>(null);

  const [form, setForm] = useState({
    prompt_id: searchParams.get('prompt') || '',
    variables: '{}' as string,
    models: ['gpt-4o-mini', 'claude-3-haiku-20240307'] as string[],
    iterations: 1,
  });

  const fetchPrompts = useCallback(() => {
    api.get('/prompts?per_page=100').then((res) => setPrompts(res.data.data));
  }, []);

  const fetchRuns = useCallback(() => {
    api.get('/benchmarks').then((res) => setRuns(res.data.data)).finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchPrompts(); fetchRuns(); }, [fetchPrompts, fetchRuns]);

  useEffect(() => {
    const promptId = searchParams.get('prompt');
    if (promptId) {
      setForm((f) => ({ ...f, prompt_id: promptId }));
      setTab('run');
    }
  }, [searchParams]);

  const handleRun = async () => {
    if (!form.prompt_id) { addToast('Select a prompt', 'error'); return; }
    if (form.models.length === 0) { addToast('Select at least one model', 'error'); return; }

    let variables = {};
    try { variables = JSON.parse(form.variables); } catch { addToast('Variables must be valid JSON', 'error'); return; }

    setRunning(true);
    try {
      const res = await api.post('/benchmarks', {
        prompt_id: Number(form.prompt_id),
        variables,
        models: form.models,
        iterations: form.iterations,
      });
      addToast('Benchmark started! It will run in the background.', 'success');
      setTab('history');
      fetchRuns();
    } catch (err: any) {
      addToast(err.response?.data?.message || 'Failed to start benchmark', 'error');
    } finally {
      setRunning(false);
    }
  };

  const toggleModel = (model: string) => {
    setForm((f) => ({
      ...f,
      models: f.models.includes(model)
        ? f.models.filter((m) => m !== model)
        : [...f.models, model],
    }));
  };

  const viewRun = async (runId: number) => {
    const res = await api.get(`/benchmarks/${runId}`);
    setSelectedRun(res.data);
  };

  const handleDeleteRun = async (id: number) => {
    if (!confirm('Delete this benchmark run?')) return;
    await api.delete(`/benchmarks/${id}`);
    addToast('Benchmark deleted', 'success');
    fetchRuns();
  };

  const statusVariant = (s: string) => s === 'completed' ? 'success' : s === 'failed' ? 'error' : s === 'processing' ? 'warning' : 'default';

  return (
    <div>
      <h1 className="mb-6">Benchmarks</h1>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="mb-6">
          <TabsTrigger value="run">Run Benchmark</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>

        <TabsContent value="run">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card>
              <CardHeader><CardTitle>Configuration</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Prompt Template</Label>
                  <Select
                    value={form.prompt_id}
                    onChange={(e) => setForm({ ...form, prompt_id: e.target.value })}
                    options={prompts.map((p) => ({ value: String(p.id), label: p.title }))}
                    placeholder="Select a prompt..."
                  />
                </div>
                <div className="space-y-2">
                  <Label>Variables (JSON)</Label>
                  <textarea
                    className="flex min-h-[80px] w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                    rows={4}
                    value={form.variables}
                    onChange={(e) => setForm({ ...form, variables: e.target.value })}
                    placeholder='{"input_text": "Hello world", "language": "French"}'
                  />
                </div>
                <div className="space-y-2">
                  <Label>Iterations</Label>
                  <Input type="number" min={1} max={10} value={form.iterations} onChange={(e) => setForm({ ...form, iterations: Number(e.target.value) })} />
                </div>
                <Button onClick={handleRun} disabled={running} className="w-full">
                  <PlayCircle className="h-4 w-4" />
                  {running ? 'Starting...' : 'Run Benchmark'}
                </Button>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Select Models</CardTitle></CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {AVAILABLE_MODELS.map((model) => (
                    <label key={model.value} className={`flex items-center gap-3 p-3 rounded-md border cursor-pointer transition-colors ${form.models.includes(model.value) ? 'border-accent bg-accent/5' : 'border-border hover:bg-surface-1'}`}>
                      <input type="checkbox" checked={form.models.includes(model.value)} onChange={() => toggleModel(model.value)} className="accent-accent" />
                      <span className="text-sm font-medium">{model.label}</span>
                    </label>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-ink-muted">{runs.length} benchmark runs</p>
            <Button variant="outline" size="sm" onClick={fetchRuns}><RefreshCw className="h-4 w-4" /> Refresh</Button>
          </div>

          {runs.length === 0 ? (
            <Card><CardContent className="py-16 text-center text-ink-muted">No benchmark runs yet</CardContent></Card>
          ) : (
            <div className="space-y-3">
              {runs.map((run) => (
                <Card key={run.id}>
                  <CardContent className="p-4 flex items-center justify-between">
                    <div>
                      <p className="font-medium text-sm">{(run as any).prompt?.title ?? `Benchmark #${run.id}`}</p>
                      <p className="text-xs text-ink-subdued">{new Date(run.created_at).toLocaleString()} &middot; {(run as any).results_count ?? 0} results &middot; ${(Number(run.total_cost)).toFixed(4)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={statusVariant(run.status) as any}>{run.status}</Badge>
                      <Button variant="ghost" size="sm" onClick={() => viewRun(run.id)}><Eye className="h-4 w-4" /></Button>
                      <Button variant="ghost" size="sm" className="text-error" onClick={() => handleDeleteRun(run.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {selectedRun && (
            <Card className="mt-6">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle>Benchmark #{selectedRun.id} Results</CardTitle>
                  <Button variant="ghost" size="sm" onClick={() => setSelectedRun(null)}>Close</Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border">
                        <th className="text-left py-2 px-3 text-xs font-semibold text-ink-muted uppercase">Model</th>
                        <th className="text-left py-2 px-3 text-xs font-semibold text-ink-muted uppercase">Status</th>
                        <th className="text-right py-2 px-3 text-xs font-semibold text-ink-muted uppercase">Latency</th>
                        <th className="text-right py-2 px-3 text-xs font-semibold text-ink-muted uppercase">Tokens</th>
                        <th className="text-right py-2 px-3 text-xs font-semibold text-ink-muted uppercase">Cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedRun.results ?? []).map((r: BenchmarkResult) => (
                        <tr key={r.id} className="border-b border-border-subtle">
                          <td className="py-2.5 px-3 font-mono text-xs">{r.model_name}</td>
                          <td className="py-2.5 px-3"><Badge variant={r.status === 'success' ? 'success' : 'error'}>{r.status}</Badge></td>
                          <td className="py-2.5 px-3 text-right">{r.latency_ms ? `${r.latency_ms}ms` : '-'}</td>
                          <td className="py-2.5 px-3 text-right text-xs">{r.prompt_tokens ?? 0} / {r.completion_tokens ?? 0}</td>
                          <td className="py-2.5 px-3 text-right">${(Number(r.cost ?? 0)).toFixed(6)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {selectedRun.results?.some((r: BenchmarkResult) => r.raw_output) && (
                  <div className="mt-4 space-y-3">
                    <h3 className="text-sm font-semibold">Output Comparison</h3>
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                      {selectedRun.results?.filter((r: BenchmarkResult) => r.raw_output).map((r: BenchmarkResult) => (
                        <div key={r.id} className="border border-border rounded-md p-3">
                          <p className="text-xs font-mono font-semibold text-accent mb-2">{r.model_name}</p>
                          <p className="text-xs text-ink-muted whitespace-pre-wrap">{r.raw_output}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
