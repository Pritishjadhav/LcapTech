import React, { Suspense, lazy } from 'react';
import { MotionConfig } from 'framer-motion';
import { Route, Routes } from 'react-router-dom';
import { BackToTop } from './components/BackToTop';
import { CTABand } from './components/CTABand';
import { Contact } from './components/Contact';
import { Footer } from './components/Footer';
import { Hero } from './components/Hero';
import { Industries } from './components/Industries';
import { Mendix } from './components/Mendix';
import { Navbar } from './components/Navbar';
import { PowerBI } from './components/PowerBI';
import { Process } from './components/Process';
import { Services } from './components/Services';
import { Stats } from './components/Stats';
import { TechStrip } from './components/TechStrip';
import { WhyUs } from './components/WhyUs';
import { AuthProvider } from './portal/context/AuthContext';
import {
  FullPageSessionLoader,
  ProtectedRoute,
  PublicRoute,
  RoleBasedRoute,
  RootFallbackRoute,
} from './portal/components/RouteGuards';
import {
  AdminLoginPage,
  EmployeeLoginPage,
  EmployeeSignupPage,
  ForceChangePasswordGate,
  ForgotPasswordPage,
  ManagerActivatePage,
  ManagerLoginPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from './portal/pages/AuthPages';

const EmployeeDashboard = lazy(() =>
  import('./portal/pages/EmployeeDashboard').then((m) => ({ default: m.EmployeeDashboard }))
);
const ManagerDashboard = lazy(() =>
  import('./portal/pages/ManagerDashboard').then((m) => ({ default: m.ManagerDashboard }))
);
const AdminDashboard = lazy(() =>
  import('./portal/pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AdminEmployeeWorkspace = lazy(() =>
  import('./portal/pages/AdminEmployeeWorkspace').then((m) => ({
    default: m.AdminEmployeeWorkspace,
  }))
);
const AdminManagerWorkspace = lazy(() =>
  import('./portal/pages/AdminManagerWorkspace').then((m) => ({
    default: m.AdminManagerWorkspace,
  }))
);

function PublicWebsite() {
  return (
    <>
      <a
        href="#main-content"
        className="visually-hidden focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-3 focus:rounded-xl focus:bg-navy focus:text-white focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>

      <Navbar />

      <main id="main-content">
        <Hero />
        <Stats />
        <TechStrip />
        <Services />
        <PowerBI />
        <Mendix />
        <Industries />
        <WhyUs />
        <Process />
        <CTABand />
        <Contact />
      </main>

      <Footer />
      <BackToTop />
    </>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <Suspense fallback={<FullPageSessionLoader />}>
          <Routes>
          <Route
            path="/"
            element={
              <PublicRoute>
                <PublicWebsite />
              </PublicRoute>
            }
          />
          <Route
            path="/employee/login"
            element={
              <PublicRoute>
                <EmployeeLoginPage />
              </PublicRoute>
            }
          />
          <Route
            path="/employee/signup"
            element={
              <PublicRoute>
                <EmployeeSignupPage />
              </PublicRoute>
            }
          />
          <Route
            path="/employee/dashboard"
            element={
              <ProtectedRoute
                fallbackLogin="/employee/login"
                forcePasswordGate={ForceChangePasswordGate}
              >
                <RoleBasedRoute allowedRoles={['EMPLOYEE']}>
                  <EmployeeDashboard />
                </RoleBasedRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/manager/login"
            element={
              <PublicRoute>
                <ManagerLoginPage />
              </PublicRoute>
            }
          />
          <Route path="/manager/activate" element={<ManagerActivatePage />} />
          <Route
            path="/manager/dashboard"
            element={
              <ProtectedRoute
                fallbackLogin="/manager/login"
                forcePasswordGate={ForceChangePasswordGate}
              >
                <RoleBasedRoute allowedRoles={['MANAGER']}>
                  <ManagerDashboard />
                </RoleBasedRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/login"
            element={
              <PublicRoute>
                <AdminLoginPage />
              </PublicRoute>
            }
          />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute
                fallbackLogin="/admin/login"
                forcePasswordGate={ForceChangePasswordGate}
              >
                <RoleBasedRoute allowedRoles={['ADMIN']}>
                  <AdminDashboard />
                </RoleBasedRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/employees/:employeeId"
            element={
              <ProtectedRoute
                fallbackLogin="/admin/login"
                forcePasswordGate={ForceChangePasswordGate}
              >
                <RoleBasedRoute allowedRoles={['ADMIN']}>
                  <AdminEmployeeWorkspace />
                </RoleBasedRoute>
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/managers/:managerId"
            element={
              <ProtectedRoute
                fallbackLogin="/admin/login"
                forcePasswordGate={ForceChangePasswordGate}
              >
                <RoleBasedRoute allowedRoles={['ADMIN']}>
                  <AdminManagerWorkspace />
                </RoleBasedRoute>
              </ProtectedRoute>
            }
          />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="*" element={<RootFallbackRoute />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </MotionConfig>
  );
}

export default App;
