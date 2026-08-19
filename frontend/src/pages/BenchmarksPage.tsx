import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import BenchmarkRunDetail from '@/components/BenchmarkRunDetail';
import { PlayCircle, Trash2, RefreshCw, Radio } from 'lucide-react';
import type { Prompt, BenchmarkRun, AiModelOption, PaginatedResponse } from '@/types';

const isActiveStatus = (s: string) => s === 'pending' || s === 'processing';

const statusVariant = (s: string) =>
  s === 'completed' ? 'success' : s === 'failed' ? 'error' : s === 'processing' ? 'warning' : 'default';

export default function BenchmarksPage() {
  const [searchParams] = useSearchParams();
  const { addToast } = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('run');
  const [running, setRunning] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState<number | null>(null);

  const [form, setForm] = useState({
    prompt_id: searchParams.get('prompt') || '',
    variables: '{}' as string,
    models: [] as string[],
    iterations: 1,
  });

  const { data: prompts = [] } = useQuery({
    queryKey: ['prompts'],
    queryFn: async () => {
      const res = await api.get<PaginatedResponse<Prompt>>('/prompts?per_page=100');
      return res.data.data;
    },
  });

  const { data: availableModels = [] } = useQuery({
    queryKey: ['api-key-models'],
    queryFn: async () => {
      const res = await api.get<AiModelOption[]>('/api-keys/models');
      return res.data;
    },
  });

  const { data: runs = [], isLoading: loading } = useQuery({
    queryKey: ['benchmarks'],
    queryFn: async () => {
      const res = await api.get<PaginatedResponse<BenchmarkRun>>('/benchmarks');
      return res.data.data;
    },
    refetchInterval: (query) => {
      const list = query.state.data ?? [];
      return list.some((r) => isActiveStatus(r.status)) ? 3000 : false;
    },
  });

  const selectedMeta = runs.find((r) => r.id === selectedRunId);
  const shouldPollDetail = selectedMeta ? isActiveStatus(selectedMeta.status) : false;

  const { data: selectedRun } = useQuery({
    queryKey: ['benchmark-run', selectedRunId],
    queryFn: async () => {
      const res = await api.get<BenchmarkRun>(`/benchmarks/${selectedRunId}`);
      return res.data;
    },
    enabled: selectedRunId != null,
    refetchInterval: shouldPollDetail ? 3000 : false,
  });

  const live = runs.some((r) => isActiveStatus(r.status)) || shouldPollDetail;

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
      setSelectedRunId(res.data.id);
      setTab('history');
      queryClient.invalidateQueries({ queryKey: ['benchmarks'] });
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

  const handleDeleteRun = async (id: number) => {
    if (!confirm('Delete this benchmark run?')) return;
    await api.delete(`/benchmarks/${id}`);
    addToast('Benchmark deleted', 'success');
    if (selectedRunId === id) setSelectedRunId(null);
    queryClient.invalidateQueries({ queryKey: ['benchmarks'] });
    queryClient.removeQueries({ queryKey: ['benchmark-run', id] });
  };

  if (loading && tab === 'history' && runs.length === 0) {
    return <div className="text-ink-muted">Loading...</div>;
  }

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
                {availableModels.length === 0 ? (
                  <p className="text-sm text-ink-muted">
                    Belum ada model. Tambahkan API key beserta model di halaman API Keys.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {availableModels.map((model, i) => (
                      <label key={`${model.name}-${model.provider}-${i}`} className={`flex items-center gap-3 p-3 rounded-md border cursor-pointer transition-colors ${form.models.includes(model.name) ? 'border-accent bg-accent/5' : 'border-border hover:bg-surface-1'}`}>
                        <input type="checkbox" checked={form.models.includes(model.name)} onChange={() => toggleModel(model.name)} className="accent-accent" />
                        <span className="text-sm font-medium">{model.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <p className="text-sm text-ink-muted">{runs.length} benchmark runs</p>
              {live && (
                <Badge variant="success" className="gap-1">
                  <Radio className="h-3 w-3 animate-pulse" /> Live
                </Badge>
              )}
            </div>
            <Button variant="outline" size="sm" onClick={() => queryClient.invalidateQueries({ queryKey: ['benchmarks'] })}>
              <RefreshCw className="h-4 w-4" /> Refresh
            </Button>
          </div>

          {runs.length === 0 ? (
            <Card><CardContent className="py-16 text-center text-ink-muted">No benchmark runs yet</CardContent></Card>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-4 min-w-0">
              <div className="space-y-2 max-h-[70vh] overflow-y-auto min-w-0">
                {runs.map((run) => (
                  <button
                    key={run.id}
                    type="button"
                    onClick={() => setSelectedRunId(run.id)}
                    className={`w-full text-left rounded-md border p-3 transition-colors ${selectedRunId === run.id ? 'border-accent bg-accent/5' : 'border-border hover:bg-surface-1'}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-medium text-sm truncate">{run.prompt?.title ?? `Benchmark #${run.id}`}</p>
                      <Badge variant={statusVariant(run.status) as any} className={isActiveStatus(run.status) ? 'animate-pulse' : ''}>
                        {run.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-ink-subdued mt-1">
                      {new Date(run.created_at).toLocaleString()} · {run.results_count ?? 0} results · ${Number(run.total_cost).toFixed(4)}
                    </p>
                  </button>
                ))}
              </div>

              <Card className="min-h-[320px] min-w-0 overflow-hidden">
                {!selectedRunId ? (
                  <CardContent className="py-16 text-center text-ink-muted">Pilih run di kiri untuk melihat hasil</CardContent>
                ) : !selectedRun ? (
                  <CardContent className="py-16 text-center text-ink-muted">Loading results...</CardContent>
                ) : (
                  <>
                    <CardHeader>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <CardTitle>{selectedRun.prompt?.title ?? `Benchmark #${selectedRun.id}`}</CardTitle>
                          <p className="text-xs text-ink-subdued mt-1">
                            {new Date(selectedRun.created_at).toLocaleString()} · ${Number(selectedRun.total_cost).toFixed(4)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge variant={statusVariant(selectedRun.status) as any}>{selectedRun.status}</Badge>
                          <Button variant="ghost" size="sm" className="text-error" onClick={() => handleDeleteRun(selectedRun.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <BenchmarkRunDetail results={selectedRun.results ?? []} />
                    </CardContent>
                  </>
                )}
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
