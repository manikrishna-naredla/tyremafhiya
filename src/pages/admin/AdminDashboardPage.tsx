import React, {useState, useEffect, useCallback} from 'react';
import {Sparkles, RotateCcw, Loader2, Calendar} from 'lucide-react';
import {useAuth} from '../../context/AuthContext';
import {formatDateIST, formatINR} from '../../types/models';
import {useToast} from '../../components/ToastContext';

interface DashboardResponse {
  kpis: {
    pageViews: number;
    passesSold: number;
    revenue: number;
    conversionRate: number;
    uniqueCustomers: number;
    shopVisits: number;
    repeatCustomers: number;
    repeatPercent: number;
  };
  monthlySeries: Array<{month: string; bookings: number; revenue: number; visits: number}>;
  onlineVsOffline: Array<{label: string; count: number}>;
  bySource: Array<{source: string; count: number}>;
  byService: Array<{service: string; count: number}>;
  topRepeatCustomers: Array<{
    name: string;
    mobile: string;
    email: string;
    passes: number;
    visits: number;
    spent: number;
    lastVisit: string;
  }>;
}

export function AdminDashboardPage() {
  const {authFetch, hasDemoData, refreshSession, user} = useAuth();
  const {showToast} = useToast();

  const [days, setDays] = useState<number>(365);
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [togglingDemo, setTogglingDemo] = useState(false);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch(`/api/admin/dashboard?range=${days}`);
      if (res.ok) {
        const json = (await res.json()) as DashboardResponse;
        setData(json);
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch, days]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleToggleDemoData = async (enableDemo: boolean) => {
    setTogglingDemo(true);
    try {
      const res = await authFetch('/api/admin/seed-demo', {
        method: 'POST',
        body: JSON.stringify({mode: enableDemo ? 'demo' : 'clean'}),
      });
      if (res.ok) {
        await refreshSession();
        await loadDashboard();
        showToast(
          enableDemo ? 'Sample Demo Data Loaded' : 'Reset to Clean Production State',
          enableDemo
            ? 'Loaded realistic passes, shop visits, and historical analytics.'
            : 'Removed all demo records. Tenant and real coupon remain clean.'
        );
      }
    } finally {
      setTogglingDemo(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[#6b7280]">
        <Loader2 className="w-6 h-6 animate-spin text-neutral-700" />
        <span>Loading analytics...</span>
      </div>
    );
  }

  const {kpis, monthlySeries, onlineVsOffline, bySource, byService, topRepeatCustomers} = data;
  const recentMonths = monthlySeries.slice(-6);
  const maxMonthCount = Math.max(1, ...recentMonths.map((m) => m.bookings));
  const maxSourceVal = Math.max(1, ...bySource.map((e) => e.count));
  const maxServiceVal = Math.max(1, ...byService.map((e) => e.count));

  const onlineCount = onlineVsOffline[0]?.count || 0;
  const offlineCount = onlineVsOffline[1]?.count || 0;
  const onlinePct = kpis.passesSold ? Math.round((onlineCount / kpis.passesSold) * 100) : 0;
  const offlinePct = kpis.passesSold ? Math.round((offlineCount / kpis.passesSold) * 100) : 0;

  return (
    <div>
      {/* Top Action Bar: Date Filter + Clean Production / Demo Data Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-[#6b7280]" />
          <span className="text-xs font-semibold text-[#6b7280]">Period:</span>
          {[
            {label: 'Last 30 Days', val: 30},
            {label: 'Last 90 Days', val: 90},
            {label: 'Last 365 Days (All)', val: 365},
          ].map((opt) => (
            <button
              key={opt.val}
              type="button"
              onClick={() => setDays(opt.val)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border ${
                days === opt.val
                  ? 'bg-[#111827] text-white border-[#111827] dark:bg-[#ffd60a] dark:text-black dark:border-[#ffd60a]'
                  : 'bg-white dark:bg-neutral-900 text-[#6b7280] border-[#e5e7eb] dark:border-neutral-800'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {user?.role === 'owner' && (
          <div className="flex items-center gap-2">
            {!hasDemoData && kpis.passesSold === 0 ? (
              <button
                type="button"
                disabled={togglingDemo}
                onClick={() => void handleToggleDemoData(true)}
                className="px-3 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                title="Seed sample demo data (--demo mode) to preview charts and repeat customer tables"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{togglingDemo ? 'Loading...' : 'Load Sample Demo Data'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={togglingDemo}
                onClick={() => void handleToggleDemoData(false)}
                className="px-3 py-1.5 rounded-lg bg-white dark:bg-neutral-900 hover:bg-neutral-100 text-neutral-700 dark:text-neutral-300 border border-[#e5e7eb] dark:border-neutral-700 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {togglingDemo ? 'Resetting...' : 'Reset to Clean Production (0 Fake Data)'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 7 KPI Cards matching admin.html */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 mb-4">
        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3.5">
          <div className="text-xs text-[#6b7280]">Page views</div>
          <div className="text-[22px] font-bold mt-1">{kpis.pageViews.toLocaleString('en-IN')}</div>
          <div className="text-[11px] text-[#6b7280] mt-0.5">Offer link opens</div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3.5">
          <div className="text-xs text-[#6b7280]">Bookings / Passes</div>
          <div className="text-[22px] font-bold mt-1">{kpis.passesSold}</div>
          <div className="text-[11px] text-[#6b7280] mt-0.5">
            {onlineCount} online · {offlineCount} walk-in
          </div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3.5">
          <div className="text-xs text-[#6b7280]">Revenue</div>
          <div className="text-[22px] font-bold mt-1">{formatINR(kpis.revenue)}</div>
          <div className="text-[11px] text-[#6b7280] mt-0.5">Paid passes</div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3.5">
          <div className="text-xs text-[#6b7280]">Conversion</div>
          <div className="text-[22px] font-bold mt-1">{kpis.conversionRate}%</div>
          <div className="text-[11px] text-[#6b7280] mt-0.5">Views → bookings</div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3.5">
          <div className="text-xs text-[#6b7280]">Unique customers</div>
          <div className="text-[22px] font-bold mt-1">{kpis.uniqueCustomers}</div>
          <div className="text-[11px] text-[#6b7280] mt-0.5">By mobile number</div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3.5">
          <div className="text-xs text-[#6b7280]">Shop visits</div>
          <div className="text-[22px] font-bold mt-1">{kpis.shopVisits}</div>
          <div className="text-[11px] text-[#6b7280] mt-0.5">Service redemptions</div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3.5">
          <div className="text-xs text-[#6b7280]">Repeat customers</div>
          <div className="text-[22px] font-bold mt-1">{kpis.repeatCustomers}</div>
          <div className="text-[11px] text-[#6b7280] mt-0.5">
            {kpis.repeatPercent}% of customers
          </div>
        </div>
      </div>

      {/* Row 1: Bookings per month & Online vs Offline */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mb-3.5">
        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4">
          <h3 className="text-[15px] font-semibold mb-2.5">Bookings per month</h3>
          <div className="flex items-end gap-2.5 h-[140px] pt-4 pb-1 px-1 border-b border-[#e5e7eb] dark:border-neutral-800">
            {recentMonths.map((m, idx) => {
              const heightPx = Math.max(6, Math.round((m.bookings / maxMonthCount) * 105));
              return (
                <div key={`${m.month}-${idx}`} className="flex-1 flex flex-col items-center gap-1">
                  <div className="text-[11px] font-semibold">{m.bookings}</div>
                  <div
                    className="w-full max-w-[36px] bg-[#111827] dark:bg-[#ffd60a] rounded-t-md transition-all"
                    style={{height: `${heightPx}px`}}
                  />
                  <div className="text-[11px] text-[#6b7280]">{m.month}</div>
                </div>
              );
            })}
          </div>
          <div className="text-xs text-[#6b7280] mt-2">
            Online + walk-in passes sold each month
          </div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4">
          <h3 className="text-[15px] font-semibold mb-2.5">Online vs Offline bookings</h3>
          <div className="space-y-2.5 mt-3">
            <div className="flex items-center gap-2.5 text-xs">
              <div className="w-[150px] text-[#6b7280]">Online (link / QR)</div>
              <div className="flex-1 bg-[#f3f4f6] dark:bg-neutral-800 rounded-md h-2.5 overflow-hidden">
                <div
                  className="bg-[#111827] dark:bg-[#ffd60a] h-full transition-all"
                  style={{width: `${onlinePct}%`}}
                />
              </div>
              <div className="w-[70px] text-right font-semibold">
                {onlineCount} ({onlinePct}%)
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-xs">
              <div className="w-[150px] text-[#6b7280]">Offline (walk-in)</div>
              <div className="flex-1 bg-[#f3f4f6] dark:bg-neutral-800 rounded-md h-2.5 overflow-hidden">
                <div
                  className="bg-[#111827] dark:bg-[#ffd60a] h-full transition-all"
                  style={{width: `${offlinePct}%`}}
                />
              </div>
              <div className="w-[70px] text-right font-semibold">
                {offlineCount} ({offlinePct}%)
              </div>
            </div>
          </div>
          <div className="text-xs text-[#6b7280] mt-3">
            Track how many customers book via social links vs walk-in at Siddipet store.
          </div>
        </div>
      </div>

      {/* Row 2: Where customers came from & Most used services */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 mb-3.5">
        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4">
          <h3 className="text-[15px] font-semibold mb-2.5">Where customers came from</h3>
          <div className="space-y-2">
            {bySource.map((item) => (
              <div key={item.source} className="flex items-center gap-2.5 text-xs">
                <div className="w-[150px] text-[#6b7280] truncate">{item.source}</div>
                <div className="flex-1 bg-[#f3f4f6] dark:bg-neutral-800 rounded-md h-2.5 overflow-hidden">
                  <div
                    className="bg-[#111827] dark:bg-[#ffd60a] h-full"
                    style={{width: `${Math.round((item.count / maxSourceVal) * 100)}%`}}
                  />
                </div>
                <div className="w-[70px] text-right font-semibold">{item.count}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4">
          <h3 className="text-[15px] font-semibold mb-2.5">Most used services (from shop visits)</h3>
          <div className="space-y-2">
            {byService.map((item) => (
              <div key={item.service} className="flex items-center gap-2.5 text-xs">
                <div className="w-[150px] text-[#6b7280] truncate">{item.service}</div>
                <div className="flex-1 bg-[#f3f4f6] dark:bg-neutral-800 rounded-md h-2.5 overflow-hidden">
                  <div
                    className="bg-[#111827] dark:bg-[#ffd60a] h-full"
                    style={{width: `${Math.round((item.count / maxServiceVal) * 100)}%`}}
                  />
                </div>
                <div className="w-[70px] text-right font-semibold">{item.count}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Repeat customers table */}
      <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4">
        <h3 className="text-[15px] font-semibold mb-2.5">Repeat customers (2+ shop visits)</h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#e5e7eb] dark:border-neutral-800 text-left text-[11px] uppercase tracking-wider text-[#6b7280]">
                <th className="py-2.5 px-2.5">Customer</th>
                <th className="py-2.5 px-2.5">Mobile</th>
                <th className="py-2.5 px-2.5">Passes</th>
                <th className="py-2.5 px-2.5">Total Visits</th>
                <th className="py-2.5 px-2.5">Last Visit</th>
                <th className="py-2.5 px-2.5">Total Spent</th>
              </tr>
            </thead>
            <tbody>
              {topRepeatCustomers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-4 px-2.5 text-xs text-[#6b7280]">
                    No repeat customers yet. Log 2+ shop visits for a pass to see repeat customer
                    metrics here.
                  </td>
                </tr>
              ) : (
                topRepeatCustomers.map((c) => (
                  <tr
                    key={c.mobile}
                    className="border-b border-[#e5e7eb] dark:border-neutral-800 last:border-b-0"
                  >
                    <td className="py-2.5 px-2.5 font-semibold">{c.name}</td>
                    <td className="py-2.5 px-2.5">{c.mobile}</td>
                    <td className="py-2.5 px-2.5">{c.passes}</td>
                    <td className="py-2.5 px-2.5">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#e0f2fe] text-[#075985]">
                        {c.visits} visits
                      </span>
                    </td>
                    <td className="py-2.5 px-2.5">
                      {c.lastVisit ? formatDateIST(c.lastVisit) : '—'}
                    </td>
                    <td className="py-2.5 px-2.5 font-semibold">{formatINR(c.spent)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
