import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Copy,
  Download,
  FileText,
  ExternalLink,
  PauseCircle,
  PlayCircle,
  Trash2,
  Edit3,
  Plus,
  Loader2,
  Sparkles,
  CheckCircle2,
  HelpCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type { Coupon, CouponFaqItem } from '../../types/models';
import { calculateFinalPrice, formatDateIST, formatINR } from '../../types/models';
import { generateQrSvgString, downloadQrPng, downloadCouponPosterPdf } from '../../utils/qrPdf';
import { useToast } from '../../components/ToastContext';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ImageUrlOrUpload } from '../../components/ImageUrlOrUpload';

interface EnrichedCoupon extends Coupon {
  tenantSlug?: string;
  bookingsCount?: number;
  revenue?: number;
  leftCount?: number;
  finalPrice?: number;
}

const SHARE_SOURCES = [
  { key: 'instagram', label: 'Instagram Bio / Ad' },
  { key: 'whatsapp', label: 'WhatsApp Broadcast' },
  { key: 'facebook', label: 'Facebook Post' },
  { key: 'qr', label: 'In-store QR Poster' },
  { key: 'direct', label: 'Direct Link' },
];

const QUICK_OFFER_TEMPLATES = [
  {
    label: 'Monsoon Safety Pass (₹799)',
    title: 'Monsoon Tyre & Grip Safety Pass',
    titleTe: 'మాన్సూన్ టైర్ & గ్రిప్ సేఫ్టీ పాస్',
    badgeText: 'MONSOON SPECIAL · UNLIMITED CHECKUPS',
    price: 999,
    discountType: 'flat' as const,
    discountValue: 200,
    heroImageUrl: '/src/assets/images/hd_service_wheel_alignment_1796478574525.jpg',
    description:
      'Unlimited 3D laser alignment, wheel balancing, nitrogen top-ups & tubeless puncture care for safe highway driving.',
  },
  {
    label: 'Alignment + Balancing Combo (₹599)',
    title: '3D Alignment & Balancing Annual Combo',
    titleTe: '3D అలైన్‌మెంట్ & బ్యాలెన్సింగ్ వార్షిక కాంబో',
    badgeText: 'HIGHWAY CARE COMBO · SAVE ₹200',
    price: 799,
    discountType: 'flat' as const,
    discountValue: 200,
    heroImageUrl: '/src/assets/images/hd_service_wheel_balancing_1796478573089.jpg',
    description:
      'Computerized 3D wheel alignment, precision balancing & pure nitrogen top-up for 1 full year.',
  },
  {
    label: 'VIP Fleet & SUV Pass (₹1,499)',
    title: 'VIP SUV & Commercial Annual Care Pass',
    titleTe: 'VIP SUV & కమర్షియల్ వార్షిక పాస్',
    badgeText: 'VIP PRIORITY BAY · ALL 5 SERVICES',
    price: 1999,
    discountType: 'flat' as const,
    discountValue: 500,
    heroImageUrl: '/src/assets/images/hd_store_tyre_display_1796478580431.jpg',
    description:
      'Priority express bay access with unlimited Wheel Balancing, 3D Alignment, Nitrogen Air, Tyre Change & Puncture Repair.',
  },
];

