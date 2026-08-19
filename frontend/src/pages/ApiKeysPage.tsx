import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { Plus, Trash2, TestTube, Key } from 'lucide-react';
import type { ApiKey } from '@/types';

const PROVIDERS = [
  { value: 'openai', label: 'OpenAI' },
  { value: 'anthropic', label: 'Anthropic' },
  { value: 'cohere', label: 'Cohere' },
];

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState({ provider: '', api_key: '' });
  const [testing, setTesting] = useState<number | null>(null);
  const { addToast } = useToast();

  const fetchKeys = useCallback(() => {
    api.get('/api-keys').then((res) => setKeys(res.data)).finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchKeys(); }, [fetchKeys]);

  const handleSave = async () => {
    try {
      await api.post('/api-keys', form);
      addToast('API key saved successfully', 'success');
      setDialogOpen(false);
      setForm({ provider: '', api_key: '' });
      fetchKeys();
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
      <div className="flex items-center justify-between mb-6">
        <h1>API Keys</h1>
        <Button onClick={() => setDialogOpen(true)}><Plus className="h-4 w-4" /> Add API Key</Button>
      </div>
      <CardDescription className="mb-4">Manage your AI provider API keys. Keys are encrypted with AES-256 before storage.</CardDescription>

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
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-surface-2 flex items-center justify-center">
                    <Key className="h-5 w-5 text-ink-muted" />
                  </div>
                  <div>
                    <p className="font-medium text-sm capitalize">{key.provider}</p>
                    <p className="text-xs text-ink-subdued">Added {new Date(key.created_at).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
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
