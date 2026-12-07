import React, {useState, useEffect, useCallback} from 'react';
import {Link} from 'react-router-dom';
import {
  Download,
  CheckCircle2,
  XCircle,
  ExternalLink,
  Search,
  Loader2,
} from 'lucide-react';
import {useAuth} from '../../context/AuthContext';
import type {Coupon, Pass, VisitRecord} from '../../types/models';
import {formatDateIST, formatINR} from '../../types/models';
import {downloadCsv} from '../../utils/csv';
import {useToast} from '../../components/ToastContext';
import {ConfirmDialog} from '../../components/ConfirmDialog';

export function AdminBookingsPage() {
  const {authFetch} = useAuth();
  const {showToast} = useToast();

  const [passes, setPasses] = useState<Pass[]>([]);
  const [visits, setVisits] = useState<VisitRecord[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);

  // Add Walk-in form state
  const [walkinName, setWalkinName] = useState('');
  const [walkinMobile, setWalkinMobile] = useState('');
  const [walkinPayment, setWalkinPayment] = useState<'Cash' | 'UPI' | 'Card'>('Cash');
  const [walkinCouponId, setWalkinCouponId] = useState('');
  const [walkinSubmitting, setWalkinSubmitting] = useState(false);

  // Filters
  const [modeFilter, setModeFilter] = useState<'all' | 'online' | 'offline'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Pass | null>(null);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, cRes, vRes] = await Promise.all([
        authFetch('/api/admin/bookings'),
        authFetch('/api/admin/coupons'),
        authFetch('/api/admin/visits'),
      ]);
      if (bRes.ok) {
        const bJson = (await bRes.json()) as {bookings: Pass[]};
        setPasses(bJson.bookings || []);
      }
      if (cRes.ok) {
        const cJson = (await cRes.json()) as {coupons: Coupon[]};
        setCoupons(cJson.coupons || []);
        if (cJson.coupons[0] && !walkinCouponId) {
          setWalkinCouponId(cJson.coupons[0].id);
        }
      }
      if (vRes.ok) {
        const vJson = (await vRes.json()) as {visits: VisitRecord[]};
        setVisits(vJson.visits || []);
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch, walkinCouponId]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const visitCountMap = React.useMemo(() => {
    const map: Record<string, number> = {};
    for (const v of visits) {
      map[v.passId] = (map[v.passId] || 0) + 1;
    }
    return map;
  }, [visits]);

  const handleAddWalkin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkinName.trim() || !/^[6-9]\d{9}$/.test(walkinMobile.trim())) {
      showToast('Validation Error', 'Enter customer name and valid 10-digit mobile number', 'error');
      return;
    }
    setWalkinSubmitting(true);
    try {
      const res = await authFetch('/api/admin/bookings/walk-in', {
        method: 'POST',
        body: JSON.stringify({
          name: walkinName.trim(),
          mobile: walkinMobile.trim(),
          couponId: walkinCouponId || coupons[0]?.id,
          paymentMethod: walkinPayment,
        }),
      });
      const data = (await res.json()) as {error?: string; booking?: Pass};
      if (!res.ok || !data.booking) {
        showToast('Error', data.error || 'Could not issue walk-in pass', 'error');
        return;
      }
      setWalkinName('');
      setWalkinMobile('');
      showToast('Walk-in Pass Issued', `Voucher code: ${data.booking.code}`);
      await loadBookings();
    } finally {
      setWalkinSubmitting(false);
    }
  };

  const handleMarkPaid = async (pass: Pass) => {
    const res = await authFetch(`/api/admin/bookings/${pass.id}/mark-paid`, {
      method: 'POST',
    });
    if (res.ok) {
      showToast('Marked as Paid', `Pass ${pass.code} is now active and paid.`);
      await loadBookings();
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    const res = await authFetch(`/api/admin/bookings/${cancelTarget.id}/cancel`, {
      method: 'POST',
    });
    if (res.ok) {
      showToast('Pass Cancelled', `Pass ${cancelTarget.code} was cancelled.`);
      setCancelTarget(null);
      await loadBookings();
    }
  };

  const filteredPasses = passes.filter((p) => {
    if (modeFilter !== 'all' && p.mode !== modeFilter) return false;
    if (statusFilter !== 'all' && p.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        p.code.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        p.mobile.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const handleExportCsv = () => {
    downloadCsv(
      `bookings-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Voucher Code',
        'Customer Name',
        'Mobile',
        'Email',
        'Offer Title',
        'Mode',
        'Source',
        'Payment Status',
        'Pass Status',
        'Amount (INR)',
        'Booked Date',
        'Shop Visits',
      ],
      filteredPasses.map((p) => [
        p.code,
        p.name,
        p.mobile,
        p.email || '',
        p.couponTitle,
        p.mode,
        p.source,
        p.paymentStatus,
        p.status,
        p.amount,
        formatDateIST(p.createdAt),
        visitCountMap[p.id] || 0,
      ])
    );
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[#6b7280]">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span>Loading bookings...</span>
      </div>
    );
  }

  return (
    <div>
      {/* Add Walk-in Pass Form matching admin.html */}
      <form
        onSubmit={handleAddWalkin}
        className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4 mb-3.5"
      >
        <h3 className="text-[15px] font-semibold mb-2">Add walk-in (offline) pass</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end">
          <div>
            <label className="block text-xs font-semibold text-[#6b7280] mb-1">Customer Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Suresh Reddy"
              value={walkinName}
              onChange={(e) => setWalkinName(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6b7280] mb-1">Mobile</label>
            <input
              type="tel"
              required
              maxLength={10}
              placeholder="10-digit mobile"
              value={walkinMobile}
              onChange={(e) => setWalkinMobile(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6b7280] mb-1">Offer</label>
            <select
              value={walkinCouponId}
              onChange={(e) => setWalkinCouponId(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
            >
              {coupons.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({formatINR(c.price)})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6b7280] mb-1">Payment Mode</label>
            <select
              value={walkinPayment}
              onChange={(e) => setWalkinPayment(e.target.value as 'Cash' | 'UPI' | 'Card')}
              className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
            >
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
              <option value="Card">Card</option>
            </select>
          </div>

          <div>
            <button
              type="submit"
              disabled={walkinSubmitting}
              className="w-full py-2 px-3.5 rounded-lg bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black font-semibold text-[13px] cursor-pointer"
            >
              {walkinSubmitting ? 'Issuing...' : '+ Issue Walk-in Pass (Paid)'}
            </button>
          </div>
        </div>
      </form>

      {/* All Bookings Table */}
      <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <h3 className="text-[15px] font-semibold">
            All bookings &amp; passes ({filteredPasses.length})
          </h3>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6b7280] absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder="Search code, name, mobile..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-[200px] pl-8 pr-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs"
              />
            </div>

            {(['all', 'online', 'offline'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setModeFilter(m)}
                className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold capitalize cursor-pointer ${
                  modeFilter === m
                    ? 'bg-[#111827] text-white border-[#111827] dark:bg-[#ffd60a] dark:text-black'
                    : 'bg-white dark:bg-neutral-800 text-[#6b7280] border-[#e5e7eb] dark:border-neutral-700'
                }`}
              >
                {m === 'offline' ? 'Walk-in' : m}
              </button>
            ))}

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active (Paid)</option>
              <option value="pending">Pending (Pay at store)</option>
              <option value="cancelled">Cancelled</option>
            </select>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-neutral-100 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#e5e7eb] dark:border-neutral-800 text-left text-[11px] uppercase tracking-wider text-[#6b7280]">
                <th className="py-2.5 px-2.5">Voucher Code</th>
                <th className="py-2.5 px-2.5">Customer</th>
                <th className="py-2.5 px-2.5">Mobile</th>
                <th className="py-2.5 px-2.5">Mode</th>
                <th className="py-2.5 px-2.5">Source</th>
                <th className="py-2.5 px-2.5">Payment</th>
                <th className="py-2.5 px-2.5">Booked On</th>
                <th className="py-2.5 px-2.5">Visits</th>
                <th className="py-2.5 px-2.5">Action</th>
              </tr>
            </thead>
            <tbody>
              {filteredPasses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-6 px-2.5 text-center text-xs text-[#6b7280]">
                    No bookings found.
                  </td>
                </tr>
              ) : (
                filteredPasses.map((p) => (
                  <tr
                    key={p.id}
                    className="border-b border-[#e5e7eb] dark:border-neutral-800 last:border-b-0"
                  >
                    <td className="py-2.5 px-2.5 font-mono text-xs font-bold">
                      <Link
                        to={`/pass/${p.id}?t=${p.token}`}
                        className="hover:underline inline-flex items-center gap-1 text-neutral-900 dark:text-[#ffd60a]"
                        title="Open Public Digital Voucher"
                      >
                        <span>{p.code}</span>
                        <ExternalLink className="w-3 h-3 opacity-60" />
                      </Link>
                    </td>
                    <td className="py-2.5 px-2.5 font-medium">{p.name}</td>
                    <td className="py-2.5 px-2.5 font-mono text-xs">{p.mobile}</td>
                    <td className="py-2.5 px-2.5">
                      {p.mode === 'online' ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#e0f2fe] text-[#075985]">
                          Online
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#f3f4f6] dark:bg-neutral-800 text-[#6b7280] dark:text-neutral-300">
                          Walk-in
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 capitalize">{p.source}</td>
                    <td className="py-2.5 px-2.5">
                      {p.status === 'cancelled' ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-700">
                          Cancelled
                        </span>
                      ) : p.paymentStatus === 'paid' ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#dcfce7] text-[#166534]">
                          Paid {formatINR(p.amount)}
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#fef3c7] text-[#92400e]">
                          Pay at store
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5">{formatDateIST(p.createdAt)}</td>
                    <td className="py-2.5 px-2.5 font-semibold">{visitCountMap[p.id] || 0}</td>
                    <td className="py-2.5 px-2.5">
                      <div className="flex items-center gap-1.5">
                        {p.paymentStatus === 'pending' && p.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => void handleMarkPaid(p)}
                            className="px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Mark Paid</span>
                          </button>
                        )}
                        {p.status !== 'cancelled' && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(p)}
                            className="px-2 py-1 rounded-md border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-[11px] font-semibold hover:bg-red-50 cursor-pointer"
                            title="Cancel / Refund Pass"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel / Refund Pass?"
        description={`Are you sure you want to cancel voucher ${cancelTarget?.code} for ${cancelTarget?.name}? Cancelled passes cannot be redeemed at the shop.`}
        confirmLabel="Cancel Pass"
        onConfirm={() => void handleConfirmCancel()}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
