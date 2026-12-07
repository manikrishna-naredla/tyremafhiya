import React, { useEffect } from 'react';
import { ServiceIconType } from '../types/models';

export function BrandWheelEmblemSvg({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="3.5" strokeDasharray="6 3" />
      <circle cx="24" cy="24" r="15" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="24" cy="24" r="5" fill="currentColor" />
      <path
        d="M24 9V19M24 29V39M9 24H19M29 24H39M13.4 13.4L20.4 20.4M27.6 27.6L34.6 34.6M34.6 13.4L27.6 20.4M20.4 27.6L13.4 34.6"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WheelBalancingSvg({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="18" cy="18" r="14" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="18" cy="18" r="9.5" stroke="currentColor" strokeWidth="1.8" strokeDasharray="4 2" />
      <circle cx="18" cy="18" r="3.5" fill="currentColor" />
      <path
        d="M18 8.5V14.5M18 21.5V27.5M8.5 18H14.5M21.5 18H27.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <rect x="24" y="5" width="6" height="3" rx="1" fill="#ffd60a" />
    </svg>
  );
}

export function WheelAlignmentSvg({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="5" y="6" width="6" height="10" rx="2" stroke="currentColor" strokeWidth="2.2" />
      <rect x="25" y="6" width="6" height="10" rx="2" stroke="currentColor" strokeWidth="2.2" />
      <rect x="5" y="20" width="6" height="10" rx="2" stroke="currentColor" strokeWidth="2.2" />
      <rect x="25" y="20" width="6" height="10" rx="2" stroke="currentColor" strokeWidth="2.2" />
      <path d="M11 11H25M11 25H25M18 7V29" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <circle cx="18" cy="18" r="3.5" fill="#ffd60a" />
      <path d="M14 18H22" stroke="#09090b" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function NitrogenAirSvg({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="18" cy="18" r="14" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M12.5 23V13L20.5 23V13"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <text x="22.5" y="25" fill="#ffd60a" fontSize="9" fontWeight="900" fontFamily="monospace">
        2
      </text>
      <path d="M11 9.5C13 8 15.4 7.2 18 7.2" stroke="#ffd60a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function TyreChangeSvg({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="18" cy="18" r="12" stroke="currentColor" strokeWidth="2.4" />
      <circle cx="18" cy="18" r="5" stroke="currentColor" strokeWidth="2" />
      <path d="M18 3L21 6.5H15L18 3ZM18 33L15 29.5H21L18 33Z" fill="#ffd60a" />
      <path
        d="M9.5 9.5L14 14M22 22L26.5 26.5M26.5 9.5L22 14M14 22L9.5 26.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function TyrePunctureSvg({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M18 4L29 8.5V17.5C29 24.8 24.2 30.6 18 32.5C11.8 30.6 7 24.8 7 17.5V8.5L18 4Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path
        d="M13.5 18.2L16.7 21.4L23 14.8"
        stroke="#ffd60a"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function WrenchServiceSvg({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M27.5 8.5C25.2 6.2 21.7 5.8 18.9 7.4L23 11.5L20.5 14L16.4 9.9C14.8 12.7 15.2 16.2 17.5 18.5C19.5 20.5 22.4 21.1 25 20.2L29.5 24.7C30.3 25.5 31.6 25.5 32.4 24.7C33.2 23.9 33.2 22.6 32.4 21.8L27.9 17.3C28.8 14.7 28.2 11.8 27.5 8.5Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M6 27L15.5 17.5" stroke="#ffd60a" strokeWidth="2.8" strokeLinecap="round" />
    </svg>
  );
}

/* ============================================================================
   REAL PAYMENT & CHECKOUT VECTOR SVGS (UPI, Online Pay, Pay at Store)
============================================================================ */

export function UpiOnlinePaySvg({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="2" y="5" width="28" height="22" rx="4" stroke="currentColor" strokeWidth="2" />
      <path d="M2 11H30" stroke="currentColor" strokeWidth="2" />
      {/* UPI double chevron emblem */}
      <path d="M18 15L22 19L18 23" stroke="#22c55e" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22.5 15L26.5 19L22.5 23" stroke="#f97316" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="6" y="16" width="8" height="4" rx="1" fill="#ffd60a" />
    </svg>
  );
}

export function PayAtStoreCounterSvg({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M4 13L6.5 5H25.5L28 13"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4 13C4 14.7 5.3 16 7 16C8.7 16 10 14.7 10 13C10 14.7 11.3 16 13 16C14.7 16 16 14.7 16 13C16 14.7 17.3 16 19 16C20.7 16 22 14.7 22 13C22 14.7 23.3 16 25 16C26.7 16 28 14.7 28 13"
        stroke="#ffd60a"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path d="M6 16V27H26V16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <path d="M13 27V20H19V27" stroke="#ffd60a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function PaymentMethodsBadgesSvg({ className = 'h-4' }: { className?: string }) {
  return (
    <div className={`inline-flex items-center gap-1.5 flex-wrap justify-center ${className}`}>
      {/* UPI Badge */}
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#18181b] border border-[#2e2e32] text-[10px] font-bold tracking-wider text-white">
        <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none">
          <path d="M4 3L9 8L4 13" stroke="#f97316" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 3L13 8L8 13" stroke="#22c55e" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        UPI
      </span>
      {/* GPay Badge */}
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#18181b] border border-[#2e2e32] text-[10px] font-bold text-white">
        <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="6" stroke="#3b82f6" strokeWidth="2" />
          <path d="M8 5V11M5 8H11" stroke="#22c55e" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        GPay
      </span>
      {/* PhonePe Badge */}
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#18181b] border border-[#2e2e32] text-[10px] font-bold text-white">
        <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none">
          <rect x="2" y="2" width="12" height="12" rx="3" fill="#7c3aed" />
          <text x="5" y="11.5" fill="#fff" fontSize="9" fontWeight="bold">
            पे
          </text>
        </svg>
        PhonePe
      </span>
      {/* Cards Badge */}
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#18181b] border border-[#2e2e32] text-[10px] font-bold text-white">
        <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none">
          <circle cx="6" cy="8" r="4" fill="#ef4444" fillOpacity="0.85" />
          <circle cx="10" cy="8" r="4" fill="#f59e0b" fillOpacity="0.85" />
        </svg>
        Cards
      </span>
    </div>
  );
}

/* ============================================================================
   REAL AUTOMOTIVE TAGLINE & TRUST ROW VECTOR SVGS
============================================================================ */

export function SafeDriveSteeringSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="2.5" fill="currentColor" />
      <path d="M4.5 10.5H19.5M12 14.5V20.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function PerformanceGaugeSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M4 17C2.9 15.2 2.5 13 3 10.8C4 6.5 8 3.5 12.4 3.5C16.8 3.5 20.5 6.8 21.2 11.2C21.5 13.2 21 15.3 19.9 17"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path d="M12 14L16.5 8.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="12" cy="14" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function TyreTreadLifeSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="6" y="3" width="12" height="18" rx="3" stroke="currentColor" strokeWidth="2.2" />
      <path
        d="M9 7L12 9L15 7M9 11.5L12 13.5L15 11.5M9 16L12 18L15 16"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function renderTaglinePointIcon(pointText: string, index: number, className = 'w-3.5 h-3.5') {
  const lower = (pointText || '').toLowerCase();
  if (lower.includes('safe') || lower.includes('drive') || index === 0) {
    return <SafeDriveSteeringSvg className={className} />;
  }
  if (lower.includes('perform') || lower.includes('speed') || index === 1) {
    return <PerformanceGaugeSvg className={className} />;
  }
  return <TyreTreadLifeSvg className={className} />;
}

export function UnlimitedVisitsInfinitySvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M18.178 8C20.5 8 22 9.8 22 12C22 14.2 20.5 16 18.178 16C16.2 16 14.5 14.4 12 12C9.5 9.6 7.8 8 5.822 8C3.5 8 2 9.8 2 12C2 14.2 3.5 16 5.822 16C7.8 16 9.5 14.4 12 12C14.5 9.6 16.2 8 18.178 8Z"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function FiveServicesWheelSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 3V9M19.5 9.5L14.5 11.2M16.8 18.5L13.5 14.2M7.2 18.5L10.5 14.2M4.5 9.5L9.5 11.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function StoreLocationPinSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 21C16.5 16.2 19 12.7 19 9C19 5.134 15.866 2 12 2C8.134 2 5 5.134 5 9C5 12.7 7.5 16.2 12 21Z"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <circle cx="12" cy="9" r="2.8" fill="currentColor" />
    </svg>
  );
}

export function LimitedPassTicketSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M3 7C3 5.9 3.9 5 5 5H19C20.1 5 21 5.9 21 7V9.5C19.6 9.5 18.5 10.6 18.5 12C18.5 13.4 19.6 14.5 21 14.5V17C21 18.1 20.1 19 19 19H5C3.9 19 3 18.1 3 17V14.5C4.4 14.5 5.5 13.4 5.5 12C5.5 10.6 4.4 9.5 3 9.5V7Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <path d="M10 5V19" stroke="currentColor" strokeWidth="1.8" strokeDasharray="3 2" />
    </svg>
  );
}

/* ============================================================================
   HOW IT WORKS STEP SVGS & SOCIAL / MAPS / PHONE BRAND SVGS
============================================================================ */

export function StepClaimFormSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="5" y="3" width="14" height="18" rx="2.5" stroke="currentColor" strokeWidth="2" />
      <path d="M9 8H15M9 12H15M9 16H12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function StepQrScanSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="2" />
      <path d="M14 14H17V17H14V14ZM18 18H21V21H18V18ZM18 14H21M14 18V21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function StepCarYearCareSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M5 11L7 6H17L19 11M4 11H20V17H4V11Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="7.5" cy="14" r="1.5" fill="currentColor" />
      <circle cx="16.5" cy="14" r="1.5" fill="currentColor" />
      <path d="M6 17V19M18 17V19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function WhatsAppBrandSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 2C6.48 2 2 6.32 2 11.65C2 13.7 2.66 15.6 3.78 17.16L2.5 21.5L7.02 20.26C8.5 21.14 10.2 21.65 12 21.65C17.52 21.65 22 17.33 22 12C22 6.67 17.52 2 12 2Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M8.6 8.2C8.3 8.2 7.8 8.5 7.8 9.4C7.8 10.6 8.9 12.3 10.3 13.6C11.7 14.9 13.5 15.7 14.6 15.7C15.5 15.7 15.9 15.1 16 14.6L14.3 13.7L13.4 14.5C12.2 14 10.6 12.6 10.1 11.3L10.8 10.5L10 8.5C9.7 8.2 9.1 8.2 8.6 8.2Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function GoogleMapsPinSvg({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M12 21.5C16.8 16.5 19.5 12.8 19.5 8.8C19.5 4.7 16.1 1.5 12 1.5C7.9 1.5 4.5 4.7 4.5 8.8C4.5 12.8 7.2 16.5 12 21.5Z"
        stroke="#ffd60a"
        strokeWidth="2.1"
      />
      <circle cx="12" cy="8.8" r="3" fill="#e11d1d" />
    </svg>
  );
}

export function renderServiceIcon(
  iconType?: ServiceIconType,
  serviceName?: string,
  className = 'w-5 h-5'
): React.ReactNode {
  const lower = (serviceName || '').toLowerCase();
  const resolved: ServiceIconType =
    iconType ||
    (lower.includes('balanc')
      ? 'balancing'
      : lower.includes('align')
        ? 'alignment'
        : lower.includes('nitro') || lower.includes('air')
          ? 'nitrogen'
          : lower.includes('change') || lower.includes('mount')
            ? 'tyre-change'
            : lower.includes('puncture') || lower.includes('repair')
              ? 'puncture'
              : 'wrench');

  switch (resolved) {
    case 'balancing':
      return <WheelBalancingSvg className={className} />;
    case 'alignment':
      return <WheelAlignmentSvg className={className} />;
    case 'nitrogen':
      return <NitrogenAirSvg className={className} />;
    case 'tyre-change':
      return <TyreChangeSvg className={className} />;
    case 'puncture':
    case 'shield':
      return <TyrePunctureSvg className={className} />;
    default:
      return <WrenchServiceSvg className={className} />;
  }
}

export function useDynamicFavicon(faviconUrl?: string, logoUrl?: string) {
  useEffect(() => {
    const href = faviconUrl?.trim() || logoUrl?.trim() || '/icon.svg';
    if (!href) return;

    let link = document.querySelector<HTMLLinkElement>("link[rel~='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = href;

    let appleLink = document.querySelector<HTMLLinkElement>("link[rel='apple-touch-icon']");
    if (!appleLink) {
      appleLink = document.createElement('link');
      appleLink.rel = 'apple-touch-icon';
      document.head.appendChild(appleLink);
    }
    appleLink.href = href;
  }, [faviconUrl, logoUrl]);
}

export interface DynamicSeoMetaOptions {
  title?: string;
  description?: string;
  image?: string;
  url?: string;
  siteName?: string;
  faviconUrl?: string;
  logoUrl?: string;
}

export function useDynamicSeoMeta({
  title,
  description,
  image,
  url,
  siteName,
  faviconUrl,
  logoUrl,
}: DynamicSeoMetaOptions) {
  useDynamicFavicon(faviconUrl, logoUrl);

  useEffect(() => {
    if (title) {
      document.title = title;
    }

    const upsertMeta = (attr: 'name' | 'property', key: string, content?: string) => {
      if (!content) return;
      let el = document.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attr, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const resolvedImage = image
      ? image.startsWith('http') || image.startsWith('data:')
        ? image
        : `${window.location.origin}${image.startsWith('/') ? '' : '/'}${image}`
      : undefined;

    upsertMeta('name', 'description', description);
    upsertMeta('property', 'og:title', title);
    upsertMeta('property', 'og:description', description);
    upsertMeta('property', 'og:image', resolvedImage);
    upsertMeta('property', 'og:url', url);
    upsertMeta('property', 'og:site_name', siteName);
    upsertMeta('name', 'twitter:title', title);
    upsertMeta('name', 'twitter:description', description);
    upsertMeta('name', 'twitter:image', resolvedImage);

    if (url) {
      let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
      }
      canonical.href = url;
    }
  }, [title, description, image, url, siteName]);
}
