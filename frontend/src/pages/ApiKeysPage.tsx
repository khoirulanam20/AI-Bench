import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { Plus, Trash2, TestTube, Key, RefreshCw } from 'lucide-react';
import type { ApiKey } from '@/types';

const PROVIDERS = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'cohere', label: 'Cohere' },
  { value: 'openai_compatible', label: 'OpenAI Compatible (Custom Base URL)' },
];

const PROVIDER_LABELS: Record<string, string> = Object.fromEntries(
  PROVIDERS.map((p) => [p.value, p.label]),
);

const EMPTY_FORM = { provider: '', api_key: '', models: '', base_url: '' };

function parseModelsInput(input: string): string[] {
  return input.split(/[\n,]+/).map((s) => s.trim()).filter(Boolean);
}

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [testing, setTesting] = useState<number | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [pricingStatus, setPricingStatus] = useState<{ count: number; source: string; synced_at: string | null } | null>(null);
  const { addToast } = useToast();

  const fetchKeys = useCallback(() => {
    api.get('/api-keys').then((res) => setKeys(res.data)).finally(() => setLoading(false));
  }, []);

  const fetchPricingStatus = useCallback(() => {
    api.get('/api-keys/pricing').then((res) => setPricingStatus(res.data)).catch(() => {});
  }, []);

  useEffect(() => { fetchKeys(); fetchPricingStatus(); }, [fetchKeys, fetchPricingStatus]);

  const handleSyncPricing = async () => {
    setSyncing(true);
    try {
      const res = await api.post('/api-keys/sync-pricing');
      addToast(`Pricing synced: ${res.data.count} models (${res.data.source})`, 'success');
      fetchPricingStatus();
    } catch (err: any) {
      addToast(err.response?.data?.message || 'Failed to sync pricing', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const handleSave = async () => {
    const models = parseModelsInput(form.models);
    if (!form.provider || !form.api_key) {
      addToast('Provider and API key are required', 'error');
      return;
    }
    if (models.length === 0) {
      addToast('Add at least one model', 'error');
      return;
    }
    if (form.provider === 'openai_compatible' && !form.base_url.trim()) {
      addToast('Base URL wajib untuk provider OpenAI Compatible', 'error');
      return;
    }

    try {
      await api.post('/api-keys', {
        provider: form.provider,
        api_key: form.api_key,
        models,
        base_url: form.base_url.trim() || null,
      });
      addToast('API key saved successfully', 'success');
      setDialogOpen(false);
      setForm(EMPTY_FORM);
      fetchKeys();
      fetchPricingStatus();
    } catch (err: any) {
      addToast(err.response?.data?.message || 'Failed to save API key', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this API key?')) return;
    await api.delete(`/api-keys/${id}`);
    addToast('API key deleted', 'success');
    fetchKeys();
  };

  const handleTest = async (id: number) => {
    setTesting(id);
    try {
      const res = await api.post(`/api-keys/${id}/test`);
      addToast(`Connection OK: ${res.data.response?.substring(0, 80)}...`, 'success');
    } catch (err: any) {
      addToast(err.response?.data?.message || 'Test failed', 'error');
    } finally {
      setTesting(null);
    }
  };

  if (loading) return <div className="text-ink-muted">Loading...</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
        <h1>API Keys</h1>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleSyncPricing} disabled={syncing}>
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing...' : 'Sync Prices'}
          </Button>
          <Button onClick={() => setDialogOpen(true)}><Plus className="h-4 w-4" /> Add API Key</Button>
        </div>
      </div>
      <CardDescription className="mb-2">Manage your AI provider API keys. Keys are encrypted with AES-256 before storage.</CardDescription>
      {pricingStatus && (
        <p className="text-xs text-ink-subdued mb-4">
          Model prices: {pricingStatus.count} models
          {pricingStatus.synced_at ? ` · last sync ${new Date(pricingStatus.synced_at).toLocaleString()}` : ''}
          {pricingStatus.source && pricingStatus.source !== 'none' ? ` · ${pricingStatus.source}` : ''}
          {' '}(Sumopod auto-syncs when base URL berisi sumopod.com)
        </p>
      )}

      {keys.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Key className="h-12 w-12 text-ink-subdued mx-auto mb-4" />
            <p className="text-ink-muted mb-4">No API keys configured</p>
            <Button onClick={() => setDialogOpen(true)}><Plus className="h-4 w-4" /> Add your first API key</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {keys.map((key) => (
            <Card key={key.id}>
              <CardContent className="p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-lg bg-surface-2 flex items-center justify-center shrink-0">
                    <Key className="h-5 w-5 text-ink-muted" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium text-sm">{PROVIDER_LABELS[key.provider] ?? key.provider}</p>
                    {key.base_url && (
                      <p className="text-xs text-ink-subdued truncate">{key.base_url}</p>
                    )}
                    <div className="flex flex-wrap gap-1 mt-1">
                      {(key.models ?? []).map((model) => (
                        <Badge key={model} variant="default" className="text-[10px]">{model}</Badge>
                      ))}
                    </div>
                    <p className="text-xs text-ink-subdued mt-1">Added {new Date(key.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="success">Active</Badge>
                  <Button variant="outline" size="sm" onClick={() => handleTest(key.id)} disabled={testing === key.id}>
                    <TestTube className="h-3.5 w-3.5" />
                    {testing === key.id ? 'Testing...' : 'Test'}
                  </Button>
                  <Button variant="ghost" size="sm" className="text-error" onClick={() => handleDelete(key.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent onClose={() => setDialogOpen(false)}>
          <DialogHeader>
            <DialogTitle>Add API Key</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Provider</Label>
              <Select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })} options={PROVIDERS} placeholder="Select provider..." />
            </div>
            <div className="space-y-2">
              <Label>API Key</Label>
              <Input type="password" value={form.api_key} onChange={(e) => setForm({ ...form, api_key: e.target.value })} placeholder="sk-..." />
            </div>
            <div className="space-y-2">
              <Label>Models</Label>
              <textarea
                className="flex min-h-[80px] w-full rounded-md border border-border bg-canvas px-3 py-2 text-sm font-mono focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                rows={3}
                value={form.models}
                onChange={(e) => setForm({ ...form, models: e.target.value })}
                placeholder="gpt-4o-mini&#10;gpt-4o&#10;my-custom-model"
              />
              <p className="text-xs text-ink-subdued">Satu model per baris atau pisahkan dengan koma</p>
            </div>
            <div className="space-y-2">
              <Label>
                Base URL{form.provider === 'openai_compatible' ? '' : ' (opsional)'}
              </Label>
              <Input
                value={form.base_url}
                onChange={(e) => setForm({ ...form, base_url: e.target.value })}
                placeholder={
                  form.provider === 'openai_compatible'
                    ? 'https://openrouter.ai/api/v1'
                    : 'https://api.openai.com/v1'
                }
                required={form.provider === 'openai_compatible'}
              />
              <p className="text-xs text-ink-subdued">
                {form.provider === 'openai_compatible'
                  ? 'Wajib. Endpoint API kompatibel OpenAI (mis. https://ai.sumopod.com/v1, OpenRouter)'
                  : 'Untuk proxy atau override endpoint default provider'}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>Save Key</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
