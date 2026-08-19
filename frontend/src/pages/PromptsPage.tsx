import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/toast';
import { Plus, Star, Edit, Trash2, Copy, PlayCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Prompt } from '@/types';

export default function PromptsPage() {
  const [prompts, setPrompts] = useState<Prompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Prompt | null>(null);
  const [form, setForm] = useState({ title: '', content: '', variables: '' });
  const { addToast } = useToast();
  const navigate = useNavigate();

  const fetchPrompts = useCallback(() => {
    api.get('/prompts').then((res) => {
      setPrompts(res.data.data);
    }).finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchPrompts(); }, [fetchPrompts]);

  const openCreate = () => {
    setEditing(null);
    setForm({ title: '', content: '', variables: '' });
    setDialogOpen(true);
  };

  const openEdit = (prompt: Prompt) => {
    setEditing(prompt);
    setForm({
      title: prompt.title,
      content: prompt.content,
      variables: prompt.variables ? Object.keys(prompt.variables).join(', ') : '',
    });
    setDialogOpen(true);
  };

  const handleSave = async () => {
    const variablesObj: Record<string, string> = {};
    if (form.variables) {
      form.variables.split(',').map(v => v.trim()).filter(Boolean).forEach(v => { variablesObj[v] = ''; });
    }
    try {
      if (editing) {
        await api.put(`/prompts/${editing.id}`, { ...form, variables: variablesObj });
        addToast('Prompt updated', 'success');
      } else {
        await api.post('/prompts', { ...form, variables: variablesObj });
        addToast('Prompt created', 'success');
      }
      setDialogOpen(false);
      fetchPrompts();
    } catch (err: any) {
      addToast(err.response?.data?.message || 'Failed to save prompt', 'error');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this prompt?')) return;
    await api.delete(`/prompts/${id}`);
    addToast('Prompt deleted', 'success');
    fetchPrompts();
  };

  const handleToggleFavorite = async (id: number) => {
    await api.post(`/prompts/${id}/favorite`);
    fetchPrompts();
  };

  const handleDuplicate = async (prompt: Prompt) => {
    await api.post('/prompts', {
      title: `${prompt.title} (Copy)`,
      content: prompt.content,
      variables: prompt.variables,
    });
    addToast('Prompt duplicated', 'success');
    fetchPrompts();
  };

  if (loading) return <div className="text-ink-muted">Loading prompts...</div>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1>Prompt Templates</h1>
        <Button onClick={openCreate}><Plus className="h-4 w-4" /> New Prompt</Button>
      </div>

      {prompts.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <p className="text-ink-muted mb-4">No prompts yet</p>
            <Button onClick={openCreate}><Plus className="h-4 w-4" /> Create your first prompt</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {prompts.map((prompt) => (
            <Card key={prompt.id} className="group hover:shadow-elevated transition-shadow">
              <CardContent className="p-5">
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-semibold text-sm flex-1 truncate pr-2">{prompt.title}</h3>
                  <button onClick={() => handleToggleFavorite(prompt.id)} className="shrink-0">
                    <Star className={`h-4 w-4 ${prompt.is_favorite ? 'fill-warning text-warning' : 'text-ink-subdued'}`} />
                  </button>
                </div>
                <p className="text-xs text-ink-muted line-clamp-3 mb-3 font-mono">{prompt.content}</p>
                {prompt.variables && Object.keys(prompt.variables).length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {Object.keys(prompt.variables).map((v) => (
                      <Badge key={v} variant="accent" className="text-[10px]">{`{{${v}}}`}</Badge>
                    ))}
                  </div>
                )}
                <div className="flex items-center gap-2 pt-2 border-t border-border-subtle">
                  <Button variant="ghost" size="sm" onClick={() => navigate(`/benchmarks?prompt=${prompt.id}`)}>
                    <PlayCircle className="h-3.5 w-3.5" /> Run
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(prompt)}>
                    <Edit className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleDuplicate(prompt)}>
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                  <Button variant="ghost" size="sm" className="text-error hover:text-error" onClick={() => handleDelete(prompt.id)}>
                    <Trash2 className="h-3.5 w-3.5" />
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
            <DialogTitle>{editing ? 'Edit Prompt' : 'New Prompt'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g., Translation Prompt" />
            </div>
            <div className="space-y-2">
              <Label>Content</Label>
              <Textarea rows={6} value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="Write your prompt template here. Use {{variable}} for dynamic values." />
            </div>
            <div className="space-y-2">
              <Label>Variables (comma-separated)</Label>
              <Input value={form.variables} onChange={(e) => setForm({ ...form, variables: e.target.value })} placeholder="e.g., input_text, language, tone" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave}>{editing ? 'Update' : 'Create'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
