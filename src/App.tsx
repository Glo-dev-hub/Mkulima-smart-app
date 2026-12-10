import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { OfflineIndicator } from './components/OfflineIndicator';
import { ProtectedRoute } from './components/ProtectedRoute';
import { PublicLayout } from './layouts/PublicLayout';

import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import { MarketPricesPage } from './pages/MarketPricesPage';
import { KnowledgeCenterPage } from './pages/KnowledgeCenterPage';
import { ConsultationsPage } from './pages/ConsultationsPage';
import { OfflinePage } from './pages/OfflinePage';

const FarmerDashboard = lazy(() =>
  import('./dashboards/FarmerDashboard').then((m) => ({ default: m.FarmerDashboard }))
);
const BuyerDashboard = lazy(() =>
  import('./dashboards/BuyerDashboard').then((m) => ({ default: m.BuyerDashboard }))
);
const ExpertDashboard = lazy(() =>
  import('./dashboards/ExpertDashboard').then((m) => ({ default: m.ExpertDashboard }))
);
const AdminDashboard = lazy(() =>
  import('./dashboards/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);

const RouteFallback = () => (
  <div className="min-h-[60vh] flex items-center justify-center">
    <div className="text-center">
      <div className="h-8 w-8 mx-auto rounded-full border-2 border-[#0E3A26] border-t-transparent animate-spin" />
      <p className="mt-3 text-xs text-slate-600">Loading workspace...</p>
    </div>
  </div>
);

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route
                  path="/"
                  element={
                    <PublicLayout>
                      <LandingPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/auth"
                  element={
                    <PublicLayout>
                      <AuthPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/onboarding"
                  element={
                    <PublicLayout>
                      <ProtectedRoute>
                        <OnboardingPage />
                      </ProtectedRoute>
                    </PublicLayout>
                  }
                />
                <Route
                  path="/marketplace"
                  element={
                    <PublicLayout>
                      <MarketplacePage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/marketplace/:productId"
                  element={
                    <PublicLayout>
                      <ProductDetailsPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/market-prices"
                  element={
                    <PublicLayout>
                      <MarketPricesPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/knowledge"
                  element={
                    <PublicLayout>
                      <KnowledgeCenterPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/consultations"
                  element={
                    <PublicLayout>
                      <ConsultationsPage />
                    </PublicLayout>
                  }
                />
                <Route
                  path="/offline"
                  element={
                    <PublicLayout>
                      <OfflinePage />
                    </PublicLayout>
                  }
                />

                {/* Role-Based Protected Dashboards */}
                <Route
                  path="/dashboard/farmer"
                  element={
                    <ProtectedRoute allowedRoles={['farmer', 'admin']}>
                      <FarmerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard/buyer"
                  element={
                    <ProtectedRoute allowedRoles={['buyer', 'admin']}>
                      <BuyerDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard/expert"
                  element={
                    <ProtectedRoute allowedRoles={['expert', 'admin']}>
                      <ExpertDashboard />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/dashboard/admin"
                  element={
                    <ProtectedRoute allowedRoles={['admin']}>
                      <AdminDashboard />
                    </ProtectedRoute>
                  }
                />

                <Route
                  path="*"
                  element={
                    <PublicLayout>
                      <div className="mx-auto max-w-xl px-4 py-20 text-center">
                        <h1 className="font-display text-4xl font-bold text-[#17201b]">
                          Page Not Found
                        </h1>
                        <p className="mt-2 text-sm text-slate-600">
                          The Mkulima Smart page you requested could not be found.
                        </p>
                        <Link
                          to="/"
                          className="mt-5 inline-flex rounded-lg bg-[#0E3A26] px-5 py-2.5 text-sm font-semibold text-white"
                        >
                          Return Home
                        </Link>
                      </div>
                    </PublicLayout>
                  }
                />
              </Routes>
            </Suspense>
            <OfflineIndicator />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
