export type UserRole = 'owner' | 'staff';

export type DiscountType = 'none' | 'percent' | 'flat';

export type CouponStatus = 'draft' | 'active' | 'paused' | 'expired';

export type PassMode = 'online' | 'offline';

export type PaymentMethod = 'UPI' | 'Card' | 'Net Banking' | 'Pay at store' | 'Cash';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export type PassStatus = 'pending' | 'active' | 'expired' | 'cancelled';

export type TrafficSource = 'instagram' | 'whatsapp' | 'facebook' | 'qr' | 'direct' | 'walk-in';

export type CouponIconName = 'wheel' | 'car' | 'drop' | 'sparkle' | 'shield' | 'wrench' | 'tag';

export type ServiceIconType =
  | 'balancing'
  | 'alignment'
  | 'nitrogen'
  | 'tyre-change'
  | 'puncture'
  | 'shield'
  | 'wrench';

export interface TenantServiceItem {
  id: string;
  name: string;
  nameTe?: string;
  imageUrl: string;
  description: string;
  descriptionTe?: string;
  iconType?: ServiceIconType;
}

export interface TenantReviewItem {
  id?: string;
  name: string;
  role?: string;
  text: string;
  textTe?: string;
  avatarColor: string;
  avatarUrl?: string;
  rating?: number;
}

export interface HeroSlideItem {
  id: string;
  badge?: string;
  badgeText?: string;
  badgeTextTe?: string;
  title: string;
  titleTe?: string;
  subtitle: string;
  subtitleTe?: string;
  imageUrl: string;
  priceBadge: string;
  priceSub?: string;
  priceSubtext?: string;
  couponSlug?: string;
  ctaText?: string;
  active: boolean;
}

export interface HowItWorksStep {
  id?: string;
  step?: string;
  title: string;
  titleTe?: string;
  body?: string;
  description?: string;
  descriptionTe?: string;
}

export interface Tenant {
  id: string;
  slug: string;
  brandName: string;
  subtitle: string;
  tagline: string;
  taglinePoints: string[];
  logoUrl: string;
  faviconUrl?: string;
  bannerUrl: string;
  showTopBanner?: boolean;
  heroUrl: string;
  visitUsImageUrl: string;
  heroSlides?: HeroSlideItem[];
  colors: {
    primary: string;
    accent: string;
    bg: string;
  };
  phones: string[];
  address: string;
  mapsUrl: string;
  openHours?: string;
  instagram: string;
  termsTemplate: string;
  services: TenantServiceItem[];
  reviews: TenantReviewItem[];
  howItWorks?: HowItWorksStep[];
  createdAt: string;
}

export interface AppUser {
  uid: string;
  tenantId: string;
  role: UserRole;
  name: string;
  email: string;
  phone?: string;
  createdAt: string;
}

export interface FAQItem {
  question: string;
  answer: string;
}

export type CouponFaqItem = FAQItem;

export interface CouponSEO {
  title: string;
  description: string;
  ogImage: string;
}

export interface Coupon {
  id: string;
  tenantId: string;
  slug: string;
  title: string;
  titleTe?: string;
  badgeText?: string;
  heroImageUrl?: string;
  description: string;
  descriptionTe?: string;
  price: number;
  discountType: DiscountType;
  discountValue: number;
  validFrom: string;
  validTo: string;
  totalLimit: number;
  perCustomerLimit: number;
  color: string;
  icon: CouponIconName;
  termsList: string[];
  faq: FAQItem[];
  includedServices: string[];
  status: CouponStatus;
  views: number;
  seo: CouponSEO;
  createdAt: string;
}

export interface Pass {
  id: string;
  tenantId: string;
  couponId: string;
  couponTitle: string;
  couponSlug: string;
  tenantSlug: string;
  customerId: string;
  name: string;
  mobile: string;
  email: string;
  source: TrafficSource;
  mode: PassMode;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  amount: number;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  status: PassStatus;
  token: string;
  code: string;
  validFrom: string;
  validTo: string;
  createdAt: string;
}

export interface CustomerRecord {
  id: string;
  tenantId: string;
  name: string;
  mobile: string;
  email: string;
  firstSeen: string;
  passCount: number;
  visitCount: number;
  totalSpent: number;
  lastVisit: string;
}

export interface VisitRecord {
  id: string;
  tenantId: string;
  passId: string;
  passCode: string;
  couponId: string;
  couponTitle: string;
  customerId: string;
  customerName: string;
  customerMobile: string;
  service: string;
  visitNumber: number;
  loggedBy: string;
  loggedByName: string;
  createdAt: string;
}

export interface EventRecord {
  id: string;
  tenantId: string;
  couponId: string;
  type: 'view' | 'claim_start';
  source: string;
  sessionId: string;
  createdAt: string;
}

export interface MonthlyStats {
  id: string;
  tenantId: string;
  month: string; // YYYY-MM
  views: number;
  passes: number;
  revenue: number;
  onlinePasses: number;
  offlinePasses: number;
  visits: number;
  bySource: Record<string, number>;
  byService: Record<string, number>;
}

export function calculateFinalPrice(
  coupon: Pick<Coupon, 'price' | 'discountType' | 'discountValue'>
): number {
  if (coupon.discountType === 'percent' && coupon.discountValue > 0) {
    return Math.max(0, Math.round(coupon.price * (1 - coupon.discountValue / 100)));
  }
  if (coupon.discountType === 'flat' && coupon.discountValue > 0) {
    return Math.max(0, Math.round(coupon.price - coupon.discountValue));
  }
  return Math.round(coupon.price);
}

export function formatINR(amount: number): string {
  return '₹' + Math.round(amount).toLocaleString('en-IN');
}

export function formatDateIST(dateInput: string | number | Date): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });
}

export function formatDateTimeIST(dateInput: string | number | Date): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return String(dateInput);
  return d.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}
