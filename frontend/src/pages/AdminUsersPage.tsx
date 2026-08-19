import { useEffect, useState, useCallback } from 'react';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/toast';
import { Trash2, Shield, User } from 'lucide-react';
import type { User as UserType } from '@/types';

export default function AdminUsersPage() {
  const [users, setUsers] = useState<(UserType & { benchmark_runs_count: number; api_keys_count: number })[]>([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToast();

  const fetchUsers = useCallback(() => {
    api.get('/admin/users').then((res) => setUsers(res.data.data)).finally(() => setLoading(false));
  }, []);

  useEffect(() => { fetchUsers(); }, [fetchUsers]);

  const handleToggleRole = async (userId: number, currentRole: string) => {
    const newRole = currentRole === 'admin' ? 'developer' : 'admin';
    await api.put(`/admin/users/${userId}`, { role: newRole });
    addToast(`Role changed to ${newRole}`, 'success');
    fetchUsers();
  };

  const handleDelete = async (userId: number) => {
    if (!confirm('Delete this user and all their data?')) return;
    await api.delete(`/admin/users/${userId}`);
    addToast('User deleted', 'success');
    fetchUsers();
  };

  if (loading) return <div className="text-ink-muted">Loading users...</div>;

  return (
    <div>
      <h1 className="mb-6">User Management</h1>
      <div className="space-y-3">
        {users.map((user) => (
          <Card key={user.id}>
            <CardContent className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-full bg-accent/10 flex items-center justify-center text-accent font-semibold">
                  {user.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <p className="font-medium text-sm">{user.name}</p>
                  <p className="text-xs text-ink-subdued">{user.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right text-xs text-ink-muted">
                  <p>{user.benchmark_runs_count} runs</p>
                  <p>{user.api_keys_count} API keys</p>
                </div>
                <Badge variant={user.role === 'admin' ? 'accent' : 'default'}>{user.role}</Badge>
                <Button variant="outline" size="sm" onClick={() => handleToggleRole(user.id, user.role)}>
                  <Shield className="h-3.5 w-3.5" /> Toggle Role
                </Button>
                <Button variant="ghost" size="sm" className="text-error" onClick={() => handleDelete(user.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
