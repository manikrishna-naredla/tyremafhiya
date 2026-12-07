import React, { useState, useEffect, useCallback } from 'react';
import {
  Save,
  Plus,
  Trash2,
  UserPlus,
  Building2,
  Loader2,
  Sliders,
  Image as ImageIcon,
  MessageSquareQuote,
  ListOrdered,
  Wrench,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import type {
  HeroSlideItem,
  HowItWorksStep,
  ServiceIconType,
  TenantReviewItem,
  TenantServiceItem,
} from '../../types/models';
import { useToast } from '../../components/ToastContext';
import { ImageUrlOrUpload } from '../../components/ImageUrlOrUpload';
import { renderServiceIcon } from '../../components/AutomotiveIcons';

interface StaffMember {
  uid: string;
  email?: string;
  phone?: string;
  name: string;
  role: 'owner' | 'staff';
  createdAt: string;
}

const SERVICE_ICON_OPTIONS: Array<{ value: ServiceIconType; label: string }> = [
  { value: 'balancing', label: 'Wheel Balancing SVG' },
  { value: 'alignment', label: '3D Wheel Alignment SVG' },
  { value: 'nitrogen', label: 'Nitrogen Air N2 SVG' },
  { value: 'tyre-change', label: 'Tyre Change SVG' },
  { value: 'puncture', label: 'Puncture Shield SVG' },
  { value: 'wrench', label: 'Wrench / General SVG' },
];

export function AdminSettingsPage() {
  const { authFetch, tenant, user, refreshSession } = useAuth();
  const { showToast } = useToast();

  // Active CMS Section filter for quick navigation
  const [activeTab, setActiveTab] = useState<
    'all' | 'branding' | 'slider' | 'services' | 'reviews' | 'how-it-works' | 'team'
  >('all');

  // Brand, Logo, Favicon & Contact Settings
  const [brandName, setBrandName] = useState(tenant?.brandName || '');
  const [subtitle, setSubtitle] = useState(tenant?.subtitle || '');
  const [tagline, setTagline] = useState(tenant?.tagline || '');
  const [taglinePointsText, setTaglinePointsText] = useState(
    (tenant?.taglinePoints || ['Safe Drive', 'Better Performance', 'Longer Tyre Life']).join(', ')
  );
  const [primaryColor, setPrimaryColor] = useState(tenant?.colors?.primary || '#ffd60a');
  const [accentColor, setAccentColor] = useState(tenant?.colors?.accent || '#e11d1d');
  const [logoUrl, setLogoUrl] = useState(tenant?.logoUrl || '/icon.svg');
  const [faviconUrl, setFaviconUrl] = useState(tenant?.faviconUrl || '/icon.svg');
  const [bannerUrl, setBannerUrl] = useState(tenant?.bannerUrl || '');
  const [showTopBanner, setShowTopBanner] = useState<boolean>(tenant?.showTopBanner !== false);
  const [heroUrl, setHeroUrl] = useState(tenant?.heroUrl || '');
  const [visitUsImageUrl, setVisitUsImageUrl] = useState(tenant?.visitUsImageUrl || '');
  const [openHours, setOpenHours] = useState(
    tenant?.openHours || 'Open daily · 9:00 AM – 8:30 PM · Walk-ins welcome'
  );
  const [phonesText, setPhonesText] = useState((tenant?.phones || []).join(', '));
  const [address, setAddress] = useState(tenant?.address || '');
  const [mapsUrl, setMapsUrl] = useState(tenant?.mapsUrl || '');

  // Full Website CMS Sections
  const [heroSlides, setHeroSlides] = useState<HeroSlideItem[]>(tenant?.heroSlides || []);
  const [services, setServices] = useState<TenantServiceItem[]>(tenant?.services || []);
  const [reviews, setReviews] = useState<TenantReviewItem[]>(tenant?.reviews || []);
  const [howItWorks, setHowItWorks] = useState<HowItWorksStep[]>(
    tenant?.howItWorks || [
      {
        step: '1',
        title: 'Claim your ₹999 pass online or at the store',
        description: 'Fill your name & mobile number. Pay online or choose Pay at Store.',
      },
      {
        step: '2',
        title: 'Receive your instant QR voucher code',
        description: 'Save your digital QR pass on your phone or download the PDF.',
      },
      {
        step: '3',
        title: 'Visit Tyre Mafia Siddipet unlimited times for 1 year',
        description: 'Show your QR code at the counter on every visit.',
      },
    ]
  );

  const [savingSettings, setSavingSettings] = useState(false);

  // Staff list
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [staffName, setStaffName] = useState('');
  const [staffEmail, setStaffEmail] = useState('');
  const [staffPhone, setStaffPhone] = useState('');
  const [staffPassword, setStaffPassword] = useState('');

  // Multi-Tenant Creation
  const [newTenantBrand, setNewTenantBrand] = useState('');
  const [newTenantPhone, setNewTenantPhone] = useState('');
  const [newTenantAddress, setNewTenantAddress] = useState('');
  const [creatingTenant, setCreatingTenant] = useState(false);

  useEffect(() => {
    if (tenant) {
      setBrandName(tenant.brandName);
      setSubtitle(tenant.subtitle);
      setTagline(tenant.tagline || 'Unlimited times for one full year.');
      setTaglinePointsText((tenant.taglinePoints || []).join(', '));
      setPrimaryColor(tenant.colors?.primary || '#ffd60a');
      setAccentColor(tenant.colors?.accent || '#e11d1d');
      setLogoUrl(tenant.logoUrl || '/icon.svg');
      setFaviconUrl(tenant.faviconUrl || tenant.logoUrl || '/icon.svg');
      setBannerUrl(tenant.bannerUrl);
      setShowTopBanner(tenant.showTopBanner !== false);
      setHeroUrl(tenant.heroUrl);
      setVisitUsImageUrl(tenant.visitUsImageUrl);
      setOpenHours(tenant.openHours || 'Open daily · 9:00 AM – 8:30 PM · Walk-ins welcome');
      setPhonesText((tenant.phones || []).join(', '));
      setAddress(tenant.address);
      setMapsUrl(tenant.mapsUrl);
      setHeroSlides(tenant.heroSlides || []);
      setServices(tenant.services || []);
      setReviews(tenant.reviews || []);
      if (tenant.howItWorks && tenant.howItWorks.length > 0) {
        setHowItWorks(tenant.howItWorks);
      }
    }
  }, [tenant]);

  const loadSettingsData = useCallback(async () => {
    const res = await authFetch('/api/admin/settings');
    if (res.ok) {
      const data = (await res.json()) as { staff: StaffMember[] };
      setStaff(data.staff || []);
    }
  }, [authFetch]);

  useEffect(() => {
    void loadSettingsData();
  }, [loadSettingsData]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const phones = phonesText
        .split(/[,\s/]+/)
        .map((p: string) => p.trim())
        .filter(Boolean);

      const taglinePoints = taglinePointsText
        .split(',')
        .map((p: string) => p.trim())
        .filter(Boolean);

      const res = await authFetch('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({
          brandName,
          subtitle,
          tagline,
          taglinePoints:
            taglinePoints.length > 0
              ? taglinePoints
              : ['Safe Drive', 'Better Performance', 'Longer Tyre Life'],
          logoUrl,
          faviconUrl,
          bannerUrl,
          showTopBanner,
          heroUrl,
          visitUsImageUrl,
          openHours,
          heroSlides,
          colors: {
            primary: primaryColor,
            accent: accentColor,
            bg: '#0a0a0a',
          },
          phones: phones.length > 0 ? phones : ['7729026218'],
          address,
          mapsUrl,
          services,
          reviews,
          howItWorks,
        }),
      });
      if (res.ok) {
        await refreshSession();
        showToast(
          'All Website Settings Published!',
          'Logo, Favicon, Homepage Slider, Services, Reviews, and Contact settings are now live.'
        );
      } else {
        const err = (await res.json()) as { error?: string };
        showToast('Save Failed', err.error || 'Only owners can update settings', 'error');
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const moveSlide = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= heroSlides.length) return;
    const next = [...heroSlides];
    const temp = next[index];
    next[index] = next[target];
    next[target] = temp;
    setHeroSlides(next);
  };

  const handleInviteStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim() || !staffEmail.trim() || staffPassword.length < 6) {
      showToast(
        'Validation Error',
        'Enter staff name, email, and a password (min 6 chars)',
        'error'
      );
      return;
    }
    const res = await authFetch('/api/admin/settings/staff', {
      method: 'POST',
      body: JSON.stringify({
        name: staffName.trim(),
        email: staffEmail.trim(),
        phone: staffPhone.trim() || undefined,
        role: 'staff',
        password: staffPassword,
      }),
    });
    if (res.ok) {
      setStaffName('');
      setStaffEmail('');
      setStaffPhone('');
      setStaffPassword('');
      showToast('Staff Added', 'Staff member can now sign in to scan and log shop visits.');
      await loadSettingsData();
    } else {
      const err = (await res.json()) as { error?: string };
      showToast('Error', err.error || 'Could not add staff', 'error');
    }
  };

  const handleRemoveStaff = async (uid: string) => {
    const res = await authFetch(`/api/admin/settings/staff/${uid}`, { method: 'DELETE' });
    if (res.ok) {
      showToast('Staff Removed', 'Staff access revoked.');
      await loadSettingsData();
    }
  };

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTenantBrand.trim()) return;
    setCreatingTenant(true);
    try {
      const res = await authFetch('/api/admin/tenants', {
        method: 'POST',
        body: JSON.stringify({
          brandName: newTenantBrand.trim(),
          phone: newTenantPhone.trim() || '9848012345',
          address: newTenantAddress.trim() || 'Main Road, Telangana',
        }),
      });
      if (res.ok) {
        await refreshSession();
        setNewTenantBrand('');
        setNewTenantPhone('');
        setNewTenantAddress('');
        showToast(
          'New Business Tenant Created!',
          'Use the tenant switcher in the top header to manage any business.'
        );
      } else {
        const err = (await res.json()) as { error?: string };
        showToast('Error', err.error || 'Failed to create tenant', 'error');
      }
    } finally {
      setCreatingTenant(false);
    }
  };

  if (!tenant) return null;

  return (
    <div className="space-y-4">
      {/* Top CMS Section Switcher Bar + Save Button */}
      <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 sticky top-[57px] z-20 shadow-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'All Sections', icon: Sliders },
            { id: 'branding', label: 'Logo, Favicon & Images', icon: ImageIcon },
            { id: 'slider', label: `Homepage Slider (${heroSlides.length})`, icon: Sliders },
            { id: 'services', label: `Services & Icons (${services.length})`, icon: Wrench },
            { id: 'reviews', label: `Reviews (${reviews.length})`, icon: MessageSquareQuote },
            { id: 'how-it-works', label: 'How It Works & Contact', icon: ListOrdered },
            { id: 'team', label: 'Staff & Multi-Tenancy', icon: UserPlus },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setActiveTab(
                    tab.id as
                      | 'all'
                      | 'branding'
                      | 'slider'
                      | 'services'
                      | 'reviews'
                      | 'how-it-works'
                      | 'team'
                  )
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black'
                    : 'bg-[#f7f8fa] dark:bg-neutral-950 text-[#6b7280] hover:text-neutral-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleSaveSettings}
          disabled={savingSettings || user?.role !== 'owner'}
          className="px-4 py-2 rounded-lg bg-[#e03131] hover:bg-red-700 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-sm transition-colors"
        >
          {savingSettings ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          <span>Publish All Website Changes</span>
        </button>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-4">
        {/* SECTION 1: BRANDING, LOGO, FAVICON, COLORS & MAIN IMAGES */}
        {(activeTab === 'all' || activeTab === 'branding') && (
          <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-5 space-y-4">
            <div className="border-b border-[#e5e7eb] dark:border-neutral-800 pb-3">
              <h3 className="text-[15px] font-bold">
                1. Brand Identity, Logo, Browser Favicon &amp; Core HD Images
              </h3>
              <p className="text-xs text-[#6b7280] mt-0.5">
                Every image and icon supports both a direct URL (`https://...`) AND instant local file upload.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                  Brand Name *
                </label>
                <input
                  type="text"
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px] font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                  Store Subtitle
                </label>
                <input
                  type="text"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                  Primary Accent Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-9 h-9 rounded border border-[#e5e7eb] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="flex-1 px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                  Badge Red / Secondary Color
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-9 h-9 rounded border border-[#e5e7eb] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="flex-1 px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                  Hero Tagline
                </label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                  3 Trust Highlight Badges (comma separated)
                </label>
                <input
                  type="text"
                  value={taglinePointsText}
                  onChange={(e) => setTaglinePointsText(e.target.value)}
                  placeholder="Safe Drive, Better Performance, Longer Tyre Life"
                  className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
                />
              </div>
            </div>

            {/* Logo & Favicon URL + Upload Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
              <ImageUrlOrUpload
                label="Brand Header Logo (URL or File Upload)"
                helperText="Displayed in the sticky navigation header and PDF posters. Supports PNG, JPG, or SVG."
                value={logoUrl}
                onChange={setLogoUrl}
                previewAspect="square"
                onUploadSuccess={() =>
                  showToast('Brand Logo Uploaded', 'Click Publish All Website Changes to save.')
                }
                onUploadError={(msg) => showToast('Upload Error', msg, 'error')}
              />

              <ImageUrlOrUpload
                label="Website Browser Favicon Icon (URL or File Upload)"
                helperText="Updates the browser tab icon (<link rel='icon'>) and mobile home screen icon."
                value={faviconUrl}
                onChange={setFaviconUrl}
                previewAspect="square"
                onUploadSuccess={() =>
                  showToast('Favicon Uploaded', 'Click Publish All Website Changes to save.')
                }
                onUploadError={(msg) => showToast('Upload Error', msg, 'error')}
              />
            </div>

            {/* Top Banner, Hero Image & Store Visit Us Image URL + Upload Controls */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <div className="space-y-2">
                <ImageUrlOrUpload
                  label="Top Promotional Banner (URL or Upload)"
                  helperText="Wide banner displayed at the very top of the customer page."
                  value={bannerUrl}
                  onChange={setBannerUrl}
                  previewAspect="banner"
                  compact
                  onUploadSuccess={() =>
                    showToast('Top Banner Uploaded', 'Click Publish All Website Changes to save.')
                  }
                />
                <label className="flex items-center gap-2 text-xs font-semibold px-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showTopBanner}
                    onChange={(e) => setShowTopBanner(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <span>Show Top Promotional Banner on Website</span>
                </label>
              </div>

              <ImageUrlOrUpload
                label="Main Hero Car Image (URL or Upload)"
                helperText="Default 8K hero image for your main landing section."
                value={heroUrl}
                onChange={setHeroUrl}
                compact
                onUploadSuccess={() =>
                  showToast('Hero Image Uploaded', 'Click Publish All Website Changes to save.')
                }
              />

              <ImageUrlOrUpload
                label="Visit Us Showroom Image (URL or Upload)"
                helperText="Displayed inside the 'Visit Us in Siddipet' store section."
                value={visitUsImageUrl}
                onChange={setVisitUsImageUrl}
                compact
                onUploadSuccess={() =>
                  showToast('Showroom Image Uploaded', 'Click Publish All Website Changes to save.')
                }
              />
            </div>
          </div>
        )}

        {/* SECTION 2: HOMEPAGE HERO SLIDER & MAIN OFFERS CAROUSEL MANAGER */}
        {(activeTab === 'all' || activeTab === 'slider') && (
          <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] dark:border-neutral-800 pb-3">
              <div>
                <h3 className="text-[15px] font-bold">
                  2. Homepage Hero Slider &amp; Main Offers Carousel ({heroSlides.length} Slides)
                </h3>
                <p className="text-xs text-[#6b7280] mt-0.5">
                  Control the auto-playing homepage slides. Each slide supports its own Title, Price Badge, Linked Coupon, and Image (URL or Upload).
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setHeroSlides((prev) => [
                    ...prev,
                    {
                      id: `slide_${Date.now().toString(36)}`,
                      title: 'Special Seasonal Care Pass',
                      titleTe: 'ప్రత్యేక సీజనల్ కేర్ పాస్',
                      subtitle:
                        'Unlimited Wheel Balancing, 3D Alignment, Nitrogen Air & Puncture Care for 1 full year.',
                      badgeText: 'LIMITED TIME OFFER · UNLIMITED VISITS',
                      priceBadge: '₹999',
                      priceSubtext: '1 YEAR · UNLIMITED',
                      imageUrl: '/src/assets/images/hd_hero_sports_car_1796478572353.jpg',
                      couponSlug: 'new-year-special-offer',
                      ctaText: 'Claim Offer Now',
                      active: true,
                    },
                  ])
                }
                className="px-3.5 py-2 rounded-lg bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Hero Slide</span>
              </button>
            </div>

            <div className="space-y-3.5">
              {heroSlides.map((slide, idx) => (
                <div
                  key={slide.id || idx}
                  className="p-4 rounded-xl bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black text-xs font-extrabold">
                        SLIDE #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...heroSlides];
                          next[idx] = { ...slide, active: !slide.active };
                          setHeroSlides(next);
                        }}
                        className={`px-2.5 py-1 rounded text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                          slide.active !== false
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                            : 'bg-neutral-200 dark:bg-neutral-800 text-neutral-500'
                        }`}
                      >
                        {slide.active !== false ? (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Visible on Homepage</span>
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Hidden</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveSlide(idx, -1)}
                        className="p-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 disabled:opacity-40 cursor-pointer"
                        title="Move Slide Up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === heroSlides.length - 1}
                        onClick={() => moveSlide(idx, 1)}
                        className="p-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 disabled:opacity-40 cursor-pointer"
                        title="Move Slide Down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setHeroSlides(heroSlides.filter((_, sIdx) => sIdx !== idx))
                        }
                        className="p-1.5 rounded border border-red-200 dark:border-red-900/50 text-red-600 hover:bg-red-50 cursor-pointer"
                        title="Delete Slide"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Slide Headline (English)
                      </label>
                      <input
                        type="text"
                        value={slide.title}
                        onChange={(e) => {
                          const next = [...heroSlides];
                          next[idx] = { ...slide, title: e.target.value };
                          setHeroSlides(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Slide Headline (Telugu - Optional)
                      </label>
                      <input
                        type="text"
                        value={slide.titleTe || ''}
                        onChange={(e) => {
                          const next = [...heroSlides];
                          next[idx] = { ...slide, titleTe: e.target.value };
                          setHeroSlides(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Top Promo Badge Text
                      </label>
                      <input
                        type="text"
                        value={slide.badgeText}
                        onChange={(e) => {
                          const next = [...heroSlides];
                          next[idx] = { ...slide, badgeText: e.target.value };
                          setHeroSlides(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Price Badge (e.g. ₹999)
                      </label>
                      <input
                        type="text"
                        value={slide.priceBadge}
                        onChange={(e) => {
                          const next = [...heroSlides];
                          next[idx] = { ...slide, priceBadge: e.target.value };
                          setHeroSlides(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-bold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Price Subtext (e.g. 1 YEAR · UNLIMITED)
                      </label>
                      <input
                        type="text"
                        value={slide.priceSubtext || ''}
                        onChange={(e) => {
                          const next = [...heroSlides];
                          next[idx] = { ...slide, priceSubtext: e.target.value };
                          setHeroSlides(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Linked Offer Coupon Slug
                      </label>
                      <input
                        type="text"
                        value={slide.couponSlug || ''}
                        onChange={(e) => {
                          const next = [...heroSlides];
                          next[idx] = { ...slide, couponSlug: e.target.value };
                          setHeroSlides(next);
                        }}
                        placeholder="new-year-special-offer"
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                      Slide Description / Subtitle
                    </label>
                    <input
                      type="text"
                      value={slide.subtitle}
                      onChange={(e) => {
                        const next = [...heroSlides];
                        next[idx] = { ...slide, subtitle: e.target.value };
                        setHeroSlides(next);
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                    />
                  </div>

                  <ImageUrlOrUpload
                    label={`Slide #${idx + 1} HD Image (URL or File Upload)`}
                    value={slide.imageUrl}
                    onChange={(newUrl) => {
                      const next = [...heroSlides];
                      next[idx] = { ...slide, imageUrl: newUrl };
                      setHeroSlides(next);
                    }}
                    compact
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION 3: INCLUDED SERVICES, CUSTOM SVG ICONS & 8K HD IMAGES */}
        {(activeTab === 'all' || activeTab === 'services') && (
          <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] dark:border-neutral-800 pb-3">
              <div>
                <h3 className="text-[15px] font-bold">
                  3. Included Services, Custom Vector SVG Icons &amp; HD Photos ({services.length})
                </h3>
                <p className="text-xs text-[#6b7280] mt-0.5">
                  Customize each service card with a custom vector SVG emblem and either a direct Image URL or uploaded photo.
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setServices((prev) => [
                    ...prev,
                    {
                      id: `svc-${Date.now().toString(36)}`,
                      name: 'New Automotive Service',
                      nameTe: 'కొత్త సర్వీస్',
                      description: 'Unlimited · 1 year',
                      descriptionTe: 'అపరిమిత · 1 సంవత్సరం',
                      iconType: 'wrench',
                      imageUrl: '/src/assets/images/hd_service_wheel_balancing_1796478573089.jpg',
                    },
                  ])
                }
                className="px-3.5 py-2 rounded-lg bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Service Card</span>
              </button>
            </div>

            <div className="space-y-3.5">
              {services.map((svc, idx) => (
                <div
                  key={svc.id}
                  className="p-4 rounded-xl bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-8 h-8 rounded-lg bg-neutral-900 text-[#ffd60a] flex items-center justify-center">
                        {renderServiceIcon(svc.iconType, svc.name, 'w-5 h-5')}
                      </span>
                      <strong className="text-xs uppercase tracking-wider">
                        Service 0{idx + 1}: {svc.name}
                      </strong>
                    </div>

                    <button
                      type="button"
                      onClick={() => setServices(services.filter((_, i) => i !== idx))}
                      className="px-2.5 py-1 rounded border border-red-200 text-red-600 text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-50 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Service Name (English)
                      </label>
                      <input
                        type="text"
                        value={svc.name}
                        onChange={(e) => {
                          const next = [...services];
                          next[idx] = { ...svc, name: e.target.value };
                          setServices(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Service Name (Telugu · తెలుగు)
                      </label>
                      <input
                        type="text"
                        value={svc.nameTe || ''}
                        onChange={(e) => {
                          const next = [...services];
                          next[idx] = { ...svc, nameTe: e.target.value };
                          setServices(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Custom Vector SVG Icon
                      </label>
                      <select
                        value={svc.iconType || 'wrench'}
                        onChange={(e) => {
                          const next = [...services];
                          next[idx] = {
                            ...svc,
                            iconType: e.target.value as ServiceIconType,
                          };
                          setServices(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold"
                      >
                        {SERVICE_ICON_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Description (English)
                      </label>
                      <input
                        type="text"
                        value={svc.description}
                        onChange={(e) => {
                          const next = [...services];
                          next[idx] = { ...svc, description: e.target.value };
                          setServices(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Description (Telugu - Optional)
                      </label>
                      <input
                        type="text"
                        value={svc.descriptionTe || ''}
                        onChange={(e) => {
                          const next = [...services];
                          next[idx] = { ...svc, descriptionTe: e.target.value };
                          setServices(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                      />
                    </div>
                  </div>

                  <ImageUrlOrUpload
                    label={`${svc.name} HD Photo / SVG (URL or Upload)`}
                    value={svc.imageUrl}
                    onChange={(newUrl) => {
                      const next = [...services];
                      next[idx] = { ...svc, imageUrl: newUrl };
                      setServices(next);
                    }}
                    compact
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION 4: CUSTOMER REVIEWS & TESTIMONIALS MANAGER */}
        {(activeTab === 'all' || activeTab === 'reviews') && (
          <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e5e7eb] dark:border-neutral-800 pb-3">
              <div>
                <h3 className="text-[15px] font-bold">
                  4. Customer Reviews &amp; Driver Testimonials ({reviews.length})
                </h3>
                <p className="text-xs text-[#6b7280] mt-0.5">
                  Manage verified driver testimonials with star ratings and optional customer avatar photos (URL or Upload).
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setReviews((prev) => [
                    ...prev,
                    {
                      id: `rev_${Date.now().toString(36)}`,
                      name: 'Praveen K.',
                      role: 'Tata Nexon Owner, Siddipet',
                      rating: 5,
                      text: 'Amazing 3D wheel alignment and nitrogen service. The ₹999 annual pass paid for itself in just 2 visits!',
                      avatarColor: '#e03131',
                      avatarUrl: '',
                    },
                  ])
                }
                className="px-3.5 py-2 rounded-lg bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add Customer Review</span>
              </button>
            </div>

            <div className="space-y-3">
              {reviews.map((rev, idx) => (
                <div
                  key={rev.id || idx}
                  className="p-4 rounded-xl bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 space-y-3"
                >
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Customer Name
                      </label>
                      <input
                        type="text"
                        value={rev.name}
                        onChange={(e) => {
                          const next = [...reviews];
                          next[idx] = { ...rev, name: e.target.value };
                          setReviews(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Vehicle / Role
                      </label>
                      <input
                        type="text"
                        value={rev.role || ''}
                        onChange={(e) => {
                          const next = [...reviews];
                          next[idx] = { ...rev, role: e.target.value };
                          setReviews(next);
                        }}
                        placeholder="Hyundai Creta Owner"
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                        Star Rating
                      </label>
                      <select
                        value={rev.rating || 5}
                        onChange={(e) => {
                          const next = [...reviews];
                          next[idx] = { ...rev, rating: Number(e.target.value) };
                          setReviews(next);
                        }}
                        className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold"
                      >
                        <option value={5}>5 Stars (★★★★★)</option>
                        <option value={4}>4 Stars (★★★★)</option>
                        <option value={3}>3 Stars (★★★)</option>
                      </select>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => setReviews(reviews.filter((_, rIdx) => rIdx !== idx))}
                        className="px-2.5 py-1.5 rounded border border-red-200 text-red-600 text-xs font-semibold inline-flex items-center gap-1 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Remove Review</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                      Review Quote
                    </label>
                    <textarea
                      rows={2}
                      value={rev.text}
                      onChange={(e) => {
                        const next = [...reviews];
                        next[idx] = { ...rev, text: e.target.value };
                        setReviews(next);
                      }}
                      className="w-full px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                    />
                  </div>

                  <ImageUrlOrUpload
                    label="Customer Avatar Photo (Optional — URL or Upload)"
                    value={rev.avatarUrl || ''}
                    onChange={(newUrl) => {
                      const next = [...reviews];
                      next[idx] = { ...rev, avatarUrl: newUrl };
                      setReviews(next);
                    }}
                    previewAspect="square"
                    compact
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SECTION 5: HOW IT WORKS STEPS & STORE CONTACT DETAILS */}
        {(activeTab === 'all' || activeTab === 'how-it-works') && (
          <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-5 space-y-4">
            <div className="border-b border-[#e5e7eb] dark:border-neutral-800 pb-3">
              <h3 className="text-[15px] font-bold">
                5. &ldquo;How It Works&rdquo; Steps &amp; Store Contact / Location Details
              </h3>
              <p className="text-xs text-[#6b7280] mt-0.5">
                Customize the 3 onboarding steps, store opening hours, phone numbers, and Google Maps link.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                  Phone Numbers (comma separated)
                </label>
                <input
                  type="text"
                  value={phonesText}
                  onChange={(e) => setPhonesText(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                  Opening Hours Text
                </label>
                <input
                  type="text"
                  value={openHours}
                  onChange={(e) => setOpenHours(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                  Store Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#6b7280] mb-1">
                  Google Maps Directions URL
                </label>
                <input
                  type="url"
                  value={mapsUrl}
                  onChange={(e) => setMapsUrl(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-[13px]"
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <strong className="text-xs uppercase tracking-wider text-[#6b7280] block">
                How It Works Steps ({howItWorks.length})
              </strong>
              {howItWorks.map((stepObj, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 md:grid-cols-[50px_1fr_1.5fr] gap-2.5 items-center p-3 rounded-lg bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800"
                >
                  <input
                    type="text"
                    value={stepObj.step || stepObj.id || String(idx + 1)}
                    onChange={(e) => {
                      const next = [...howItWorks];
                      next[idx] = { ...stepObj, step: e.target.value, id: e.target.value };
                      setHowItWorks(next);
                    }}
                    className="px-2 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-bold text-center"
                  />
                  <input
                    type="text"
                    value={stepObj.title}
                    onChange={(e) => {
                      const next = [...howItWorks];
                      next[idx] = { ...stepObj, title: e.target.value };
                      setHowItWorks(next);
                    }}
                    placeholder="Step Title"
                    className="px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs font-semibold"
                  />
                  <input
                    type="text"
                    value={stepObj.description || stepObj.body || ''}
                    onChange={(e) => {
                      const next = [...howItWorks];
                      next[idx] = { ...stepObj, description: e.target.value, body: e.target.value };
                      setHowItWorks(next);
                    }}
                    placeholder="Step Description"
                    className="px-2.5 py-1.5 rounded border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-900 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </form>

      {/* SECTION 6: STAFF ACCOUNTS & MULTI-TENANT WHITE-LABEL PROVISIONING */}
      {(activeTab === 'all' || activeTab === 'team') && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Staff Access */}
          <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-5">
            <h3 className="text-[15px] font-semibold mb-1 flex items-center gap-1.5">
              <UserPlus className="w-4 h-4" />
              <span>Staff Accounts ({staff.length})</span>
            </h3>
            <p className="text-xs text-[#6b7280] mb-3">
              Staff members can log in via mobile OTP or email to scan customer QR passes and log shop
              visits.
            </p>

            <form onSubmit={handleInviteStaff} className="grid grid-cols-2 gap-2 mb-4">
              <input
                type="text"
                required
                placeholder="Staff Name *"
                value={staffName}
                onChange={(e) => setStaffName(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs"
              />
              <input
                type="tel"
                maxLength={10}
                placeholder="10-digit Mobile (for OTP)"
                value={staffPhone}
                onChange={(e) => setStaffPhone(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs"
              />
              <input
                type="email"
                required
                placeholder="Staff Email *"
                value={staffEmail}
                onChange={(e) => setStaffEmail(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6 chars) *"
                value={staffPassword}
                onChange={(e) => setStaffPassword(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs"
              />
              <button
                type="submit"
                className="col-span-2 py-2 rounded-lg bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black font-semibold text-xs cursor-pointer"
              >
                + Add Staff Member
              </button>
            </form>

            <div className="space-y-2">
              {staff.map((m) => (
                <div
                  key={m.uid}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-[#f7f8fa] dark:bg-neutral-950 border border-[#e5e7eb] dark:border-neutral-800 text-xs"
                >
                  <div>
                    <span className="font-semibold">{m.name}</span>{' '}
                    <span className="px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-neutral-800 text-[10px] uppercase font-bold">
                      {m.role}
                    </span>
                    <div className="text-[11px] text-[#6b7280]">
                      {m.phone ? `+91 ${m.phone}` : ''} {m.email ? `· ${m.email}` : ''}
                    </div>
                  </div>
                  {m.role !== 'owner' && user?.role === 'owner' && (
                    <button
                      type="button"
                      onClick={() => void handleRemoveStaff(m.uid)}
                      className="text-red-500 hover:underline text-xs cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Multi-Tenant White-Label Provisioning */}
          <div className="bg-white dark:bg-neutral-900 border border-[#e5e7eb] dark:border-neutral-800 rounded-xl p-5">
            <h3 className="text-[15px] font-semibold mb-1 flex items-center gap-1.5">
              <Building2 className="w-4 h-4" />
              <span>Add Another Business Tenant (Multi-Tenancy)</span>
            </h3>
            <p className="text-xs text-[#6b7280] mb-3">
              CouponPass is multi-tenant out of the box. Create another shop (e.g., salon, gym, car
              detailing studio) with its own `/o/:tenantSlug/:couponSlug` URL.
            </p>

            <form onSubmit={handleCreateTenant} className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                  Brand Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Apex Auto Spa"
                  value={newTenantBrand}
                  onChange={(e) => setNewTenantBrand(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                    Contact Phone
                  </label>
                  <input
                    type="tel"
                    maxLength={10}
                    placeholder="9848012345"
                    value={newTenantPhone}
                    onChange={(e) => setNewTenantPhone(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[#6b7280] mb-1">
                    Store Address
                  </label>
                  <input
                    type="text"
                    placeholder="Hyderabad Road, Siddipet"
                    value={newTenantAddress}
                    onChange={(e) => setNewTenantAddress(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-neutral-700 bg-white dark:bg-neutral-950 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={creatingTenant}
                className="w-full py-2 rounded-lg bg-[#111827] dark:bg-[#ffd60a] text-white dark:text-black font-semibold text-xs cursor-pointer"
              >
                {creatingTenant ? 'Creating Tenant...' : '+ Create Business Tenant'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
