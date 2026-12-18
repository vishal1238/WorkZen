import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { LandingPage } from '../pages/auth/LandingPage.jsx';
import { LoginPage } from '../pages/auth/LoginPage.jsx';
import { EmployeeDashboard } from '../pages/employee/EmployeeDashboard.jsx';
import { PolicyAssistantPage } from '../pages/employee/PolicyAssistantPage.jsx';
import { HRWorkspace } from '../pages/hr/HRWorkspace.jsx';
import { IssueRadarPage } from '../pages/hr/IssueRadarPage.jsx';
import { ImpactDashboardPage } from '../pages/hr/ImpactDashboardPage.jsx';
import { PoliciesPage } from '../pages/hr/PoliciesPage.jsx';
import { AdminDashboard } from '../pages/admin/AdminDashboard.jsx';

function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0B1220] text-sm text-emerald-400">
        Loading WorkZen...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'EMPLOYEE' ? '/employee' : '/hr/workspace'} replace />;
  }
  return children;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/employee"
        element={
          <ProtectedRoute roles={['EMPLOYEE', 'HR', 'ADMIN']}>
            <EmployeeDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/assistant"
        element={
          <ProtectedRoute roles={['EMPLOYEE', 'HR', 'ADMIN']}>
            <PolicyAssistantPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/hr/workspace"
        element={
          <ProtectedRoute roles={['HR', 'ADMIN']}>
            <HRWorkspace />
          </ProtectedRoute>
        }
      />
      <Route
        path="/hr/radar"
        element={
          <ProtectedRoute roles={['HR', 'ADMIN']}>
            <IssueRadarPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/hr/impact"
        element={
          <ProtectedRoute roles={['HR', 'ADMIN']}>
            <ImpactDashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/hr/policies"
        element={
          <ProtectedRoute roles={['HR', 'ADMIN']}>
            <PoliciesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin"
        element={
          <ProtectedRoute roles={['ADMIN']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
