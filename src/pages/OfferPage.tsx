import React, {useState, useEffect} from 'react';
import {useParams, useSearchParams, Link} from 'react-router-dom';
import {useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {
  CheckCircle2,
  Star,
  Phone,
  ChevronDown,
  ShieldCheck,
  QrCode,
  ExternalLink,
  CreditCard,
  Lock,
  Loader2,
  LayoutDashboard,
  Globe,
} from 'lucide-react';
import type {Coupon, Pass, Tenant, TrafficSource} from '../types/models';
import {calculateFinalPrice, formatDateIST, formatINR} from '../types/models';
import {getOptimizedImageUrl, getImageSrcSet} from '../utils/cloudinary';
import {generateQrDataUrl, downloadQrPng} from '../utils/qrPdf';
import {useLanguage} from '../i18n/translations';
import {PWAInstallButton} from '../components/PWAInstallButton';
import {useToast} from '../components/ToastContext';
import {
  useDynamicSeoMeta,
  renderServiceIcon,
  renderTaglinePointIcon,
  UnlimitedVisitsInfinitySvg,
  FiveServicesWheelSvg,
  StoreLocationPinSvg,
  LimitedPassTicketSvg,
  UpiOnlinePaySvg,
  PayAtStoreCounterSvg,
  PaymentMethodsBadgesSvg,
  StepClaimFormSvg,
  StepQrScanSvg,
  StepCarYearCareSvg,
  WhatsAppBrandSvg,
  GoogleMapsPinSvg,
} from '../components/AutomotiveIcons';

const claimSchema = z.object({
  customerName: z.string().trim().min(2, 'Please enter your full name'),
  mobile: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'),
  email: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val), 'Enter a valid email address'),
  paymentChoice: z.enum(['online', 'store']),
  agreeTerms: z.boolean().refine((v) => v === true, {
    message: 'Please accept the offer terms to continue',
  }),
});

type ClaimFormValues = z.infer<typeof claimSchema>;

const VALID_SOURCES: TrafficSource[] = [
  'instagram',
  'whatsapp',
  'facebook',
  'qr',
  'direct',
  'walk-in',
];

