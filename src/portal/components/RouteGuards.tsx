import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { UserRole } from '../types';

export function dashboardPathForRole(role: UserRole): string {
  if (role === 'ADMIN') return '/admin/dashboard';
  if (role === 'MANAGER') return '/manager/dashboard';
  return '/employee/dashboard';
}

export function loginPathForRole(role?: UserRole | null): string {
  if (role === 'ADMIN') return '/admin/login';
  if (role === 'MANAGER') return '/manager/login';
  return '/employee/login';
}

export function FullPageSessionLoader({ message = 'Verifying session...' }: { message?: string }) {
  return (
    <div className="min-h-[100dvh] w-full bg-[#FFFFFF] flex flex-col items-center justify-center p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE]">
          <Loader2 className="w-6 h-6 animate-spin text-[#2458DB]" />
        </div>
        <p className="text-sm font-medium text-[#64748B]">{message}</p>
      </div>
    </div>
  );
}

/**
 * Wraps public website routes and login/signup pages.
 * While validating session, renders a clean loader so authenticated users never flash public content.
 * Authenticated users are strictly redirected to their respective role dashboards.
 */
export function PublicRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <FullPageSessionLoader />;
  }

  if (user) {
    return <Navigate to={dashboardPathForRole(user.role)} replace />;
  }

  return <>{children}</>;
}

/**
 * Ensures user has an active authenticated session before entering protected portal areas.
 */
export function ProtectedRoute({
  children,
  fallbackLogin = '/employee/login',
  forcePasswordGate,
}: {
  children: React.ReactNode;
  fallbackLogin?: string;
  forcePasswordGate?: React.ComponentType;
}) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return <FullPageSessionLoader />;
  }

  if (!user) {
    return <Navigate to={fallbackLogin} state={{ from: location.pathname }} replace />;
  }

  if (user.mustChangePassword && forcePasswordGate) {
    const Gate = forcePasswordGate;
    return <Gate />;
  }

  return <>{children}</>;
}

/**
 * Restricts a route strictly to users whose role matches `allowedRoles`.
 * Unauthorized roles are redirected back to their own role dashboard cleanly.
 */
export function RoleBasedRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const { user, loading } = useAuth();

  if (loading) {
    return <FullPageSessionLoader />;
  }

  if (!user) {
    const primaryRole = allowedRoles[0]?.toLowerCase() || 'employee';
    return <Navigate to={`/${primaryRole}/login`} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={dashboardPathForRole(user.role)} replace />;
  }

  return <>{children}</>;
}

/**
 * Catch-all fallback: keeps authenticated users inside their dashboard, and unauthenticated users at homepage.
 */
export function RootFallbackRoute() {
  const { user, loading } = useAuth();

  if (loading) {
    return <FullPageSessionLoader />;
  }

  if (user) {
    return <Navigate to={dashboardPathForRole(user.role)} replace />;
  }

  return <Navigate to="/" replace />;
}

