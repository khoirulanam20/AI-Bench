import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '@/store/auth';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  LayoutDashboard, FileText, PlayCircle, Key, Users, LogOut, Settings
} from 'lucide-react';

const navItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/prompts', icon: FileText, label: 'Prompts' },
  { to: '/benchmarks', icon: PlayCircle, label: 'Benchmarks' },
  { to: '/settings/api-keys', icon: Key, label: 'API Keys' },
];

const adminItems = [
  { to: '/admin/users', icon: Users, label: 'Users' },
  { to: '/admin/settings', icon: Settings, label: 'Settings' },
];

export default function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen">
      <aside className="w-60 bg-surface-1 border-r border-border flex flex-col fixed h-full">
        <div className="p-5">
          <h1 className="text-lg font-bold text-ink">AI Bench</h1>
          <p className="text-xs text-ink-subdued mt-0.5">Benchmark Platform</p>
        </div>
        <Separator />
        <nav className="flex-1 p-3 space-y-0.5">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                  isActive
                    ? 'bg-surface-2 text-ink font-medium border-l-2 border-accent'
                    : 'text-ink-muted hover:text-ink hover:bg-surface-2'
                }`
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}

          {user?.role === 'admin' && (
            <>
              <Separator className="my-3" />
              <p className="px-3 py-1 text-xs font-semibold text-ink-subdued uppercase tracking-wider">Admin</p>
              {adminItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                      isActive
                        ? 'bg-surface-2 text-ink font-medium border-l-2 border-accent'
                        : 'text-ink-muted hover:text-ink hover:bg-surface-2'
                    }`
                  }
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </NavLink>
              ))}
            </>
          )}
        </nav>
        <Separator />
        <div className="p-4">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-8 w-8 rounded-full bg-accent/10 flex items-center justify-center text-accent font-semibold text-sm">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{user?.name}</p>
              <p className="text-xs text-ink-subdued truncate">{user?.role}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" className="w-full justify-start text-ink-muted" onClick={handleLogout}>
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>
      </aside>
      <main className="flex-1 ml-60 bg-canvas min-w-0 overflow-x-hidden">
        <div className="p-8 min-w-0">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
