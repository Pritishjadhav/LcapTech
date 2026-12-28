import React, { Suspense, lazy } from 'react';
import { MotionConfig } from 'framer-motion';
import { Route, Routes } from 'react-router-dom';
import { BackToTop } from './components/BackToTop';
import { Hero } from './components/Hero';
import { Navbar } from './components/Navbar';
import { Stats } from './components/Stats';
import { WinterSnowfall } from './components/WinterSnowfall';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './portal/context/AuthContext';
import {
  FullPageSessionLoader,
  ProtectedRoute,
  PublicRoute,
  RoleBasedRoute,
  RootFallbackRoute,
} from './portal/components/RouteGuards';
const AdminLoginPage = lazy(() =>
  import('./portal/pages/AuthPages').then((m) => ({ default: m.AdminLoginPage }))
);
const EmployeeLoginPage = lazy(() =>
  import('./portal/pages/AuthPages').then((m) => ({ default: m.EmployeeLoginPage }))
);
const EmployeeSignupPage = lazy(() =>
  import('./portal/pages/AuthPages').then((m) => ({ default: m.EmployeeSignupPage }))
);
const ForceChangePasswordGate = lazy(() =>
  import('./portal/pages/AuthPages').then((m) => ({ default: m.ForceChangePasswordGate }))
);
const ForgotPasswordPage = lazy(() =>
  import('./portal/pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage }))
);
const ManagerActivatePage = lazy(() =>
  import('./portal/pages/AuthPages').then((m) => ({ default: m.ManagerActivatePage }))
);
const ManagerLoginPage = lazy(() =>
  import('./portal/pages/AuthPages').then((m) => ({ default: m.ManagerLoginPage }))
);
const ResetPasswordPage = lazy(() =>
  import('./portal/pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage }))
);
const VerifyEmailPage = lazy(() =>
  import('./portal/pages/AuthPages').then((m) => ({ default: m.VerifyEmailPage }))
);

const TechStrip = lazy(() =>
  import('./components/TechStrip').then((m) => ({ default: m.TechStrip }))
);
const CoreOfferings = lazy(() =>
  import('./components/CoreOfferings').then((m) => ({ default: m.CoreOfferings }))
);
const Services = lazy(() =>
  import('./components/Services').then((m) => ({ default: m.Services }))
);
const PowerBI = lazy(() =>
  import('./components/PowerBI').then((m) => ({ default: m.PowerBI }))
);
const Mendix = lazy(() =>
  import('./components/Mendix').then((m) => ({ default: m.Mendix }))
);
const CyberSecurity = lazy(() =>
  import('./components/CyberSecurity').then((m) => ({ default: m.CyberSecurity }))
);
const EnterpriseAI = lazy(() =>
  import('./components/EnterpriseAI').then((m) => ({ default: m.EnterpriseAI }))
);
const Industries = lazy(() =>
  import('./components/Industries').then((m) => ({ default: m.Industries }))
);
const Customers = lazy(() =>
  import('./components/Customers').then((m) => ({ default: m.Customers }))
);
const WhyUs = lazy(() =>
  import('./components/WhyUs').then((m) => ({ default: m.WhyUs }))
);
const Process = lazy(() =>
  import('./components/Process').then((m) => ({ default: m.Process }))
);
const CTABand = lazy(() =>
  import('./components/CTABand').then((m) => ({ default: m.CTABand }))
);
const Contact = lazy(() =>
  import('./components/Contact').then((m) => ({ default: m.Contact }))
);
const Footer = lazy(() =>
  import('./components/Footer').then((m) => ({ default: m.Footer }))
);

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
        <CoreOfferings />
        <Stats />
        <TechStrip />
        <Services />
        <PowerBI />
        <Mendix />
        <CyberSecurity />
        <EnterpriseAI />
        <Industries />
        <Customers />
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
    <ThemeProvider>
      <MotionConfig reducedMotion="user">
      <AuthProvider>
        <WinterSnowfall />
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
    </ThemeProvider>
  );
}

export default App;
