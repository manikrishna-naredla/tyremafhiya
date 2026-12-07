import React, {useState, useEffect} from 'react';
import {useParams, useSearchParams, Link} from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  Download,
  Phone,
  ArrowLeft,
  Calendar,
  Wrench,
  Loader2,
} from 'lucide-react';
import type {Coupon, Pass, Tenant, VisitRecord} from '../types/models';
import {formatDateIST, formatDateTimeIST, formatINR} from '../types/models';
import {generateQrDataUrl, downloadQrPng} from '../utils/qrPdf';
import {
  renderServiceIcon,
  WhatsAppBrandSvg,
  GoogleMapsPinSvg,
} from '../components/AutomotiveIcons';

export function VoucherPage() {
  const {passId} = useParams<{passId: string}>();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('t') || '';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<{
    pass: Pass;
    tenant: Tenant;
    coupon: Coupon | null;
    visits: VisitRecord[];
  } | null>(null);
  const [qrUrl, setQrUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    const loadVoucher = async () => {
      if (!passId || !token) {
        setErrorMsg('Invalid voucher link: missing pass ID or security token.');
        setLoading(false);
        return;
      }
      try {
        const res = await fetch(
          `/api/public/voucher/${encodeURIComponent(passId)}?t=${encodeURIComponent(token)}`
        );
        const json = (await res.json()) as {
          error?: string;
          pass?: Pass;
          tenant?: Tenant;
          coupon?: Coupon | null;
          visits?: VisitRecord[];
        };
        if (!res.ok || !json.pass || !json.tenant) {
          throw new Error(json.error || 'Voucher not found');
        }
        if (!active) return;
        setData({
          pass: json.pass,
          tenant: json.tenant,
          coupon: json.coupon || null,
          visits: json.visits || [],
        });
        document.title = `Voucher ${json.pass.code} – ${json.tenant.brandName}`;

        const qrPayload = `${json.pass.id}.${token}`;
        const qr = await generateQrDataUrl(qrPayload, 420);
        if (active) setQrUrl(qr);
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load voucher');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadVoucher();
    return () => {
      active = false;
    };
  }, [passId, token]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-[#ffd60a] animate-spin" />
          <p className="text-xs text-neutral-400">Verifying digital pass...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-6 text-center">
        <XCircle className="w-12 h-12 text-red-500 mb-3" />
        <h1 className="customer-section-title text-3xl text-[#ffd60a]">Voucher Unavailable</h1>
        <p className="text-xs text-neutral-400 mt-2 max-w-md">{errorMsg}</p>
        <Link
          to="/o/tyre-mafia-siddipet/new-year-special-offer"
          className="mt-5 px-4 py-2.5 rounded-lg bg-[#ffd60a] text-black font-bold text-xs uppercase"
        >
          Back to Offer Page
        </Link>
      </div>
    );
  }

  const {pass, tenant, coupon, visits} = data;
  const primaryColor = tenant.colors?.primary || '#ffd60a';
  const shareUrl = `${window.location.origin}/pass/${pass.id}?t=${token}`;
  const whatsappText = `My ${tenant.brandName} Pass\nOffer: ${pass.couponTitle}\nVoucher Code: ${pass.code}\nValid: ${formatDateIST(pass.validFrom)} to ${formatDateIST(pass.validTo)}\nDigital Pass Link: ${shareUrl}`;

  const renderStatusBadge = () => {
    if (pass.status === 'active') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-bold uppercase tracking-wider">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Active Pass · Paid</span>
        </span>
      );
    }
    if (pass.status === 'pending') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold uppercase tracking-wider">
          <Clock className="w-3.5 h-3.5" />
          <span>Pay at Store on First Visit</span>
        </span>
      );
    }
    if (pass.status === 'expired') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-neutral-700 text-neutral-300 text-xs font-bold uppercase tracking-wider">
          <AlertCircle className="w-3.5 h-3.5" />
          <span>Expired Pass</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500/20 border border-red-500/40 text-red-300 text-xs font-bold uppercase tracking-wider">
        <XCircle className="w-3.5 h-3.5" />
        <span>Cancelled / Refunded</span>
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white py-8 px-4">
      <div className="max-w-lg mx-auto">
        <div className="flex items-center justify-between mb-5">
          <Link
            to={`/o/${tenant.slug}/${coupon?.slug || 'new-year-special-offer'}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-300 hover:text-[#ffd60a]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Offer Page</span>
          </Link>
          <span className="text-[11px] text-neutral-500 font-mono">ID: {pass.id}</span>
        </div>

        {/* Voucher Ticket Card */}
        <div
          className="bg-[#141414] border-2 rounded-2xl overflow-hidden shadow-2xl"
          style={{borderColor: primaryColor}}
        >
          {/* Header */}
          <div className="bg-black px-5 py-4 border-b border-[#262626] flex items-center justify-between">
            <div>
              <div
                className="font-display italic font-extrabold uppercase text-2xl tracking-wide"
                style={{color: primaryColor}}
              >
                {tenant.brandName}
              </div>
              <div className="text-[11px] text-neutral-400">{tenant.subtitle} · Digital Pass</div>
            </div>
            <div className="text-right">
              <div className="font-display italic font-extrabold text-2xl text-white">
                {formatINR(pass.amount)}
              </div>
              <div className="text-[10px] text-neutral-400 uppercase">1 Year Pass</div>
            </div>
          </div>

          {/* Body */}
          <div className="p-6 text-center">
            <div className="mb-3">{renderStatusBadge()}</div>

            <h1 className="customer-section-title text-2xl sm:text-3xl text-white">
              {pass.couponTitle}
            </h1>
            <p className="text-xs text-neutral-400 mt-1">
              Issued to <b className="text-white">{pass.name}</b> ({pass.mobile})
            </p>

            {/* QR Code */}
            {qrUrl && (
              <div className="my-5 bg-white p-4 rounded-2xl inline-block shadow-lg">
                <img
                  src={qrUrl}
                  alt={`QR Code for ${pass.code}`}
                  className="w-48 h-48 sm:w-56 sm:h-56 block mx-auto"
                />
              </div>
            )}

            <div className="text-[11px] uppercase tracking-widest text-neutral-400 mb-1">
              Voucher Code
            </div>
            <div
              className="max-w-xs mx-auto py-3 px-4 rounded-xl bg-[#0a0a0a] border-2 border-dashed font-mono text-2xl font-bold tracking-[3px]"
              style={{borderColor: primaryColor, color: primaryColor}}
            >
              {pass.code}
            </div>

            <p className="text-xs text-neutral-400 mt-3">
              Show this QR code or voucher code at <b>{tenant.brandName}</b> on every visit.
            </p>

            {/* Details Grid */}
            <div className="mt-5 bg-[#0c0c0c] border border-[#262626] rounded-xl p-4 text-left grid grid-cols-2 gap-3 text-xs">
              <div>
                <span className="text-neutral-400 block text-[11px]">Valid From</span>
                <strong className="text-white">{formatDateIST(pass.validFrom)}</strong>
              </div>
              <div>
                <span className="text-neutral-400 block text-[11px]">Valid Until</span>
                <strong className="text-white">{formatDateIST(pass.validTo)}</strong>
              </div>
              <div>
                <span className="text-neutral-400 block text-[11px]">Payment Status</span>
                <strong className="text-white uppercase">{pass.paymentStatus}</strong>
              </div>
              <div>
                <span className="text-neutral-400 block text-[11px]">Shop Visits Logged</span>
                <strong className="text-[#ffd60a]">{visits.length} Visits (Unlimited)</strong>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void downloadQrPng(`${pass.id}.${token}`, `${pass.code}-qr.png`)}
                className="py-2.5 px-4 rounded-xl bg-[#ffd60a] text-black font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download QR PNG</span>
              </button>

              <a
                href={`https://wa.me/91${pass.mobile}?text=${encodeURIComponent(whatsappText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5"
              >
                <WhatsAppBrandSvg className="w-4 h-4 shrink-0" />
                <span>Save on WhatsApp</span>
              </a>
            </div>
          </div>

          {/* Included Services List */}
          <div className="border-t border-[#262626] px-6 py-4 bg-[#101010]">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#ffd60a] mb-2.5 flex items-center gap-1.5">
              <Wrench className="w-3.5 h-3.5" />
              <span>Included Unlimited Services (1 Year)</span>
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {tenant.services.map((svc) => (
                <span
                  key={svc.id}
                  className="px-2.5 py-1 rounded-md bg-[#1a1a1a] border border-[#2a2a2a] text-xs text-neutral-200 inline-flex items-center gap-1.5"
                >
                  <span className="text-[#ffd60a] shrink-0">
                    {renderServiceIcon(svc.iconType, svc.name, 'w-3.5 h-3.5')}
                  </span>
                  <span>{svc.name}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Visit History Log */}
          <div className="border-t border-[#262626] px-6 py-4 bg-[#0c0c0c]">
            <h2 className="text-xs font-bold uppercase tracking-wider text-neutral-300 mb-2.5 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#ffd60a]" />
              <span>Shop Visit History ({visits.length})</span>
            </h2>
            {visits.length === 0 ? (
              <p className="text-xs text-neutral-500">
                No visits logged yet. Present this QR code at the shop on your first visit.
              </p>
            ) : (
              <div className="space-y-2">
                {visits.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between bg-[#141414] border border-[#262626] rounded-lg px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-bold text-[#ffd60a]">Visit #{v.visitNumber}</span> ·{' '}
                      <span className="font-semibold text-white">{v.service}</span>
                    </div>
                    <span className="text-[11px] text-neutral-400">
                      {formatDateTimeIST(v.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Store Footer */}
          <div className="border-t border-[#262626] px-6 py-4 bg-black text-xs text-neutral-400 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>{tenant.address}</div>
            <div className="flex items-center gap-2 shrink-0">
              {tenant.phones[0] && (
                <a
                  href={`tel:${tenant.phones[0]}`}
                  className="px-2.5 py-1.5 rounded-lg bg-[#262626] text-white font-semibold inline-flex items-center gap-1"
                >
                  <Phone className="w-3 h-3 text-[#ffd60a]" />
                  <span>Call Shop</span>
                </a>
              )}
              <a
                href={tenant.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1.5 rounded-lg bg-[#262626] text-white font-semibold inline-flex items-center gap-1"
              >
                <GoogleMapsPinSvg className="w-3.5 h-3.5 shrink-0" />
                <span>Directions</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
