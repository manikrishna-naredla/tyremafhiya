/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import {BrowserRouter, Routes, Route} from 'react-router-dom';
import {LanguageProvider} from './i18n/translations';
import {ToastProvider} from './components/ToastContext';
import {AuthProvider} from './context/AuthContext';
import {OfflineIndicator} from './components/OfflineIndicator';
import {OfferPage} from './pages/OfferPage';
import {VoucherPage} from './pages/VoucherPage';
import {AdminLoginPage} from './pages/admin/AdminLoginPage';
import {AdminLayout} from './components/admin/AdminLayout';
import {AdminDashboardPage} from './pages/admin/AdminDashboardPage';
import {AdminCouponsPage} from './pages/admin/AdminCouponsPage';
import {AdminCustomersPage} from './pages/admin/AdminCustomersPage';
import {AdminBookingsPage} from './pages/admin/AdminBookingsPage';
import {AdminVisitsPage} from './pages/admin/AdminVisitsPage';
import {AdminSettingsPage} from './pages/admin/AdminSettingsPage';
import {NotFoundPage} from './pages/NotFoundPage';

class AppErrorBoundary extends React.Component<
  {children: React.ReactNode},
  {hasError: boolean; message: string}
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error) {
    return {hasError: true, message: error.message};
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-6 text-center">
          <h1 className="customer-section-title text-3xl text-[#ffd60a]">Something went wrong</h1>
          <p className="text-xs text-neutral-400 mt-2 max-w-md">{this.state.message}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 px-4 py-2 rounded-lg bg-[#ffd60a] text-black font-bold text-xs uppercase cursor-pointer"
          >
            Reload Application
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <OfflineIndicator />
              <Routes>
                {/* Default entry renders Tyre Mafia Siddipet's New Year Special Offer */}
                <Route path="/" element={<OfferPage />} />
                <Route path="/o/:tenantSlug/:couponSlug" element={<OfferPage />} />
                <Route path="/pass/:passId" element={<VoucherPage />} />

                {/* Business Owner & Staff Portal */}
                <Route path="/admin/login" element={<AdminLoginPage />} />
                <Route path="/admin" element={<AdminLayout />}>
                  <Route index element={<AdminDashboardPage />} />
                  <Route path="coupons" element={<AdminCouponsPage />} />
                  <Route path="coupons/new" element={<AdminCouponsPage />} />
                  <Route path="coupons/:id" element={<AdminCouponsPage />} />
                  <Route path="customers" element={<AdminCustomersPage />} />
                  <Route path="bookings" element={<AdminBookingsPage />} />
                  <Route path="visits" element={<AdminVisitsPage />} />
                  <Route path="settings" element={<AdminSettingsPage />} />
                </Route>

                {/* 404 Catch-All */}
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </AppErrorBoundary>
  );
}