export function OfferPage() {
  const params = useParams<{tenantSlug?: string; couponSlug?: string}>();
  const [searchParams] = useSearchParams();
  const tenantSlug = params.tenantSlug || 'tyre-mafia-siddipet';
  const couponSlug = params.couponSlug || 'new-year-special-offer';

  const {lang, setLang, t} = useLanguage();
  const {showToast} = useToast();

  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [coupon, setCoupon] = useState<Coupon | null>(null);
  const [passesLeft, setPassesLeft] = useState<number>(300);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Claim & payment state
  const [claimedPass, setClaimedPass] = useState<Pass | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [razorpayModal, setRazorpayModal] = useState<{
    pass: Pass;
    order: {id: string; amount: number; currency: string; keyId: string};
  } | null>(null);
  const [processingPayment, setProcessingPayment] = useState(false);

  const rawSrc = (searchParams.get('src') || 'direct').toLowerCase() as TrafficSource;
  const sourceChannel: TrafficSource = VALID_SOURCES.includes(rawSrc) ? rawSrc : 'direct';

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: {errors, isSubmitting},
  } = useForm<ClaimFormValues>({
    resolver: zodResolver(claimSchema),
    defaultValues: {
      customerName: '',
      mobile: '',
      email: '',
      paymentChoice: 'online',
      agreeTerms: true,
    },
  });

  const selectedPayment = watch('paymentChoice');

  const seoFinalPrice = coupon ? calculateFinalPrice(coupon) : 999;
  useDynamicSeoMeta({
    title:
      coupon?.seo?.title ||
      (tenant && coupon
        ? `${tenant.brandName} (${tenant.subtitle}) – ${formatINR(seoFinalPrice)} ${coupon.title}`
        : undefined),
    description: coupon?.seo?.description || coupon?.description,
    image: coupon?.seo?.ogImage || coupon?.heroImageUrl || tenant?.bannerUrl || tenant?.heroUrl,
    url:
      tenant && coupon
        ? `${window.location.origin}/o/${tenant.slug}/${coupon.slug}`
        : typeof window !== 'undefined'
          ? window.location.href
          : undefined,
    siteName: tenant ? `${tenant.brandName} (${tenant.subtitle})` : undefined,
    faviconUrl: tenant?.faviconUrl,
    logoUrl: tenant?.logoUrl,
  });

  useEffect(() => {
    let active = true;
    const loadOffer = async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetch(`/api/public/offer/${tenantSlug}/${couponSlug}`);
        if (!res.ok) {
          throw new Error('Offer not found');
        }
        const data = (await res.json()) as {
          tenant: Tenant;
          coupon: Coupon;
          soldCount: number;
          passesLeft: number;
          finalPrice: number;
        };
        if (!active) return;
        setTenant(data.tenant);
        setCoupon(data.coupon);
        setPassesLeft(data.passesLeft);

        // Update document title for SEO
        document.title = `${data.tenant.brandName} – ${formatINR(data.finalPrice)} ${data.coupon.title}`;

        // Session-deduplicated view tracking
        const sessionKey = `cp_viewed_${data.tenant.id}_${data.coupon.id}`;
        let sessionId = sessionStorage.getItem(sessionKey);
        if (!sessionId) {
          sessionId = `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
          sessionStorage.setItem(sessionKey, sessionId);
          void fetch('/api/public/events', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              tenantId: data.tenant.id,
              couponId: data.coupon.id,
              type: 'view',
              source: sourceChannel,
              sessionId,
            }),
          }).catch(() => {});
        }
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load offer');
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadOffer();
    return () => {
      active = false;
    };
  }, [tenantSlug, couponSlug, sourceChannel]);

  useEffect(() => {
    if (claimedPass) {
      const payload = `${claimedPass.id}.${claimedPass.token}`;
      void generateQrDataUrl(payload, 360).then(setQrDataUrl);
    }
  }, [claimedPass]);

  const onSubmitClaim = async (values: ClaimFormValues) => {
    if (!tenant || !coupon) return;
    try {
      const res = await fetch('/api/public/claim-pass', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          tenantSlug: tenant.slug,
          couponSlug: coupon.slug,
          name: values.customerName,
          mobile: values.mobile,
          email: values.email || `${values.mobile}@customer.couponpass.in`,
          paymentMethod: values.paymentChoice === 'online' ? 'UPI' : 'Pay at store',
          source: sourceChannel,
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        pass?: Pass;
        requiresOnlinePayment?: boolean;
        razorpayOrder?: {id: string; amount: number; currency: string; keyId: string} | null;
      };

      if (!res.ok || !data.pass) {
        showToast('Claim Failed', data.error || 'Could not claim pass', 'error');
        return;
      }

      if (data.requiresOnlinePayment && data.razorpayOrder) {
        setRazorpayModal({
          pass: data.pass,
          order: data.razorpayOrder,
        });
      } else {
        setClaimedPass(data.pass);
        setPassesLeft((prev) => Math.max(0, prev - 1));
        showToast(
          'Pass Reserved!',
          `Voucher ${data.pass.code} created. Pay at store on your first visit.`
        );
      }
    } catch (err) {
      showToast('Error', err instanceof Error ? err.message : 'Failed to submit claim', 'error');
    }
  };

  const handleCompleteRazorpayPayment = async () => {
    if (!razorpayModal) return;
    setProcessingPayment(true);
    try {
      const simRes = await fetch('/api/public/razorpay-simulate-checkout', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          passId: razorpayModal.pass.id,
          orderId: razorpayModal.order.id,
          outcome: 'success',
        }),
      });
      const simData = (await simRes.json()) as {
        razorpay_order_id: string;
        razorpay_payment_id: string;
        razorpay_signature: string;
      };

      const res = await fetch('/api/public/razorpay-webhook', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          passId: razorpayModal.pass.id,
          razorpay_order_id: simData.razorpay_order_id,
          razorpay_payment_id: simData.razorpay_payment_id,
          razorpay_signature: simData.razorpay_signature,
        }),
      });
      const data = (await res.json()) as {error?: string; pass?: Pass};
      if (!res.ok || !data.pass) {
        showToast('Payment Verification Failed', data.error || 'Unable to verify payment', 'error');
        return;
      }
      setClaimedPass(data.pass);
      setPassesLeft((prev) => Math.max(0, prev - 1));
      setRazorpayModal(null);
      showToast('Payment Successful!', `Your pass ${data.pass.code} is now active.`);
    } catch (err) {
      showToast('Payment Error', err instanceof Error ? err.message : 'Payment error', 'error');
    } finally {
      setProcessingPayment(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-8 h-8 text-[#ffd60a] animate-spin" />
          <p className="text-xs text-neutral-400">Loading offer details...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !tenant || !coupon) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col items-center justify-center p-6 text-center">
        <h1 className="customer-section-title text-4xl text-[#ffd60a]">Offer Not Found</h1>
        <p className="text-sm text-neutral-400 mt-2 max-w-md">
          {errorMsg || 'This coupon link may have expired or does not exist.'}
        </p>
        <div className="mt-6 flex items-center gap-3">
          <Link
            to="/o/tyre-mafia-siddipet/new-year-special-offer"
            className="px-4 py-2.5 rounded-lg bg-[#ffd60a] text-black font-bold text-xs uppercase"
          >
            View Tyre Mafia Siddipet Offer
          </Link>
          <Link
            to="/admin"
            className="px-4 py-2.5 rounded-lg border border-neutral-700 text-neutral-200 font-semibold text-xs"
          >
            Owner Admin
          </Link>
        </div>
      </div>
    );
  }

  const finalPrice = calculateFinalPrice(coupon);
  const isSoldOut = passesLeft <= 0 || coupon.status !== 'active';
  const primaryColor = tenant.colors?.primary || '#ffd60a';
  const accentColor = tenant.colors?.accent || '#e11d1d';

  const voucherShareUrl = claimedPass
    ? `${window.location.origin}/pass/${claimedPass.id}?t=${claimedPass.token}`
    : '';

  const whatsappMessage = claimedPass
    ? `Here is my ${tenant.brandName} Pass!\nOffer: ${coupon.title} (${formatINR(finalPrice)})\nVoucher Code: ${claimedPass.code}\nValid: ${formatDateIST(claimedPass.validFrom)} to ${formatDateIST(claimedPass.validTo)}\nOpen Digital QR Voucher: ${voucherShareUrl}`
    : '';

  // Schema.org JSON-LD for LocalBusiness + Offer
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'AutoRepair',
    name: `${tenant.brandName} (${tenant.subtitle})`,
    image: `${window.location.origin}${tenant.heroUrl}`,
    telephone: tenant.phones[0] ? `+91${tenant.phones[0]}` : '',
    address: {
      '@type': 'PostalAddress',
      streetAddress: tenant.address,
      addressLocality: 'Siddipet',
      addressRegion: 'Telangana',
      postalCode: '502103',
      addressCountry: 'IN',
    },
    makesOffer: {
      '@type': 'Offer',
      name: coupon.title,
      description: coupon.description,
      price: String(finalPrice),
      priceCurrency: 'INR',
      availability: isSoldOut ? 'https://schema.org/SoldOut' : 'https://schema.org/InStock',
      validFrom: coupon.validFrom,
      priceValidUntil: coupon.validTo,
    },
  };

  return (
    <div
      className="min-h-screen bg-[#0a0a0a] text-[#fafafa] pb-20 md:pb-0 selection:bg-[#ffd60a] selection:text-black"
      style={{'--ac': primaryColor} as React.CSSProperties}
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{__html: JSON.stringify(jsonLd)}}
      />

      {/* Top Promotional Banner */}
      <div className="bg-black border-b border-[#262626] text-center">
        <img
          src={getOptimizedImageUrl(tenant.bannerUrl, 1100)}
          srcSet={getImageSrcSet(tenant.bannerUrl, [600, 900, 1200])}
          alt={`${tenant.brandName} – ${tenant.subtitle}`}
          className="max-w-[1100px] w-full max-h-[150px] object-cover mx-auto block"
        />
      </div>

      {/* Sticky Navigation Header */}
      <header className="sticky top-0 z-30 bg-[#0a0a0a]/92 backdrop-blur-md border-b border-[#262626] px-4 md:px-5 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 font-display italic font-extrabold text-xl md:text-[22px] tracking-wide uppercase">
          <span
            className="w-[34px] h-[34px] rounded-lg flex items-center justify-center text-black shrink-0"
            style={{backgroundColor: primaryColor}}
          >
            {/* Wheel / Crosshair SVG matching customer.html */}
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="3" />
              <line x1="12" y1="3" x2="12" y2="9" />
              <line x1="12" y1="15" x2="12" y2="21" />
              <line x1="3" y1="12" x2="9" y2="12" />
              <line x1="15" y1="12" x2="21" y2="12" />
            </svg>
          </span>
          <div className="leading-none">
            <span>{tenant.brandName}</span>
            <small className="block font-body not-italic text-[11px] font-medium text-[#a3a3a3] tracking-wider mt-0.5">
              {tenant.subtitle}
            </small>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton variant="dark" />

          {/* Language Toggle EN / తెలుగు */}
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'te' : 'en')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#141414] hover:bg-[#1f1f1f] border border-[#262626] text-xs font-semibold text-neutral-200 cursor-pointer"
            title="Switch Language (English / Telugu)"
          >
            <Globe className="w-3.5 h-3.5 text-[#ffd60a]" />
            <span>{lang === 'en' ? 'తెలుగు' : 'EN'}</span>
          </button>

          <Link
            to="/admin"
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#141414] hover:bg-[#1f1f1f] border border-[#262626] text-xs font-semibold text-neutral-300"
          >
            <LayoutDashboard className="w-3.5 h-3.5 text-[#ffd60a]" />
            <span>{t('OwnerPortal')}</span>
          </Link>

          <a
            href="#claim"
            className="font-display italic font-extrabold uppercase tracking-wider px-3.5 md:px-4 py-2 rounded-lg text-black text-sm md:text-[15px]"
            style={{backgroundColor: primaryColor}}
          >
            {t('claimOffer')}
          </a>
        </div>
      </header>

      {/* Hero Section */}
      <section className="customer-hero-bg border-b border-[#262626] px-5 pt-7 pb-9">
        <div className="max-w-[1100px] mx-auto grid grid-cols-1 md:grid-cols-[1.15fr_0.85fr] gap-7 items-center">
          <div>
            <span
              className="inline-block text-white font-bold text-xs uppercase tracking-widest px-3 py-1.5 rounded-full mb-3.5"
              style={{backgroundColor: accentColor}}
            >
              Valid for 1 Year · Unlimited Times ({formatDateIST(coupon.validFrom)} to{' '}
              {formatDateIST(coupon.validTo)})
            </span>

            <h1 className="customer-hero-title text-[40px] sm:text-[52px] md:text-[56px]">
              {lang === 'te' && coupon.titleTe ? coupon.titleTe : coupon.title} — Only{' '}
              <span
                className="underline decoration-[#e11d1d] decoration-4 underline-offset-6"
                style={{color: primaryColor}}
              >
                {formatINR(finalPrice)}
              </span>
            </h1>

            {/* Strikethrough price ONLY when discountType !== 'none' */}
            {coupon.discountType !== 'none' && coupon.discountValue > 0 && (
              <div className="mt-2 flex items-center gap-2.5 text-sm">
                <span className="line-through text-neutral-500">{formatINR(coupon.price)}</span>
                <span className="bg-emerald-950 text-emerald-300 border border-emerald-700/50 px-2 py-0.5 rounded text-xs font-semibold">
                  Save{' '}
                  {coupon.discountType === 'flat'
                    ? formatINR(coupon.discountValue)
                    : `${coupon.discountValue}%`}
                </span>
              </div>
            )}

            <p className="text-[15px] text-[#d4d4d4] mt-3.5 mb-4 max-w-[540px] leading-relaxed">
              Get <b>1 full year of unlimited</b> Wheel Balancing, Wheel Alignment, Nitrogen Air,
              Tyre Change &amp; Tyre Puncture service at{' '}
              <b>
                {tenant.brandName} ({tenant.subtitle})
              </b>
              .
            </p>

            {/* 3 Tagline points */}
            <div className="flex flex-wrap gap-2.5 my-3.5">
              {tenant.taglinePoints.map((pt, idx) => (
                <span
                  key={pt}
                  className="bg-[#171717] border border-[#2a2a2a] px-3 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5"
                  style={{color: primaryColor}}
                >
                  {renderTaglinePointIcon(pt, idx, 'w-3.5 h-3.5 shrink-0')}
                  <span>{pt}</span>
                </span>
              ))}
            </div>

            {/* Trust row */}
            <div className="flex flex-wrap gap-4 my-4 text-[13px] text-[#d4d4d4]">
              <span className="inline-flex items-center gap-1.5">
                <UnlimitedVisitsInfinitySvg className="w-4 h-4 text-[#ffd60a] shrink-0" />
                <span>{t('unlimitedVisits')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FiveServicesWheelSvg className="w-4 h-4 text-[#ffd60a] shrink-0" />
                <span>{t('servicesIncluded')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <StoreLocationPinSvg className="w-4 h-4 text-[#ffd60a] shrink-0" />
                <span>{t('siddipetStore')}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#ffd60a] font-semibold">
                <LimitedPassTicketSvg className="w-4 h-4 text-[#ffd60a] shrink-0" />
                <span>{t('onlyLeft', {n: passesLeft})}</span>
              </span>
            </div>
          </div>

          {/* Right Hero Card with Rotated Red Badge */}
          <div className="relative rounded-2xl overflow-hidden border-2 border-[#2a2a2a] bg-[#111] shadow-[0_20px_50px_rgba(0,0,0,0.6)]">
            <img
              src={getOptimizedImageUrl(tenant.heroUrl, 800)}
              srcSet={getImageSrcSet(tenant.heroUrl, [400, 800, 1000])}
              alt="Sports car with performance alloy wheel"
              className="w-full h-[270px] object-cover block brightness-95 contrast-105"
            />
            <div
              className="absolute top-3.5 right-3.5 text-white font-display italic font-extrabold text-[22px] px-3.5 py-2 rounded-xl shadow-[0_8px_20px_rgba(225,29,29,0.5)] -rotate-4 leading-none text-center"
              style={{backgroundColor: accentColor}}
            >
              ONLY {formatINR(finalPrice)}
              <small className="block text-[11px] font-body not-italic font-semibold tracking-wider mt-1">
                1 YEAR · UNLIMITED
              </small>
            </div>
          </div>
        </div>
      </section>

      {/* 5 Services Grid */}
      <section className="max-w-[1100px] mx-auto px-5 py-9">
        <h2 className="customer-section-title text-[30px] sm:text-[34px]">
          5 Services Included in <span style={{color: primaryColor}}>Your Pass</span>
        </h2>
        <p className="text-[#a3a3a3] text-sm mt-1 mb-5">{t('IncludedSub')}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {tenant.services.map((service, index) => (
            <div
              key={service.id || index}
              className="bg-[#141414] border border-[#262626] rounded-[14px] overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:border-[#ffd60a]"
            >
              <img
                src={getOptimizedImageUrl(service.imageUrl, 500)}
                srcSet={getImageSrcSet(service.imageUrl, [300, 500, 800])}
                alt={service.name}
                loading="lazy"
                className="w-full h-[140px] object-cover block"
              />
              <div className="p-3.5 flex-1 flex flex-col justify-between">
                <div>
                  <span
                    className="inline-flex items-center gap-1.5 bg-[#ffd60a]/15 font-bold text-[11px] px-2 py-0.5 rounded mb-1.5 tracking-wide"
                    style={{color: primaryColor}}
                  >
                    {renderServiceIcon(service.iconType, service.name, 'w-3.5 h-3.5 shrink-0')}
                    <span>SERVICE 0{index + 1}</span>
                  </span>
                  <h3 className="font-display italic font-extrabold uppercase text-xl tracking-wide">
                    {lang === 'te' && service.nameTe ? service.nameTe : service.name}
                  </h3>
                  <p className="text-xs text-[#a3a3a3] mt-1 leading-relaxed">
                    {lang === 'te' && service.descriptionTe
                      ? service.descriptionTe
                      : service.description}
                  </p>
                </div>
                <span className="mt-2.5 inline-flex items-center gap-1 text-xs font-bold text-[#22c55e]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('IncludedBadge')}</span>
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Customer Reviews Section */}
      <section className="max-w-[1100px] mx-auto px-5 pb-3">
        <h2 className="customer-section-title text-[30px] sm:text-[34px]">
          What <span style={{color: primaryColor}}>Drivers Say</span>
        </h2>
        <p className="text-[#a3a3a3] text-sm mt-1 mb-5">{t('WhatDriversSaySub')}</p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {[
            {
              quote:
                '"Best value in Siddipet. Single alignment + balancing elsewhere costs ₹700, here ₹999 covers the whole year unlimited times!"',
              author: '— Ramesh K., Hyundai Creta Owner',
            },
            {
              quote:
                '"Super fast nitrogen check and puncture service on Hyderabad Road. Staff at Manikanta Wheels are polite and professional."',
              author: '— Srinivas G., Maruti Swift Owner',
            },
            {
              quote:
                '"Got the ₹999 pass for my Ertiga. Already visited 4 times in 5 months — saved over ₹2,000 easily."',
              author: '— Naveen R., Siddipet',
            },
          ].map((review, idx) => (
            <div key={idx} className="bg-[#141414] border border-[#262626] rounded-xl p-4">
              <div className="flex items-center gap-1 text-[#ffd60a] mb-1.5">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="w-3.5 h-3.5 fill-[#ffd60a] text-[#ffd60a]" />
                ))}
              </div>
              <p className="text-[13px] text-[#d4d4d4] leading-relaxed">{review.quote}</p>
              <b className="block mt-2 text-xs text-[#a3a3a3]">{review.author}</b>
            </div>
          ))}
        </div>
      </section>

      {/* 2-Column Layout: How It Works + Terms/FAQ & Sticky Claim Form */}
      <div
        id="claim"
        className="max-w-[1100px] mx-auto px-5 py-7 grid grid-cols-1 lg:grid-cols-[1.1fr_0.9fr] gap-7 items-start"
      >
        <div>
          <h2 className="customer-section-title text-[30px] sm:text-[34px]">
            How <span style={{color: primaryColor}}>it works</span>
          </h2>
          <div className="grid gap-3 mt-3.5 mb-7">
            {[
              {
                num: '1',
                title: t('Step1Title'),
                body: t('Step1Body'),
                icon: <StepClaimFormSvg className="w-4 h-4" />,
              },
              {
                num: '2',
                title: t('Step2Title'),
                body: t('Step2Body'),
                icon: <StepQrScanSvg className="w-4 h-4" />,
              },
              {
                num: '3',
                title: t('Step3Title'),
                body: t('Step3Body'),
                icon: <StepCarYearCareSvg className="w-4 h-4" />,
              },
            ].map((step) => (
              <div
                key={step.num}
                className="flex gap-3.5 items-start bg-[#141414] border border-[#262626] p-3.5 rounded-xl"
              >
                <div
                  className="w-[30px] h-[30px] rounded-lg text-black font-display italic font-extrabold text-lg flex items-center justify-center shrink-0"
                  style={{backgroundColor: primaryColor}}
                >
                  {step.num}
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-0.5 flex items-center gap-1.5">
                    <span className="text-[#ffd60a] shrink-0">{step.icon}</span>
                    <span>{step.title}</span>
                  </h4>
                  <p className="text-xs text-[#a3a3a3] leading-relaxed">{step.body}</p>
                </div>
              </div>
            ))}
          </div>

          <h2 className="customer-section-title text-[30px] sm:text-[34px] mb-3">
            Terms &amp; <span style={{color: primaryColor}}>FAQ</span>
          </h2>

          <details
            open
            className="group bg-[#141414] border border-[#262626] rounded-[10px] px-3.5 py-3 mb-2.5"
          >
            <summary className="cursor-pointer font-semibold text-[13px] list-none flex justify-between items-center">
              <span>{t('Faq1Q')}</span>
              <ChevronDown className="w-4 h-4 text-[#ffd60a] transition-transform group-open:rotate-180" />
            </summary>
            <p className="text-xs text-[#a3a3a3] mt-2 leading-relaxed">{t('Faq1A')}</p>
          </details>

          <details className="group bg-[#141414] border border-[#262626] rounded-[10px] px-3.5 py-3 mb-2.5">
            <summary className="cursor-pointer font-semibold text-[13px] list-none flex justify-between items-center">
              <span>{t('Faq2Q')}</span>
              <ChevronDown className="w-4 h-4 text-[#ffd60a] transition-transform group-open:rotate-180" />
            </summary>
            <p className="text-xs text-[#a3a3a3] mt-2 leading-relaxed">{t('Faq2A')}</p>
          </details>

          <details className="group bg-[#141414] border border-[#262626] rounded-[10px] px-3.5 py-3 mb-2.5">
            <summary className="cursor-pointer font-semibold text-[13px] list-none flex justify-between items-center">
              <span>{t('Faq3Q')}</span>
              <ChevronDown className="w-4 h-4 text-[#ffd60a] transition-transform group-open:rotate-180" />
            </summary>
            <p className="text-xs text-[#a3a3a3] mt-2 leading-relaxed">{t('Faq3A')}</p>
          </details>
        </div>

        {/* Sticky Claim Box */}
        <div
          className="bg-linear-to-b from-[#1a1a1a] to-[#121212] border-2 rounded-2xl p-5.5 lg:sticky lg:top-[74px] shadow-[0_18px_40px_rgba(0,0,0,0.5)]"
          style={{borderColor: primaryColor}}
        >
          {!claimedPass ? (
            <form onSubmit={handleSubmit(onSubmitClaim)} noValidate>
              <h3 className="customer-section-title text-[28px] leading-none">
                {t('ClaimYourOffer')}
              </h3>
              <p className="text-xs text-[#a3a3a3] mt-1 mb-4">{t('Takes30Sec')}</p>

              <label className="block text-xs font-semibold text-[#d4d4d4] mt-2.5 mb-1">
                {t('FullName')}
              </label>
              <input
                type="text"
                placeholder="e.g. Rajesh Kumar"
                {...register('customerName')}
                className="w-full px-3 py-2.5 rounded-lg border border-[#303030] bg-[#0c0c0c] text-white text-[13px] outline-none focus:border-[#ffd60a]"
              />
              {errors.customerName && (
                <p className="text-[11px] text-red-400 mt-1">{errors.customerName.message}</p>
              )}

              <label className="block text-xs font-semibold text-[#d4d4d4] mt-2.5 mb-1">
                {t('MobileNumber')}
              </label>
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="10-digit mobile number"
                {...register('mobile')}
                className="w-full px-3 py-2.5 rounded-lg border border-[#303030] bg-[#0c0c0c] text-white text-[13px] outline-none focus:border-[#ffd60a]"
              />
              {errors.mobile && (
                <p className="text-[11px] text-red-400 mt-1">{errors.mobile.message}</p>
              )}

              <label className="block text-xs font-semibold text-[#d4d4d4] mt-2.5 mb-1">
                {t('EmailOptional')}
              </label>
              <input
                type="email"
                placeholder="you@example.com"
                {...register('email')}
                className="w-full px-3 py-2.5 rounded-lg border border-[#303030] bg-[#0c0c0c] text-white text-[13px] outline-none focus:border-[#ffd60a]"
              />
              {errors.email && (
                <p className="text-[11px] text-red-400 mt-1">{errors.email.message}</p>
              )}

              <label className="block text-xs font-semibold text-[#d4d4d4] mt-2.5 mb-1">
                {t('PaymentOption')}
              </label>
              <div className="grid grid-cols-2 gap-2 mt-1">
                <label
                  className={`flex items-center gap-1.5 border rounded-lg p-2.5 cursor-pointer text-xs font-medium transition-colors ${
                    selectedPayment === 'online'
                      ? 'border-[#ffd60a] bg-[#ffd60a]/10 text-white'
                      : 'border-[#303030] bg-[#0c0c0c] text-neutral-300'
                  }`}
                >
                  <input
                    type="radio"
                    value="online"
                    {...register('paymentChoice')}
                    className="accent-[#ffd60a]"
                  />
                  <UpiOnlinePaySvg className="w-4 h-4 shrink-0 text-[#ffd60a]" />
                  <span>{t('PayOnlineNow', {price: finalPrice})}</span>
                </label>

                <label
                  className={`flex items-center gap-1.5 border rounded-lg p-2.5 cursor-pointer text-xs font-medium transition-colors ${
                    selectedPayment === 'store'
                      ? 'border-[#ffd60a] bg-[#ffd60a]/10 text-white'
                      : 'border-[#303030] bg-[#0c0c0c] text-neutral-300'
                  }`}
                >
                  <input
                    type="radio"
                    value="store"
                    {...register('paymentChoice')}
                    className="accent-[#ffd60a]"
                  />
                  <PayAtStoreCounterSvg className="w-4 h-4 shrink-0 text-[#ffd60a]" />
                  <span>{t('PayAtStore')}</span>
                </label>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2">
                <PaymentMethodsBadgesSvg className="justify-start" />
              </div>

              <label className="flex items-start gap-2 mt-3 text-xs font-normal text-[#a3a3a3] cursor-pointer">
                <input
                  type="checkbox"
                  {...register('agreeTerms')}
                  className="mt-0.5 accent-[#ffd60a]"
                />
                <span>{t('AgreeTerms')}</span>
              </label>
              {errors.agreeTerms && (
                <p className="text-[11px] text-red-400 mt-1">{errors.agreeTerms.message}</p>
              )}

              <button
                type="submit"
                disabled={isSubmitting || isSoldOut}
                className="w-full mt-4 py-3.5 rounded-[10px] border-0 text-black font-display italic font-extrabold uppercase text-xl tracking-wider cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                style={{backgroundColor: primaryColor}}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : isSoldOut ? (
                  <span>Offer Sold Out</span>
                ) : (
                  <span>{t('GetMyPass', {price: finalPrice})}</span>
                )}
              </button>

              <div className="text-center text-[11px] text-[#a3a3a3] mt-2 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#ffd60a]" />
                <span>{t('SecureNote')}</span>
              </div>
            </form>
          ) : (
            /* Claimed Voucher Card */
            <div className="text-center py-2">
              <div className="w-11 h-11 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto mb-2">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="customer-section-title text-[26px]" style={{color: primaryColor}}>
                {t('PassReserved')}
              </h3>
              <p className="text-xs text-[#a3a3a3] mt-1">
                {t('VoucherCode')} for <b>{claimedPass.name}</b> ({claimedPass.mobile})
              </p>

              <div
                className="my-3.5 p-3.5 rounded-xl bg-[#0a0a0a] border-2 border-dashed font-mono text-xl font-bold tracking-[2px]"
                style={{borderColor: primaryColor, color: primaryColor}}
              >
                {claimedPass.code}
              </div>

              {qrDataUrl && (
                <div className="bg-white p-3 rounded-xl inline-block mx-auto mb-3 shadow-md">
                  <img
                    src={qrDataUrl}
                    alt={`Voucher QR ${claimedPass.code}`}
                    className="w-40 h-40 block"
                  />
                </div>
              )}

              <p className="text-xs text-[#d4d4d4] leading-relaxed">
                {t('ShowCodeAtShop')}
                <br />
                Status:{' '}
                <b className="uppercase text-[#ffd60a]">
                  {claimedPass.paymentStatus === 'paid'
                    ? 'Paid & Active'
                    : 'Pay at Store (Reserved)'}
                </b>
                <br />
                Valid: <b>{formatDateIST(claimedPass.validFrom)}</b> to{' '}
                <b>{formatDateIST(claimedPass.validTo)}</b>
              </p>

              <div className="mt-4 flex flex-col gap-2">
                <Link
                  to={`/pass/${claimedPass.id}?t=${claimedPass.token}`}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#ffd60a] text-black font-bold text-xs uppercase tracking-wider inline-flex items-center justify-center gap-1.5"
                >
                  <QrCode className="w-4 h-4" />
                  <span>{t('OpenFullPass')}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </Link>

                <a
                  href={`https://wa.me/91${claimedPass.mobile}?text=${encodeURIComponent(
                    whatsappMessage
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <WhatsAppBrandSvg className="w-4 h-4 shrink-0" />
                  <span>{t('ShareOnWhatsApp')}</span>
                </a>

                <button
                  type="button"
                  onClick={() =>
                    void downloadQrPng(
                      `${claimedPass.id}.${claimedPass.token}`,
                      `${claimedPass.code}-qr.png`
                    )
                  }
                  className="w-full py-2 px-3 rounded-lg bg-[#262626] hover:bg-[#303030] text-white text-xs font-semibold cursor-pointer"
                >
                  Download QR Code (PNG)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setClaimedPass(null);
                    reset();
                  }}
                  className="mt-1 text-xs text-neutral-400 hover:text-white underline cursor-pointer"
                >
                  {t('BookAnotherPass')}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Visit Us in Siddipet Section */}
      <section className="max-w-[1100px] mx-auto px-5 pt-2 pb-11">
        <div className="bg-[#141414] border border-[#262626] rounded-2xl p-5 grid grid-cols-1 md:grid-cols-[1.1fr_0.9fr] gap-5 items-center">
          <div>
            <h2 className="customer-section-title text-[28px] sm:text-[32px]">
              Visit Us in <span style={{color: primaryColor}}>Siddipet</span>
            </h2>
            <p className="text-[#a3a3a3] text-sm mt-1 mb-3">{t('OpenDaily')}</p>
            <p className="text-[13px] text-[#e5e5e5] leading-relaxed">
              <b style={{color: primaryColor}}>{t('AddressLabel')}</b> {tenant.address}
              <br />
              <b style={{color: primaryColor}}>{t('CallUsLabel')}</b>{' '}
              {tenant.phones.map((phone: string, i: number) => (
                <React.Fragment key={phone}>
                  {i > 0 && ' / '}
                  <a href={`tel:${phone}`} className="underline hover:text-[#ffd60a]">
                    {phone}
                  </a>
                </React.Fragment>
              ))}
            </p>

            <div className="flex flex-wrap gap-2.5 mt-3.5">
              {tenant.phones[0] && (
                <a
                  href={`tel:${tenant.phones[0]}`}
                  className="px-3.5 py-2.5 rounded-lg font-bold text-[13px] text-black inline-flex items-center gap-1.5"
                  style={{backgroundColor: primaryColor}}
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{t('CallNow', {phone: tenant.phones[0]})}</span>
                </a>
              )}
              {tenant.phones[1] && (
                <a
                  href={`tel:${tenant.phones[1]}`}
                  className="px-3.5 py-2.5 rounded-lg font-bold text-[13px] bg-[#262626] hover:bg-[#333] text-white inline-flex items-center gap-1.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{t('CallNow', {phone: tenant.phones[1]})}</span>
                </a>
              )}
              <a
                href={tenant.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2.5 rounded-lg font-bold text-[13px] bg-[#262626] hover:bg-[#333] text-white inline-flex items-center gap-1.5"
              >
                <GoogleMapsPinSvg className="w-4 h-4 shrink-0" />
                <span>{t('GetDirections')}</span>
              </a>
            </div>
          </div>

          <img
            src={getOptimizedImageUrl(tenant.visitUsImageUrl, 700)}
            srcSet={getImageSrcSet(tenant.visitUsImageUrl, [400, 700])}
            alt={`${tenant.brandName} store display`}
            loading="lazy"
            className="w-full h-[200px] object-cover rounded-xl border border-[#2a2a2a]"
          />
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#262626] px-5 py-6 text-center text-xs text-[#a3a3a3]">
        <div>
          © {new Date().getFullYear()} {tenant.brandName} ({tenant.subtitle}), Siddipet · All rights
          reserved.
        </div>
        <div className="mt-2 flex items-center justify-center gap-4 text-[11px] text-neutral-500">
          <Link to="/admin" className="hover:text-[#ffd60a]">
            Business Owner Dashboard
          </Link>
          <span>·</span>
          <span>Powered by CouponPass</span>
        </div>
      </footer>

      {/* Mobile Sticky Bottom CTA */}
      <div className="fixed bottom-0 left-0 right-0 z-20 md:hidden bg-[#0a0a0a]/96 border-t border-[#262626] px-3.5 py-2.5 flex items-center justify-between">
        <div>
          <strong className="block text-[15px] text-[#ffd60a]">
            {formatINR(finalPrice)} · 1 Year Pass
          </strong>
          <span className="text-[11px] text-[#a3a3a3]">5 services · Unlimited visits</span>
        </div>
        <a
          href="#claim"
          className="font-display italic font-extrabold uppercase tracking-wider px-4 py-2 rounded-lg text-black text-sm"
          style={{backgroundColor: primaryColor}}
        >
          {t('claimOffer')}
        </a>
      </div>

      {/* Razorpay Checkout Modal */}
      {razorpayModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-[#141414] border border-[#303030] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl">
            <div className="bg-[#ffd60a] text-black px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5" />
                <div>
                  <div className="font-bold text-sm leading-tight">{tenant.brandName}</div>
                  <div className="text-[11px] font-medium opacity-80">
                    Razorpay Secure Checkout · Order {razorpayModal.order.id}
                  </div>
                </div>
              </div>
              <div className="font-display italic font-extrabold text-xl">
                {formatINR(finalPrice)}
              </div>
            </div>

            <div className="p-5 text-xs text-neutral-300 space-y-3">
              <div className="bg-[#0c0c0c] border border-[#262626] rounded-xl p-3.5 space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-neutral-400">Customer:</span>
                  <span className="font-semibold text-white">
                    {razorpayModal.pass.name} ({razorpayModal.pass.mobile})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Pass:</span>
                  <span className="font-semibold text-white">{coupon.title}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400">Voucher Code:</span>
                  <span className="font-mono font-bold text-[#ffd60a]">
                    {razorpayModal.pass.code}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <PaymentMethodsBadgesSvg className="justify-start" />
                <div className="flex items-center gap-2 text-[11px] text-neutral-400">
                  <Lock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>
                    UPI (Google Pay, PhonePe, Paytm), Cards &amp; Netbanking supported. Server-side
                    HMAC signature verification enabled.
                  </span>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={processingPayment}
                  onClick={() => {
                    setClaimedPass(razorpayModal.pass);
                    setRazorpayModal(null);
                    showToast(
                      'Saved as Pay at Store',
                      'Your voucher is reserved. You can pay at the shop on your first visit.',
                      'info'
                    );
                  }}
                  className="px-3.5 py-2.5 rounded-lg border border-neutral-700 text-neutral-300 hover:bg-neutral-800 font-semibold cursor-pointer"
                >
                  Pay at Store Instead
                </button>

                <button
                  type="button"
                  disabled={processingPayment}
                  onClick={() => void handleCompleteRazorpayPayment()}
                  className="px-4 py-2.5 rounded-lg bg-[#ffd60a] text-black font-bold cursor-pointer inline-flex items-center gap-1.5"
                >
                  {processingPayment ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Verifying...</span>
                    </>
                  ) : (
                    <span>Complete Payment ({formatINR(finalPrice)})</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
