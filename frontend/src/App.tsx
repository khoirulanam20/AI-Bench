import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/store/auth';
import { ToastProvider } from '@/components/ui/toast';
import ProtectedRoute from '@/components/ProtectedRoute';
import MainLayout from '@/layouts/MainLayout';
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import DashboardPage from '@/pages/DashboardPage';
import PromptsPage from '@/pages/PromptsPage';
import BenchmarksPage from '@/pages/BenchmarksPage';
import ApiKeysPage from '@/pages/ApiKeysPage';
import AdminUsersPage from '@/pages/AdminUsersPage';
import AdminSettingsPage from '@/pages/AdminSettingsPage';

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } },
});

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <MainLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/dashboard" replace />} />
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="prompts" element={<PromptsPage />} />
                <Route path="benchmarks" element={<BenchmarksPage />} />
                <Route path="settings/api-keys" element={<ApiKeysPage />} />
                <Route path="admin/users" element={<AdminUsersPage />} />
                <Route path="admin/settings" element={<AdminSettingsPage />} />
              </Route>
            </Routes>
          </AuthProvider>
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