export function AdminCouponsPage() {
  const { authFetch, tenant, refreshSession } = useAuth();
  const { showToast } = useToast();
  const titleInputRef = useRef<HTMLInputElement>(null);

  const [coupons, setCoupons] = useState<EnrichedCoupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EnrichedCoupon | null>(null);
  const [qrSvgMap, setQrSvgMap] = useState<Record<string, string>>({});

  // Full Coupon Form state
  const [title, setTitle] = useState('Summer Highway Safety Annual Pass');
  const [titleTe, setTitleTe] = useState('సమ్మర్ హైవే సేఫ్టీ వార్షిక పాస్');
  const [badgeText, setBadgeText] = useState('LIMITED TIME OFFER · 1 YEAR UNLIMITED');
  const [heroImageUrl, setHeroImageUrl] = useState(
    '/src/assets/images/hd_hero_sports_car_1796478572353.jpg'
  );
  const [price, setPrice] = useState<number>(999);
  const [validFrom, setValidFrom] = useState('2026-01-01');
  const [validTo, setValidTo] = useState('2027-12-31');
  const [totalLimit, setTotalLimit] = useState<number>(500);
  const [perCustomerLimit, setPerCustomerLimit] = useState<number>(1);
  const [discountType, setDiscountType] = useState<'none' | 'flat' | 'percent'>('none');
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [description, setDescription] = useState(
    '5 services unlimited for 1 year: Wheel Balancing, Wheel Alignment, Nitrogen Air, Tyre Change, Tyre Puncture.'
  );
  const [descriptionTe, setDescriptionTe] = useState('');
  const [includedServices, setIncludedServices] = useState<string[]>([
    'Wheel Balancing',
    'Wheel Alignment',
    'Nitrogen Air',
    'Tyre Change',
    'Tyre Puncture',
  ]);
  const [termsText, setTermsText] = useState(
    'Valid for 1 full year from activation\nUnlimited use of all selected services\nShow your pass QR at the shop on every visit\nOne pass per registered vehicle'
  );
  const [faqList, setFaqList] = useState<CouponFaqItem[]>([
    {
      question: 'How many times can I use this pass?',
      answer: 'Unlimited times during the 1-year validity period for your registered vehicle.',
    },
    {
      question: 'Is online payment safe?',
      answer: 'Yes, all online payments are processed via Razorpay with instant QR pass activation.',
    },
  ]);
  const [addToHeroSlider, setAddToHeroSlider] = useState(true);
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [seoOgImage, setSeoOgImage] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const cRes = await authFetch('/api/admin/coupons');
      if (cRes.ok) {
        const cJson = (await cRes.json()) as { coupons: EnrichedCoupon[] };
        setCoupons(cJson.coupons);

        if (tenant) {
          const svgEntries: Record<string, string> = {};
          for (const c of cJson.coupons) {
            const url = `${window.location.origin}/o/${tenant.slug}/${c.slug}?src=qr`;
            svgEntries[c.id] = await generateQrSvgString(url);
          }
          setQrSvgMap(svgEntries);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [authFetch, tenant]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleStartNewCoupon = () => {
    setEditingId(null);
    setTitle('');
    setTitleTe('');
    setBadgeText('NEW SPECIAL OFFER · UNLIMITED VISITS');
    setHeroImageUrl(tenant?.heroUrl || '/src/assets/images/hd_hero_sports_car_1796478572353.jpg');
    setPrice(999);
    setValidFrom('2026-01-01');
    setValidTo('2027-12-31');
    setTotalLimit(300);
    setPerCustomerLimit(1);
    setDiscountType('none');
    setDiscountValue(0);
    setDescription(
      'Get unlimited Wheel Balancing, 3D Alignment, Nitrogen Air, Tyre Change & Puncture service for 1 full year.'
    );
    setDescriptionTe('');
    setIncludedServices(
      tenant?.services.map((s) => s.name) || [
        'Wheel Balancing',
        'Wheel Alignment',
        'Nitrogen Air',
        'Tyre Change',
        'Tyre Puncture',
      ]
    );
    setTermsText(
      'Valid for 1 registered vehicle for 1 full year\nShow your pass QR at the shop on every visit'
    );
    setAddToHeroSlider(true);
    setSeoTitle('');
    setSeoDescription('');
    setSeoOgImage('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => titleInputRef.current?.focus(), 150);
  };

  const handleApplyTemplate = (tpl: (typeof QUICK_OFFER_TEMPLATES)[number]) => {
    setEditingId(null);
    setTitle(tpl.title);
    setTitleTe(tpl.titleTe);
    setBadgeText(tpl.badgeText);
    setPrice(tpl.price);
    setDiscountType(tpl.discountType);
    setDiscountValue(tpl.discountValue);
    setHeroImageUrl(tpl.heroImageUrl);
    setDescription(tpl.description);
    setAddToHeroSlider(true);
    setSeoTitle(`${tenant?.brandName || 'Tyre Mafia Siddipet'} – ${tpl.title}`);
    setSeoDescription(tpl.description);
    setSeoOgImage(tpl.heroImageUrl);
    showToast('Template Loaded', `Loaded "${tpl.label}" — click Save & Publish Offer to make it live!`);
  };

  const handleEditCoupon = (c: EnrichedCoupon) => {
    setEditingId(c.id);
    setTitle(c.title);
    setTitleTe(c.titleTe || '');
    setBadgeText(c.badgeText || '');
    setHeroImageUrl(c.heroImageUrl || c.seo?.ogImage || tenant?.heroUrl || '');
    setPrice(c.price);
    setValidFrom(c.validFrom);
    setValidTo(c.validTo);
    setTotalLimit(c.totalLimit);
    setPerCustomerLimit(c.perCustomerLimit);
    setDiscountType(c.discountType);
    setDiscountValue(c.discountValue);
    setDescription(c.description);
    setDescriptionTe(c.descriptionTe || '');
    setIncludedServices(
      c.includedServices && c.includedServices.length > 0
        ? c.includedServices
        : tenant?.services.map((s) => s.name) || []
    );
    setTermsText((c.termsList || []).join('\n'));
    setFaqList(
      c.faq && c.faq.length > 0
        ? c.faq
        : [
            {
              question: 'How many times can I use this pass?',
              answer: 'Unlimited times during the validity period.',
            },
          ]
    );
    setAddToHeroSlider(true);
    setSeoTitle(c.seo?.title || `${tenant?.brandName || 'Tyre Mafia Siddipet'} – ${c.title}`);
    setSeoDescription(c.seo?.description || c.description);
    setSeoOgImage(c.seo?.ogImage || c.heroImageUrl || tenant?.bannerUrl || '');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleIncludedService = (serviceName: string) => {
    setIncludedServices((prev) =>
      prev.includes(serviceName)
        ? prev.filter((s) => s !== serviceName)
        : [...prev, serviceName]
    );
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Validation Error', 'Please enter an Offer Title', 'error');
      titleInputRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      const url = editingId ? `/api/admin/coupons/${editingId}` : '/api/admin/coupons';
      const method = editingId ? 'PUT' : 'POST';
      const termsList = termsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);

      const res = await authFetch(url, {
        method,
        body: JSON.stringify({
          title: title.trim(),
          titleTe: titleTe.trim(),
          badgeText: badgeText.trim(),
          heroImageUrl: heroImageUrl.trim(),
          price: Number(price),
          validFrom,
          validTo,
          totalLimit: Number(totalLimit),
          perCustomerLimit: Number(perCustomerLimit),
          discountType,
          discountValue: Number(discountValue),
          description: description.trim(),
          descriptionTe: descriptionTe.trim(),
          includedServices,
          termsList,
          faq: faqList.filter((f) => f.question.trim() && f.answer.trim()),
          status: 'active',
          addToHeroSlider,
          seo: {
            title:
              seoTitle.trim() ||
              `${tenant?.brandName || 'Tyre Mafia Siddipet'} – ${title.trim()}`,
            description: seoDescription.trim() || description.trim(),
            ogImage: seoOgImage.trim() || heroImageUrl.trim(),
          },
        }),
      });
      if (res.ok) {
        await refreshSession();
        const effectivePrice =
          discountType === 'flat'
            ? Math.max(1, Number(price) - Number(discountValue))
            : discountType === 'percent'
              ? Math.max(1, Math.round(Number(price) * (1 - Number(discountValue) / 100)))
              : Number(price);

        showToast(
          editingId ? 'Offer Updated!' : 'New Coupon Published!',
          `"${title}" (${formatINR(effectivePrice)}) is now live on your website and homepage slider.`
        );
        setEditingId(null);
        await loadData();
      } else {
        const err = (await res.json()) as { error?: string };
        showToast('Error', err.error || 'Failed to save coupon', 'error');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (c: EnrichedCoupon) => {
    const nextStatus = c.status === 'active' ? 'paused' : 'active';
    const res = await authFetch(`/api/admin/coupons/${c.id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      showToast(
        nextStatus === 'paused' ? 'Offer Paused' : 'Offer Activated',
        `${c.title} is now ${nextStatus}.`
      );
      await loadData();
    }
  };

  const handleDuplicate = async (c: EnrichedCoupon) => {
    const res = await authFetch(`/api/admin/coupons/${c.id}/duplicate`, {
      method: 'POST',
    });
    if (res.ok) {
      showToast('Offer Duplicated', `Created a copy of ${c.title}`);
      await loadData();
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await authFetch(`/api/admin/coupons/${deleteTarget.id}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      showToast('Offer Deleted', `${deleteTarget.title} was removed.`);
      setDeleteTarget(null);
      await loadData();
    }
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      showToast('Link Copied!', url);
    } catch {
      showToast('Copy Link', url, 'info');
    }
  };

  if (loading || !tenant) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-2 text-xs text-[#6b7280]">
        <Loader2 className="w-6 h-6 animate-spin" />
        <span>Loading coupons &amp; offers...</span>
      </div>
    );
  }

  const previewFinalPrice =
    discountType === 'flat'
      ? Math.max(1, Number(price) - Number(discountValue))
      : discountType === 'percent'
        ? Math.max(1, Math.round(Number(price) * (1 - Number(discountValue) / 100)))
        : Number(price);

  return (
    <div className="space-y-4">
      {/* Prominent Top Action Bar for Creating New Coupons */}
      <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div>
          <h2 className="text-base font-bold">
            Coupons, Annual Passes &amp; Homepage Main Offers ({coupons.length} Active)
          </h2>
          <p className="text-xs text-[#6b7280] mt-0.5">
            Create unlimited offers with custom HD images, discounts, services, and instant homepage slider sync.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleStartNewCoupon}
            className="px-4 py-2.5 rounded-lg bg-[#e03131] hover:bg-red-700 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow-sm transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>+ Create New Coupon / Offer</span>
          </button>

          <Link
            to={`/o/${tenant.slug}/${coupons[0]?.slug || 'new-year-special-offer'}`}
            className="px-3.5 py-2.5 rounded-lg bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black font-semibold text-xs inline-flex items-center gap-1.5"
          >
            <span>View Public Homepage Slider</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Quick 1-Click Offer Templates Bar */}
      <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-bold text-[#6b7280] mr-1">
          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
          Quick Offer Templates:
        </span>
        {QUICK_OFFER_TEMPLATES.map((tpl) => (
          <button
            key={tpl.label}
            type="button"
            onClick={() => handleApplyTemplate(tpl)}
            className="px-3 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-[#f7f8fa] dark:bg-neutral-950 hover:border-amber-400 text-xs font-semibold cursor-pointer transition-colors"
          >
            + {tpl.label}
          </button>
        ))}
      </div>

      {/* Top 2-Column Layout: Full Coupon Builder Form & Live HD Customer Preview Card */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_0.8fr] gap-4">
        <form
          onSubmit={handleSaveCoupon}
          className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-5 space-y-3.5"
        >
          <div className="flex items-center justify-between border-b border-[#e5e7eb] dark:border-neutral-800 pb-3">
            <div>
              <span
                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider mb-1 ${
                  editingId
                    ? 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300'
                    : 'bg-emerald-100 text-emerald-900 dark:bg-emerald-500/20 dark:text-emerald-300'
                }`}
              >
                {editingId ? `Editing Offer #${editingId}` : 'New Coupon Builder'}
              </span>
              <h3 className="text-[15px] font-bold">
                {editingId ? `Edit: ${title}` : 'Create New Coupon or Annual Pass'}
              </h3>
            </div>

            {editingId && (
              <button
                type="button"
                onClick={handleStartNewCoupon}
                className="px-3 py-1.5 rounded-lg bg-[#e03131] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Switch to Create New</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                Offer Title (English) *
              </label>
              <input
                ref={titleInputRef}
                type="text"
                required
                placeholder="e.g. Monsoon Safety Annual Pass"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px] font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                Offer Title (Telugu · తెలుగు - Optional)
              </label>
              <input
                type="text"
                placeholder="ఉదా: మాన్సూన్ సేఫ్టీ వార్షిక పాస్"
                value={titleTe}
                onChange={(e) => setTitleTe(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                Top Promo Badge Text
              </label>
              <input
                type="text"
                placeholder="e.g. VALID FOR 1 YEAR · UNLIMITED VISITS"
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                Per-Customer Limit
              </label>
              <input
                type="number"
                required
                min={1}
                max={50}
                value={perCustomerLimit}
                onChange={(e) => setPerCustomerLimit(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                Base / MRP Price (₹)
              </label>
              <input
                type="number"
                required
                min={1}
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px] font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                Discount Type
              </label>
              <select
                value={discountType}
                onChange={(e) => setDiscountType(e.target.value as 'none' | 'flat' | 'percent')}
                className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
              >
                <option value="none">None (Net Price)</option>
                <option value="flat">Flat ₹ Off</option>
                <option value="percent">% Percentage Off</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                Discount Value
              </label>
              <input
                type="number"
                min={0}
                disabled={discountType === 'none'}
                value={discountValue}
                onChange={(e) => setDiscountValue(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px] disabled:opacity-50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                Total Pass Limit
              </label>
              <input
                type="number"
                required
                min={1}
                value={totalLimit}
                onChange={(e) => setTotalLimit(Number(e.target.value))}
                className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">Valid From</label>
              <input
                type="date"
                required
                value={validFrom}
                onChange={(e) => setValidFrom(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">Valid Until</label>
              <input
                type="date"
                required
                value={validTo}
                onChange={(e) => setValidTo(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
              />
            </div>
          </div>

          {/* Offer Hero / Slide Image (URL + Upload + 8K HD Presets) */}
          <ImageUrlOrUpload
            label="Offer Hero & Slider Image (URL or Upload)"
            helperText="Displayed on the homepage slider and social share cards when this offer is selected."
            value={heroImageUrl}
            onChange={setHeroImageUrl}
            onUploadSuccess={() =>
              showToast('Offer Image Uploaded', 'Image ready — click Save & Publish Offer.')
            }
            onUploadError={(msg) => showToast('Upload Error', msg, 'error')}
          />

          {/* Included Services Checkboxes */}
          <div>
            <label className="block text-xs font-semibold text-[#6b7280] mb-1.5">
              Included Store Services ({includedServices.length} selected)
            </label>
            <div className="flex flex-wrap gap-2">
              {tenant.services.map((svc) => {
                const checked = includedServices.includes(svc.name);
                return (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() => toggleIncludedService(svc.name)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                      checked
                        ? 'bg-emerald-600/15 border-emerald-500 text-emerald-700 dark:text-emerald-300'
                        : 'bg-[#f7f8fa] dark:bg-neutral-950 border-[#e5e7eb] dark:border-neutral-800 text-neutral-500'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{svc.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6b7280] mb-1">
              Offer Description (English)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#6b7280] mb-1">
              Terms &amp; Conditions (one per line)
            </label>
            <textarea
              rows={3}
              value={termsText}
              onChange={(e) => setTermsText(e.target.value)}
              className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
            />
          </div>

          {/* Interactive FAQ Editor for this Offer */}
          <div className="border-t border-[#e5e7eb] dark:border-neutral-800 pt-3">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-semibold text-[#6b7280] inline-flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Customer FAQ Items ({faqList.length})</span>
              </label>
              <button
                type="button"
                onClick={() =>
                  setFaqList((prev) => [...prev, { question: '', answer: '' }])
                }
                className="px-2.5 py-1 rounded border border-[#e5e7eb] dark:border-neutral-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>Add FAQ</span>
              </button>
            </div>
            <div className="space-y-2">
              {faqList.map((faq, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-lg bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 space-y-1.5"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Question (e.g. Can I share this pass?)"
                      value={faq.question}
                      onChange={(e) => {
                        const next = [...faqList];
                        next[idx] = { ...faq, question: e.target.value };
                        setFaqList(next);
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold"
                    />
                    <button
                      type="button"
                      onClick={() => setFaqList(faqList.filter((_, i) => i !== idx))}
                      className="p-1 text-red-500 hover:bg-red-50 rounded cursor-pointer"
                      title="Delete FAQ"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    placeholder="Answer"
                    value={faq.answer}
                    onChange={(e) => {
                      const next = [...faqList];
                      next[idx] = { ...faq, answer: e.target.value };
                      setFaqList(next);
                    }}
                    className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* SEO, Meta Title, Meta Description & Social Share Image (OpenGraph / WhatsApp / Google) */}
          <div className="border-t border-[#e5e7eb] dark:border-neutral-800 pt-3 space-y-2.5">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#e03131] block">
                SEO &amp; Social Share Meta Tags (Google, WhatsApp, Instagram, Facebook)
              </span>
              <p className="text-[11px] text-[#6b7280]">
                Customize the Meta Title, Meta Description, and OpenGraph Image injected for search engines and WhatsApp/Social link previews.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                SEO Meta Title (Leave blank to auto-generate from Offer Title)
              </label>
              <input
                type="text"
                placeholder={`${tenant.brandName} (${tenant.subtitle}) – ${formatINR(previewFinalPrice)} ${title || 'Offer'}`}
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                SEO Meta Description (Leave blank to use Offer Description)
              </label>
              <textarea
                rows={2}
                placeholder={description}
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs"
              />
            </div>

            <ImageUrlOrUpload
              label="SEO Meta & OpenGraph Share Image (og:image / twitter:image)"
              helperText="Used when sharing the offer link on WhatsApp, Facebook, Instagram, or Twitter/X."
              value={seoOgImage || heroImageUrl}
              onChange={setSeoOgImage}
              onUploadSuccess={() =>
                showToast('SEO Meta Image Uploaded', 'Social share og:image updated.')
              }
              onUploadError={(msg) => showToast('Upload Error', msg, 'error')}
            />
          </div>

          <label className="flex items-center gap-2 pt-1 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={addToHeroSlider}
              onChange={(e) => setAddToHeroSlider(e.target.checked)}
              className="accent-red-600 w-4 h-4"
            />
            <span>Automatically add / update this offer in the Homepage Main Offers Slider</span>
          </label>

          <div className="pt-2 flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#e03131] hover:bg-red-700 text-white font-bold text-[13px] cursor-pointer inline-flex items-center gap-1.5 shadow-sm transition-colors"
            >
              {saving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Publishing...</span>
                </>
              ) : editingId ? (
                <span>Save Offer Changes</span>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Save &amp; Publish New Offer</span>
                </>
              )}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={handleStartNewCoupon}
                className="px-3.5 py-2.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 text-xs font-semibold cursor-pointer"
              >
                Cancel Edit
              </button>
            )}
          </div>
        </form>

        {/* Right Column: Live 8K HD Customer Card Preview */}
        <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-[15px] font-bold mb-1">Live Homepage Slide &amp; Offer Preview</h3>
            <p className="text-xs text-[#6b7280] leading-relaxed">
              This is how your offer card appears on the public homepage slider and customer booking page.
            </p>

            <div className="mt-4 rounded-2xl overflow-hidden bg-[#0a0a0a] text-white border border-neutral-800 shadow-xl">
              <div className="relative h-48 bg-neutral-950 overflow-hidden">
                <img
                  src={heroImageUrl || tenant.heroUrl}
                  alt={title || 'Offer preview'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                <span className="absolute top-3 left-3 bg-[#e03131] text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded">
                  {badgeText || 'FEATURED OFFER'}
                </span>
                <div className="absolute top-3 right-3 bg-[#ffd60a] text-black font-display italic font-extrabold text-lg px-3 py-1 rounded-lg shadow">
                  {formatINR(previewFinalPrice)}
                </div>
              </div>

              <div className="p-4">
                <div className="font-display italic font-extrabold uppercase text-2xl text-white">
                  {title || 'Untitled Offer'} —{' '}
                  <span className="text-[#ffd60a]">{formatINR(previewFinalPrice)}</span>
                </div>
                {discountType !== 'none' && discountValue > 0 && (
                  <div className="text-xs text-emerald-400 font-semibold mt-0.5">
                    MRP <span className="line-through text-neutral-500">{formatINR(price)}</span> ·
                    Save {discountType === 'flat' ? formatINR(discountValue) : `${discountValue}%`}
                  </div>
                )}
                <p className="text-xs text-neutral-300 mt-2 leading-relaxed">{description}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {includedServices.map((sName) => (
                    <span
                      key={sName}
                      className="px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-[11px] text-[#ffd60a] font-medium"
                    >
                      ✓ {sName}
                    </span>
                  ))}
                </div>

                <div className="mt-3 pt-3 border-t border-neutral-800 flex flex-wrap justify-between gap-2 text-[11px] text-neutral-400">
                  <span>
                    Valid: {formatDateIST(validFrom)} – {formatDateIST(validTo)}
                  </span>
                  <span>Limit: {totalLimit} passes</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-[#e5e7eb] dark:border-neutral-800 flex items-center justify-between gap-2">
            <span className="text-xs text-[#6b7280]">
              Total active offers on slider: <strong>{coupons.filter((c) => c.status === 'active').length}</strong>
            </span>
            <Link
              to={`/o/${tenant.slug}/${coupons[0]?.slug || 'new-year-special-offer'}`}
              className="px-4 py-2 rounded-lg bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black font-semibold text-xs inline-flex items-center gap-1.5"
            >
              <span>Open Live Customer Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Active Offers List */}
      <div className="space-y-3.5">
        {coupons.map((c) => {
          const isActive = c.status === 'active';
          const bookingsCount = c.bookingsCount || 0;
          const revenue = c.revenue || 0;
          const left = c.leftCount ?? Math.max(0, c.totalLimit - bookingsCount);
          const finalPrice = c.finalPrice ?? calculateFinalPrice(c);
          const baseOfferUrl = `${window.location.origin}/o/${tenant.slug}/${c.slug}`;

          return (
            <div
              key={c.id}
              className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <img
                    src={c.heroImageUrl || c.seo?.ogImage || tenant.heroUrl}
                    alt={c.title}
                    referrerPolicy="no-referrer"
                    className="w-20 h-16 rounded-lg object-cover border border-neutral-200 dark:border-neutral-800 shrink-0 hidden sm:block"
                  />
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                          isActive
                            ? 'bg-[#dcfce7] text-[#166534]'
                            : 'bg-[#fef3c7] text-[#92400e]'
                        }`}
                      >
                        {c.status}
                      </span>
                      {c.badgeText && (
                        <span className="px-2 py-0.5 rounded bg-red-500/10 text-red-600 dark:text-red-400 text-[11px] font-bold">
                          {c.badgeText}
                        </span>
                      )}
                    </div>
                    <h3 className="text-[15px] font-bold mt-1">
                      {c.title} — {formatINR(finalPrice)}
                    </h3>
                    <div className="text-xs text-[#6b7280] mt-0.5">
                      {c.description} · Valid {formatDateIST(c.validFrom)} to{' '}
                      {formatDateIST(c.validTo)}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <Link
                    to={`/o/${tenant.slug}/${c.slug}`}
                    className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 text-xs font-semibold inline-flex items-center gap-1 hover:bg-neutral-100 dark:hover:bg-neutral-800"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleEditCoupon(c)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 text-xs font-semibold inline-flex items-center gap-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleActive(c)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 text-xs font-semibold inline-flex items-center gap-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    {isActive ? (
                      <>
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>Activate</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDuplicate(c)}
                    className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 text-xs font-semibold inline-flex items-center gap-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Duplicate</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(c)}
                    className="px-2.5 py-1.5 rounded-lg border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              {/* Per-Coupon KPI Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 my-3.5">
                <div className="bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3">
                  <div className="text-xs text-[#6b7280]">Views</div>
                  <div className="text-xl font-bold mt-0.5">{c.views}</div>
                </div>
                <div className="bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3">
                  <div className="text-xs text-[#6b7280]">Bookings</div>
                  <div className="text-xl font-bold mt-0.5">
                    {bookingsCount} / {c.totalLimit}
                  </div>
                </div>
                <div className="bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3">
                  <div className="text-xs text-[#6b7280]">Revenue</div>
                  <div className="text-xl font-bold mt-0.5">{formatINR(revenue)}</div>
                </div>
                <div className="bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-3">
                  <div className="text-xs text-[#6b7280]">Left</div>
                  <div className="text-xl font-bold mt-0.5">{left}</div>
                </div>
              </div>

              {/* Share Links & QR Poster Section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-[#e5e7eb] dark:border-neutral-800">
                <div>
                  <strong className="text-xs block mb-2">
                    Share links (tracked by source channel)
                  </strong>
                  <div className="space-y-1.5">
                    {SHARE_SOURCES.map((src) => {
                      const trackedUrl = `${baseOfferUrl}?src=${src.key}`;
                      return (
                        <div key={src.key} className="flex items-center gap-2">
                          <span className="w-[140px] text-xs text-[#6b7280] shrink-0">
                            {src.label}
                          </span>
                          <input
                            type="text"
                            readOnly
                            value={trackedUrl}
                            className="flex-1 bg-[#f3f4f6] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 px-2.5 py-1.5 rounded-lg font-mono text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() => void copyLink(trackedUrl)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold hover:bg-neutral-100 cursor-pointer"
                          >
                            Copy
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <strong className="text-xs block mb-2">In-store QR poster &amp; downloads</strong>
                  <div className="flex items-center gap-4">
                    {qrSvgMap[c.id] && (
                      <div
                        className="w-28 h-28 bg-white border border-[#e5e7eb] rounded-xl p-2 shrink-0"
                        dangerouslySetInnerHTML={{ __html: qrSvgMap[c.id] }}
                      />
                    )}
                    <div className="space-y-2">
                      <p className="text-xs text-[#6b7280] leading-relaxed">
                        Print and place at {tenant.brandName} billing counter. Customers scan with
                        phone camera to claim the {formatINR(finalPrice)} pass.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            void downloadQrPng(
                              `${baseOfferUrl}?src=qr`,
                              `${tenant.slug}-${c.slug}-qr.png`
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-800 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-neutral-100 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Download QR PNG</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            void downloadCouponPosterPdf(tenant, c, `${baseOfferUrl}?src=qr`)
                          }
                          className="px-3 py-1.5 rounded-lg bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Print-Ready PDF Poster</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Offer?"
        description={`Are you sure you want to delete "${deleteTarget?.title}"? Existing customer passes will remain valid, but new claims will be disabled.`}
        confirmLabel="Delete Offer"
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
