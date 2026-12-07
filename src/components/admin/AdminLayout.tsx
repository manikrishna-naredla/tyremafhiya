import React, {useState} from 'react';
import {NavLink, Navigate, Link, Outlet} from 'react-router-dom';
import {
  LayoutDashboard,
  Ticket,
  Users,
  ClipboardList,
  QrCode,
  Settings,
  ExternalLink,
  LogOut,
  Moon,
  Sun,
  Building2,
  Plus,
} from 'lucide-react';
import {useAuth} from '../../context/AuthContext';
import {PWAInstallButton} from '../PWAInstallButton';
import {useDynamicFavicon} from '../AutomotiveIcons';

export function AdminLayout() {
  const {token, user, tenant, allTenants, switchTenant, logout, loading} = useAuth();
  const [darkMode, setDarkMode] = useState(false);
  useDynamicFavicon(tenant?.faviconUrl, tenant?.logoUrl);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f8fa] flex items-center justify-center text-xs text-neutral-500">
        Loading workspace...
      </div>
    );
  }

  if (!token || !user || !tenant) {
    return <Navigate to="/admin/login" replace />;
  }

  const navItems = [
    {to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true},
    {to: '/admin/coupons', label: 'Coupons', icon: Ticket, end: false},
    {to: '/admin/customers', label: 'Customers', icon: Users, end: false},
    {to: '/admin/bookings', label: 'Bookings', icon: ClipboardList, end: false},
    {to: '/admin/visits', label: 'Visits', icon: QrCode, end: false},
    {to: '/admin/settings', label: 'Settings', icon: Settings, end: false},
  ];

  return (
    <div className={darkMode ? 'dark' : ''}>
      <div className="min-h-screen bg-[#f7f8fa] dark:bg-neutral-950 text-[#111827] dark:text-neutral-100 transition-colors">
        {/* Top Header matching admin.html */}
        <header className="bg-white dark:bg-neutral-900 border-b border-[#e5e7eb] dark:border-neutral-800 px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-2.5">
            {tenant.logoUrl && tenant.logoUrl !== '/icon.svg' ? (
              <img
                src={tenant.logoUrl}
                alt={tenant.brandName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-md object-cover border border-neutral-300 dark:border-neutral-700 shrink-0"
              />
            ) : (
              <span className="w-2.5 h-2.5 rounded-full bg-[#ffd60a] border-2 border-[#111827] dark:border-white shrink-0" />
            )}
            <div className="font-bold text-base tracking-tight">
              CouponHub · <span>{tenant.brandName}</span>
            </div>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 uppercase">
              {user.role}
            </span>

            {allTenants.length > 1 && (
              <div className="inline-flex items-center gap-1 ml-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg px-2 py-1">
                <Building2 className="w-3.5 h-3.5 text-neutral-500" />
                <select
                  value={tenant.id}
                  onChange={(e) => void switchTenant(e.target.value)}
                  className="text-xs font-semibold bg-transparent outline-none cursor-pointer"
                  aria-label="Switch Tenant"
                >
                  {allTenants.map((t) => (
                    <option key={t.id} value={t.id} className="text-black">
                      {t.brandName}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* Primary Navigation Tabs */}
          <nav className="flex flex-wrap items-center gap-1 order-3 lg:order-2 w-full lg:w-auto pt-2 lg:pt-0 border-t lg:border-t-0 border-neutral-100 dark:border-neutral-800">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({isActive}) =>
                    `px-3 py-1.5 rounded-lg text-[13px] font-medium inline-flex items-center gap-1.5 transition-colors ${
                      isActive
                        ? 'bg-[#111827] text-white dark:bg-[#ffd60a] dark:text-black font-semibold'
                        : 'text-[#6b7280] dark:text-neutral-400 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                    }`
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>

          {/* Right Utilities */}
          <div className="flex items-center gap-2 order-2 lg:order-3">
            <Link
              to="/admin/coupons"
              className="px-2.5 py-1.5 rounded-lg bg-[#e03131] hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors"
              title="Create a New Coupon or Annual Pass"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Coupon</span>
            </Link>

            <PWAInstallButton variant={darkMode ? 'dark' : 'light'} />

            <Link
              to={`/o/${tenant.slug}/new-year-special-offer`}
              className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold hover:bg-neutral-50 dark:hover:bg-neutral-700 inline-flex items-center gap-1"
              title="Open Public Customer Offer Page"
            >
              <span>Public Offer</span>
              <ExternalLink className="w-3 h-3" />
            </Link>

            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              className="p-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 hover:bg-neutral-100 cursor-pointer"
              title="Toggle Dark / Light Theme"
              aria-label="Toggle Theme"
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#ffd60a]" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center gap-1 cursor-pointer"
              title="Sign Out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        {/* Main Content Container */}
        <main className="max-w-[1160px] mx-auto px-4 md:px-6 py-5">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
