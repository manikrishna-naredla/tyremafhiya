import React, {useState, useEffect, useCallback, useRef} from 'react';
import {
  QrCode,
  Camera,
  CameraOff,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  Loader2,
} from 'lucide-react';
import {Html5Qrcode} from 'html5-qrcode';
import {useAuth} from '../../context/AuthContext';
import type {Pass, VisitRecord} from '../../types/models';
import {formatDateIST, formatDateTimeIST, formatINR} from '../../types/models';
import {useToast} from '../../components/ToastContext';

export function AdminVisitsPage() {
  const {authFetch, tenant} = useAuth();
  const {showToast} = useToast();

  const [passes, setPasses] = useState<Pass[]>([]);
  const [visits, setVisits] = useState<VisitRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Search / Scanner state
  const [query, setQuery] = useState('');
  const [selectedService, setSelectedService] = useState(
    tenant?.services[0]?.name || 'Wheel Alignment'
  );
  const [loggingVisit, setLoggingVisit] = useState(false);

  // Camera QR Scanner state
  const [scannerOpen, setScannerOpen] = useState(false);
  const scannerRef = useRef<Html5Qrcode | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [bRes, vRes] = await Promise.all([
        authFetch('/api/admin/bookings'),
        authFetch('/api/admin/visits'),
      ]);
      if (bRes.ok) {
        const bJson = (await bRes.json()) as {bookings: Pass[]};
        setPasses(bJson.bookings || []);
      }
      if (vRes.ok) {
        const vJson = (await vRes.json()) as {visits: VisitRecord[]};
        setVisits(vJson.visits || []);
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    return () => {
      if (scannerRef.current) {
        void scannerRef.current.stop().catch(() => {});
      }
    };
  }, []);

  const startCameraScanner = async () => {
    setScannerOpen(true);
    setTimeout(async () => {
      try {
        const html5QrCode = new Html5Qrcode('qr-reader-region');
        scannerRef.current = html5QrCode;
        await html5QrCode.start(
          {facingMode: 'environment'},
          {fps: 10, qrbox: {width: 220, height: 220}},
          (decodedText) => {
            setQuery(decodedText.trim());
            showToast('QR Code Scanned', decodedText.trim());
            void stopCameraScanner();
          },
          () => {}
        );
      } catch (err) {
        showToast(
          'Camera Access Unavailable',
          err instanceof Error ? err.message : 'Use manual mobile/code search below.',
          'info'
        );
        setScannerOpen(false);
      }
    }, 150);
  };

  const stopCameraScanner = async () => {
    if (scannerRef.current) {
      try {
        await scannerRef.current.stop();
        scannerRef.current.clear();
      } catch {
        // Ignore stop error
      }
      scannerRef.current = null;
    }
    setScannerOpen(false);
  };

  // Match pass by voucher code, mobile, passId.token QR payload, or customer name
  const matchedPass = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    if (q.includes('.')) {
      const [passIdPart] = q.split('.');
      const byId = passes.find((p) => p.id.toLowerCase() === passIdPart);
      if (byId) return byId;
    }
    return (
      passes.find(
        (p) =>
          p.code.toLowerCase() === q ||
          p.mobile.toLowerCase() === q ||
          p.code.toLowerCase().includes(q) ||
          p.mobile.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q)
      ) || null
    );
  }, [passes, query]);

  const matchedPassVisitsCount = React.useMemo(() => {
    if (!matchedPass) return 0;
    return visits.filter((v) => v.passId === matchedPass.id).length;
  }, [matchedPass, visits]);

  const handleLogVisit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!matchedPass) {
      showToast(
        'Pass Not Found',
        'Scan a valid QR code or enter a registered mobile number / voucher code',
        'error'
      );
      return;
    }
    setLoggingVisit(true);
    try {
      const res = await authFetch('/api/admin/visits', {
        method: 'POST',
        body: JSON.stringify({
          passId: matchedPass.id,
          service: selectedService,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        visit?: VisitRecord;
        visitNumber?: number;
      };
      if (!res.ok || !data.visit) {
        showToast('Redemption Blocked', data.error || 'Could not log visit', 'error');
        return;
      }
      showToast(
        `Visit #${data.visitNumber} Logged!`,
        `${selectedService} recorded for ${matchedPass.name} (${matchedPass.code}).`
      );
      setQuery('');
      await loadData();
    } finally {
      setLoggingVisit(false);
    }
  };

  const handleQuickMarkPaid = async (pass: Pass) => {
    const res = await authFetch(`/api/admin/bookings/${pass.id}/mark-paid`, {
      method: 'POST',
    });
    if (res.ok) {
      showToast('Pass Activated', `${pass.code} marked as paid. You can now log their visit.`);
      await loadData();
    }
  };

  if (loading || !tenant) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[#6b7280]">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span>Loading visit scanner...</span>
      </div>
    );
  }

  return (
    <div>
      {/* Scanner & Log Service Visit Card matching admin.html */}
      <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4 mb-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div>
            <h3 className="text-[15px] font-semibold">
              Log a customer shop visit (redeem service)
            </h3>
            <p className="text-xs text-[#6b7280]">
              When a pass holder comes to Tyre Mafia Siddipet for service, scan their QR or enter
              their mobile / voucher code and select the service performed.
            </p>
          </div>

          {!scannerOpen ? (
            <button
              type="button"
              onClick={() => void startCameraScanner()}
              className="px-3 py-2 rounded-lg bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-4 h-4" />
              <span>Scan Voucher QR Camera</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void stopCameraScanner()}
              className="px-3 py-2 rounded-lg bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CameraOff className="w-4 h-4" />
              <span>Close Camera</span>
            </button>
          )}
        </div>

        {scannerOpen && (
          <div className="my-3 p-3 rounded-xl bg-neutral-950 border border-neutral-800 max-w-sm mx-auto text-center">
            <div id="qr-reader-region" className="w-full overflow-hidden rounded-lg" />
            <p className="text-[11px] text-neutral-400 mt-2">
              Point camera at customer’s CouponPass QR voucher
            </p>
          </div>
        )}

        <form
          onSubmit={handleLogVisit}
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end mt-3"
        >
          <div>
            <label className="block text-xs font-semibold text-[#6b7280] mb-1">
              Mobile Number or Voucher Code
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6b7280] absolute left-2.5 top-2.5" />
              <input
                type="text"
                placeholder="e.g. 9848012345 or TM-..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full pl-8 pr-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6b7280] mb-1">
              Service Performed
            </label>
            <select
              value={selectedService}
              onChange={(e) => setSelectedService(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
            >
              {tenant.services.map((s) => (
                <option key={s.id} value={s.name}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <button
              type="submit"
              disabled={loggingVisit}
              className="w-full py-2 px-4 rounded-lg bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black font-semibold text-[13px] cursor-pointer inline-flex items-center justify-center gap-1.5"
            >
              <QrCode className="w-4 h-4" />
              <span>{loggingVisit ? 'Logging...' : 'Log Visit'}</span>
            </button>
          </div>
        </form>

        {/* Live Matched Pass Verification Preview */}
        {query.trim() && (
          <div className="mt-3.5">
            {!matchedPass ? (
              <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 text-xs text-red-800 dark:text-red-200 flex items-center gap-2">
                <XCircle className="w-4 h-4 shrink-0" />
                <span>No pass found matching "{query}". Check the code or mobile number.</span>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm">{matchedPass.code}</span>
                    {matchedPass.status === 'active' && matchedPass.paymentStatus === 'paid' ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#dcfce7] text-[#166534] font-semibold text-[11px] inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Active &amp; Paid (Visit #{matchedPassVisitsCount + 1} Ready)</span>
                      </span>
                    ) : matchedPass.paymentStatus === 'pending' ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#fef3c7] text-[#92400e] font-semibold text-[11px] inline-flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3" />
                        <span>Payment Pending (Pay at store)</span>
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-red-100 text-red-700 font-semibold text-[11px] inline-flex items-center gap-1">
                        <XCircle className="w-3 h-3" />
                        <span className="uppercase">{matchedPass.status}</span>
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-neutral-700 dark:text-neutral-300">
                    Customer: <b>{matchedPass.name}</b> ({matchedPass.mobile}) · Previous Visits:{' '}
                    <b>{matchedPassVisitsCount}</b> · Valid until{' '}
                    <b>{formatDateIST(matchedPass.validTo)}</b>
                  </div>
                </div>

                {matchedPass.paymentStatus === 'pending' && matchedPass.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => void handleQuickMarkPaid(matchedPass)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs cursor-pointer"
                  >
                    Collect {formatINR(matchedPass.amount)} &amp; Mark Paid Now
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Recent Shop Visits Log matching admin.html */}
      <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4">
        <h3 className="text-[15px] font-semibold mb-2.5">Recent shop visits ({visits.length})</h3>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-[#e5e7eb] dark:border-neutral-800 text-left text-[11px] uppercase tracking-wider text-[#6b7280]">
                <th className="py-2.5 px-2.5">Date</th>
                <th className="py-2.5 px-2.5">Customer</th>
                <th className="py-2.5 px-2.5">Mobile</th>
                <th className="py-2.5 px-2.5">Voucher</th>
                <th className="py-2.5 px-2.5">Service</th>
              </tr>
            </thead>
            <tbody>
              {visits.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-2.5 text-center text-xs text-[#6b7280]">
                    No shop visits recorded yet.
                  </td>
                </tr>
              ) : (
                visits.slice(0, 60).map((v) => (
                  <tr
                    key={v.id}
                    className="border-b border-[#e5e7eb] dark:border-neutral-800 last:border-b-0"
                  >
                    <td className="py-2.5 px-2.5">{formatDateTimeIST(v.createdAt)}</td>
                    <td className="py-2.5 px-2.5 font-medium">{v.customerName}</td>
                    <td className="py-2.5 px-2.5 font-mono text-xs">{v.customerMobile}</td>
                    <td className="py-2.5 px-2.5 font-mono text-xs font-bold">{v.passCode}</td>
                    <td className="py-2.5 px-2.5">
                      <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#e0f2fe] text-[#075985]">
                        Visit #{v.visitNumber} · {v.service}
                      </span>
                    </td>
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
