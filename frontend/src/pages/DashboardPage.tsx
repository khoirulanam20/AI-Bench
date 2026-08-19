import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Activity, DollarSign, Clock, Key } from 'lucide-react';
import type { DashboardStats, BenchmarkRun } from '@/types';

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentRuns, setRecentRuns] = useState<BenchmarkRun[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard').then((res) => {
      setStats(res.data.stats);
      setRecentRuns(res.data.recent_runs);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="text-ink-muted">Loading dashboard...</div>;

  const statCards = [
    { label: 'Total Benchmarks', value: stats?.total_benchmarks ?? 0, icon: Activity, color: 'text-accent' },
    { label: 'Total Cost', value: `$${(stats?.total_cost ?? 0).toFixed(4)}`, icon: DollarSign, color: 'text-success' },
    { label: 'Avg Latency', value: `${stats?.avg_latency ?? 0}ms`, icon: Clock, color: 'text-warning' },
    { label: 'API Keys', value: stats?.active_api_keys ?? 0, icon: Key, color: 'text-ink-muted' },
  ];

  const statusVariant = (status: string) => {
    if (status === 'completed') return 'success';
    if (status === 'failed') return 'error';
    if (status === 'processing') return 'warning';
    return 'default';
  };

  return (
    <div>
      <h1 className="mb-6">Dashboard</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map((card) => (
          <Card key={card.label}>
            <CardContent className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-ink-muted font-medium uppercase tracking-wider">{card.label}</p>
                  <p className="text-2xl font-bold mt-1">{card.value}</p>
                </div>
                <card.icon className={`h-8 w-8 ${card.color} opacity-60`} />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Recent Benchmarks</CardTitle>
            <Link to="/benchmarks" className="text-sm text-accent hover:underline">View all</Link>
          </div>
        </CardHeader>
        <CardContent>
          {recentRuns.length === 0 ? (
            <p className="text-ink-muted text-sm py-8 text-center">No benchmarks yet. <Link to="/benchmarks" className="text-accent hover:underline">Run your first benchmark</Link></p>
          ) : (
            <div className="space-y-3">
              {recentRuns.map((run) => (
                <div key={run.id} className="flex items-center justify-between py-3 border-b border-border last:border-0">
                  <div>
                    <p className="font-medium text-sm">{(run as any).prompt?.title ?? `Benchmark #${run.id}`}</p>
                    <p className="text-xs text-ink-subdued">{new Date(run.created_at).toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-ink-muted">{(run as any).results_count ?? 0} results</span>
                    <Badge variant={statusVariant(run.status) as any}>{run.status}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
