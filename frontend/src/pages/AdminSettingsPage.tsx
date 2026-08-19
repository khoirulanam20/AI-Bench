import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { DollarSign, Save } from 'lucide-react';

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState({
    budget_alert_threshold: 100,
    monthly_budget_limit: 500,
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const { addToast } = useToast();

  useEffect(() => {
    api.get('/admin/settings').then((res) => {
      setSettings(res.data);
    }).finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    try {
      await api.put('/admin/settings', settings);
      addToast('Settings saved', 'success');
    } catch (err: any) {
      addToast(err.response?.data?.message || 'Failed to save', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="text-ink-muted">Loading settings...</div>;

  return (
    <div>
      <h1 className="mb-6">Admin Settings</h1>
      <Card className="max-w-xl">
        <CardHeader>
          <div className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-accent" />
            <CardTitle>Budget Configuration</CardTitle>
          </div>
          <CardDescription>Set global budget limits for API usage across all users</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Budget Alert Threshold (USD)</Label>
            <Input
              type="number"
              min={0}
              step={0.01}
              value={settings.budget_alert_threshold}
              onChange={(e) => setSettings({ ...settings, budget_alert_threshold: Number(e.target.value) })}
            />
            <p className="text-xs text-ink-subdued">Show warning when user's monthly spending reaches this amount</p>
          </div>
          <div className="space-y-2">
            <Label>Monthly Budget Limit (USD)</Label>
            <Input
              type="number"
              min={0}
              step={0.01}
              value={settings.monthly_budget_limit}
              onChange={(e) => setSettings({ ...settings, monthly_budget_limit: Number(e.target.value) })}
            />
            <p className="text-xs text-ink-subdued">Block new benchmarks when user's monthly spending exceeds this limit</p>
          </div>
          <Button onClick={handleSave} disabled={saving} className="w-full">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Settings'}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
