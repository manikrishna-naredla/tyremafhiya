import React, {useState, useEffect, useCallback} from 'react';
import {Search, Download, X, Ticket, Calendar, Loader2, ExternalLink} from 'lucide-react';
import {Link} from 'react-router-dom';
import {useAuth} from '../../context/AuthContext';
import type {CustomerRecord, Pass, VisitRecord} from '../../types/models';
import {formatDateIST, formatDateTimeIST, formatINR} from '../../types/models';
import {downloadCsv} from '../../utils/csv';

export function AdminCustomersPage() {
  const {authFetch} = useAuth();
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  // Customer detail drawer state
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [drawerLoading, setDrawerLoading] = useState(false);
  const [drawerData, setDrawerData] = useState<{
    customer: CustomerRecord | null;
    passes: Pass[];
    visits: VisitRecord[];
  } | null>(null);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/customers');
      if (res.ok) {
        const data = (await res.json()) as {customers: CustomerRecord[]};
        setCustomers(data.customers);
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const openCustomerDrawer = async (customerId: string) => {
    setSelectedCustomerId(customerId);
    setDrawerLoading(true);
    try {
      const res = await authFetch(`/api/admin/customers/${encodeURIComponent(customerId)}`);
      if (res.ok) {
        const data = (await res.json()) as {
          customer: CustomerRecord | null;
          passes: Pass[];
          visits: VisitRecord[];
        };
        setDrawerData(data);
      }
    } finally {
      setDrawerLoading(false);
    }
  };

  const filtered = customers.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.mobile.toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleExportCsv = () => {
    downloadCsv(
      `customers-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Customer Name',
        'Mobile',
        'Email',
        'Passes Count',
        'Shop Visits Count',
        'Total Spent (INR)',
        'Last Visit Date',
        'Customer Type',
      ],
      filtered.map((c) => [
        c.name,
        c.mobile,
        c.email || '',
        c.passCount,
        c.visitCount,
        c.totalSpent,
        c.lastVisit ? formatDateIST(c.lastVisit) : '',
        c.visitCount >= 2 ? 'Repeat' : 'New',
      ])
    );
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[#6b7280]">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span>Loading customers...</span>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="text-[15px] font-semibold">All customers ({filtered.length})</h3>
          <p className="text-xs text-[#6b7280]">
            Click any customer row to view their full pass and shop visit history.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#6b7280] absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search name, mobile, email..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              className="w-[240px] pl-8 pr-3 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs outline-none"
            />
          </div>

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
              <th className="py-2.5 px-2.5">Name</th>
              <th className="py-2.5 px-2.5">Mobile</th>
              <th className="py-2.5 px-2.5">Email</th>
              <th className="py-2.5 px-2.5">Passes</th>
              <th className="py-2.5 px-2.5">Shop Visits</th>
              <th className="py-2.5 px-2.5">Spent</th>
              <th className="py-2.5 px-2.5">Last Visit</th>
              <th className="py-2.5 px-2.5">Type</th>
            </tr>
          </thead>
          <tbody>
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-6 px-2.5 text-center text-xs text-[#6b7280]">
                  No customers found matching your search.
                </td>
              </tr>
            ) : (
              paginated.map((c) => (
                <tr
                  key={c.id}
                  onClick={() => void openCustomerDrawer(c.id)}
                  className="border-b border-[#e5e7eb] dark:border-neutral-800 last:border-b-0 hover:bg-neutral-50 dark:hover:bg-neutral-800/60 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-2.5 font-semibold">{c.name}</td>
                  <td className="py-2.5 px-2.5 font-mono text-xs">{c.mobile}</td>
                  <td className="py-2.5 px-2.5 text-[#6b7280]">{c.email || '—'}</td>
                  <td className="py-2.5 px-2.5">{c.passCount}</td>
                  <td className="py-2.5 px-2.5 font-semibold">{c.visitCount}</td>
                  <td className="py-2.5 px-2.5">{formatINR(c.totalSpent)}</td>
                  <td className="py-2.5 px-2.5">
                    {c.lastVisit ? formatDateIST(c.lastVisit) : '—'}
                  </td>
                  <td className="py-2.5 px-2.5">
                    {c.visitCount >= 2 ? (
                      <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#e0f2fe] text-[#075985]">
                        Repeat
                      </span>
                    ) : (
                      <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#f3f4f6] dark:bg-neutral-800 text-[#6b7280] dark:text-neutral-300">
                        New
                      </span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between text-xs text-[#6b7280]">
          <span>
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of{' '}
            {filtered.length}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-2.5 py-1 rounded border border-[#e5e7eb] disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <span className="px-2 font-semibold">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-2.5 py-1 rounded border border-[#e5e7eb] disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Customer Detail Drawer */}
      {selectedCustomerId && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white dark:bg-neutral-900 w-full max-w-lg h-full overflow-y-auto p-6 shadow-2xl border-l border-[#e5e7eb] dark:border-neutral-800">
            <div className="flex items-center justify-between pb-4 border-b border-[#e5e7eb] dark:border-neutral-800">
              <div>
                <h3 className="text-base font-bold">
                  {drawerData?.customer?.name || 'Customer Profile'}
                </h3>
                <p className="text-xs text-[#6b7280] font-mono">
                  +91 {drawerData?.customer?.mobile || ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedCustomerId(null);
                  setDrawerData(null);
                }}
                className="p-1.5 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {drawerLoading || !drawerData ? (
              <div className="py-12 flex items-center justify-center gap-2 text-xs text-[#6b7280]">
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Loading history...</span>
              </div>
            ) : (
              <div className="mt-5 space-y-6">
                {/* Summary KPIs */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3">
                    <div className="text-[11px] text-[#6b7280]">Passes</div>
                    <div className="text-lg font-bold">{drawerData.passes.length}</div>
                  </div>
                  <div className="bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3">
                    <div className="text-[11px] text-[#6b7280]">Shop Visits</div>
                    <div className="text-lg font-bold">{drawerData.visits.length}</div>
                  </div>
                  <div className="bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3">
                    <div className="text-[11px] text-[#6b7280]">Total Spent</div>
                    <div className="text-lg font-bold">
                      {formatINR(drawerData.customer?.totalSpent || 0)}
                    </div>
                  </div>
                </div>

                {/* Passes List */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#6b7280] mb-2.5 flex items-center gap-1.5">
                    <Ticket className="w-3.5 h-3.5" />
                    <span>Issued Passes ({drawerData.passes.length})</span>
                  </h4>
                  <div className="space-y-2.5">
                    {drawerData.passes.map((p) => {
                      const pVisits = drawerData.visits.filter((v) => v.passId === p.id).length;
                      return (
                        <div
                          key={p.id}
                          className="border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-sm">{p.code}</span>
                            <Link
                              to={`/pass/${p.id}?t=${p.token}`}
                              className="text-xs font-semibold text-sky-600 hover:underline inline-flex items-center gap-1"
                            >
                              <span>Open Voucher</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          </div>
                          <div className="font-semibold mt-1">
                            {p.couponTitle} ({formatINR(p.amount)})
                          </div>
                          <div className="text-[#6b7280] mt-1">
                            Status: <b className="uppercase">{p.status}</b> · Payment:{' '}
                            <b className="uppercase">{p.paymentStatus}</b> · Visits: <b>{pVisits}</b>
                          </div>
                          <div className="text-[11px] text-[#6b7280] mt-0.5">
                            Booked {formatDateIST(p.createdAt)} via {p.source} ({p.mode})
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Visit History */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#6b7280] mb-2.5 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Shop Visit Log ({drawerData.visits.length})</span>
                  </h4>
                  {drawerData.visits.length === 0 ? (
                    <p className="text-xs text-[#6b7280]">No shop visits recorded yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {drawerData.visits.map((v) => (
                        <div
                          key={v.id}
                          className="border border-[#e5e7eb] dark:border-neutral-800 rounded-lg p-3 text-xs flex items-center justify-between"
                        >
                          <div>
                            <span className="font-bold">Visit #{v.visitNumber}</span> ·{' '}
                            <span className="font-semibold">{v.service}</span>
                            <div className="text-[11px] text-[#6b7280] font-mono mt-0.5">
                              Pass: {v.passCode}
                            </div>
                          </div>
                          <div className="text-[11px] text-[#6b7280]">
                            {formatDateTimeIST(v.createdAt)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
