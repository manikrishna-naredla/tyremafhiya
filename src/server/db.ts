import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import {
  Tenant,
  AppUser,
  Coupon,
  Pass,
  CustomerRecord,
  VisitRecord,
  EventRecord,
  MonthlyStats,
  calculateFinalPrice,
  TrafficSource,
  PaymentMethod,
} from '../types/models.js';

export interface StoredUser extends AppUser {
  passwordHash?: string;
  passwordSalt?: string;
}

export interface DatabaseSchema {
  tenants: Tenant[];
  users: StoredUser[];
  coupons: Coupon[];
  passes: Pass[];
  customers: CustomerRecord[];
  visits: VisitRecord[];
  events: EventRecord[];
  stats: MonthlyStats[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export const HD_IMAGES = {
  heroCar: '/extracted-assets/hero-car.jpg',
  wheelBalancing: '/extracted-assets/service-1-wheel-balancing.jpg',
  wheelAlignment: '/extracted-assets/service-2-wheel-alignment.jpg',
  nitrogenAir: '/extracted-assets/service-3-nitrogen-air.jpg',
  tyreChange: '/extracted-assets/service-4-tyre-change.jpg',
  storeDisplay: '/extracted-assets/tyres-visit-us.jpg',
  punctureSvg: '/extracted-assets/service-5-tyre-puncture.jpg',
  bannerOrig: '/extracted-assets/banner.jpg',
};

export function hashPassword(password: string, salt?: string): {hash: string; salt: string} {
  const usedSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64).toString('hex');
  return {hash: derived, salt: usedSalt};
}

export function verifyPasswordHash(password: string, hash: string, salt: string): boolean {
  const {hash: candidate} = hashPassword(password, salt);
  const a = Buffer.from(candidate, 'hex');
  const b = Buffer.from(hash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createInitialSeedDatabase(includeDemoData = false): DatabaseSchema {
  const nowIso = new Date().toISOString();
  const tenantId = 'tenant_tyre_mafia';

  const tenant: Tenant = {
    id: tenantId,
    slug: 'tyre-mafia-siddipet',
    brandName: 'Tyre Mafia Siddipet',
    subtitle: 'Manikanta Wheels · 3D Wheels, Alignment & Balancing',
    tagline: 'Unlimited times for one full year.',
    taglinePoints: ['Safe Drive', 'Better Performance', 'Longer Tyre Life'],
    logoUrl: '/icon.svg',
    faviconUrl: '/icon.svg',
    bannerUrl: HD_IMAGES.bannerOrig,
    showTopBanner: true,
    heroUrl: HD_IMAGES.heroCar,
    visitUsImageUrl: HD_IMAGES.storeDisplay,
    heroSlides: [
      {
        id: 'slide_1',
        badge: 'Valid for 1 Year · Unlimited Times (01 Feb 2027 to 01 Feb 2028)',
        title: 'New Year Special Offer — Only ₹999',
        subtitle:
          'Get 1 full year of unlimited Wheel Balancing, Wheel Alignment, Nitrogen Air, Tyre Change & Tyre Puncture service at Tyre Mafia Siddipet (Manikanta Wheels).',
        imageUrl: HD_IMAGES.heroCar,
        priceBadge: 'ONLY ₹999',
        priceSub: '1 YEAR · UNLIMITED',
        couponSlug: 'new-year-special-offer',
        active: true,
      },
      {
        id: 'slide_2',
        badge: 'Laser 3D Precision · Instant Computerized Report',
        title: '3D Wheel Alignment & Balancing Combo — ₹599',
        subtitle:
          'High-precision Hunter 3D laser alignment + computerized wheel balancing + complimentary Nitrogen Air top-up for smoother highway control and longer tyre life.',
        imageUrl: HD_IMAGES.wheelAlignment,
        priceBadge: 'COMBO ₹599',
        priceSub: 'SAVE ₹200 TODAY',
        couponSlug: 'alignment-balancing-combo',
        active: true,
      },
      {
        id: 'slide_3',
        badge: 'Complete SUV & Sedan Care · Siddipet Store',
        title: 'All 5 Tyre & Wheel Services Under One Roof',
        subtitle:
          'Equipped with automated pneumatic tyre changers, digital nitrogen inflators, and 3D laser alignment bays on Hyderabad Road, Siddipet.',
        imageUrl: HD_IMAGES.storeDisplay,
        priceBadge: '5 SERVICES',
        priceSub: 'UNLIMITED VISITS',
        couponSlug: 'new-year-special-offer',
        active: true,
      },
    ],
    colors: {
      primary: '#ffd60a',
      accent: '#e11d1d',
      bg: '#0a0a0a',
    },
    phones: ['7729026218', '8886452676'],
    address: 'Housing Board to Vishal Mart Route, Hyderabad Road, Siddipet - 502 103.',
    mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Tyre+Mafia+Siddipet',
    openHours: 'Open daily · 9:00 AM – 8:30 PM · Walk-ins welcome with your pass.',
    instagram: 'https://instagram.com/tyremafiasiddipet',
    termsTemplate:
      'Valid from 01/02/2027 to 01/02/2028\nUnlimited use of all listed services for one year\nShow your pass QR at the shop on every visit\nOne pass per customer and vehicle',
    services: [
      {
        id: 'srv_1',
        name: 'Wheel Balancing',
        nameTe: 'వీల్ బ్యాలెన్సింగ్',
        imageUrl: HD_IMAGES.wheelBalancing,
        description: 'Computerized precision balancing to eliminate vibration at highway speeds.',
        descriptionTe: 'అపరిమితం · 1 సంవత్సరం',
        iconType: 'balancing',
      },
      {
        id: 'srv_2',
        name: 'Wheel Alignment',
        nameTe: 'వీల్ అలైన్‌మెంట్',
        imageUrl: HD_IMAGES.wheelAlignment,
        description: '3D laser alignment for straight steering and even tread wear.',
        descriptionTe: 'అపరిమితం · 1 సంవత్సరం',
        iconType: 'alignment',
      },
      {
        id: 'srv_3',
        name: 'Nitrogen Air',
        nameTe: 'నైట్రోజన్ ఎయిర్',
        imageUrl: HD_IMAGES.nitrogenAir,
        description: 'Cooler running tyres, stable pressure & improved fuel mileage.',
        descriptionTe: 'అపరిమితం · 1 సంవత్సరం',
        iconType: 'nitrogen',
      },
      {
        id: 'srv_4',
        name: 'Tyre Change',
        nameTe: 'టైర్ మార్పు',
        imageUrl: HD_IMAGES.tyreChange,
        description: 'Scratch-free automated tyre mounting, rotation & stepney swap.',
        descriptionTe: 'అపరిమితం · 1 సంవత్సరం',
        iconType: 'tyre-change',
      },
      {
        id: 'srv_5',
        name: 'Tyre Puncture',
        nameTe: 'టైర్ పంక్చర్',
        imageUrl: HD_IMAGES.punctureSvg,
        description: 'Fast, reliable tubeless puncture repair whenever you need it.',
        descriptionTe: 'అపరిమితం · 1 సంవత్సరం',
        iconType: 'puncture',
      },
    ],
    reviews: [
      {
        id: 'rev_1',
        name: 'Ramesh K.',
        role: 'Hyundai Creta Owner · Siddipet',
        text: 'Best value in Siddipet. Single alignment + balancing elsewhere costs ₹700, here ₹999 covers the whole year unlimited times!',
        textTe:
          'సిద్దిపేటలో అత్యుత్తమ ఆఫర్. బయట ఒక్కసారి అలైన్‌మెంట్ కు ₹700 అవుతుంది, ఇక్కడ ₹999 తో ఏడాది పొడవునా అపరిమితంగా సేవలు పొందవచ్చు!',
        avatarColor: '#e11d1d',
        rating: 5,
      },
      {
        id: 'rev_2',
        name: 'Srinivas G.',
        role: 'Maruti Swift Owner · Hyderabad Road',
        text: 'Super fast nitrogen check and puncture service on Hyderabad Road. Staff at Manikanta Wheels are polite and professional.',
        textTe:
          'నైట్రోజన్ ఎయిర్ మరియు పంక్చర్ సర్వీస్ చాలా వేగంగా చేశారు. మణికంఠ వీల్స్ సిబ్బంది చాలా మర్యాదగా మరియు ప్రొఫెషనల్‌గా ఉంటారు.',
        avatarColor: '#f08c00',
        rating: 5,
      },
      {
        id: 'rev_3',
        name: 'Naveen R.',
        role: 'Maruti Ertiga Owner · Siddipet',
        text: 'Got the ₹999 pass for my Ertiga. Already visited 4 times in 5 months — saved over ₹2,000 easily.',
        textTe:
          'నా ఎర్టిగా కారు కోసం ₹999 పాస్ తీసుకున్నాను. 5 నెలల్లో ఇప్పటికే 4 సార్లు విజిట్ చేశాను — ₹2,000 పైగా ఆదా అయింది.',
        avatarColor: '#1971c2',
        rating: 5,
      },
    ],
    howItWorks: [
      {
        id: 'step_1',
        title: 'Fill the form & get your pass',
        body: 'Enter your name and mobile number. Choose online payment or pay when you visit our shop.',
      },
      {
        id: 'step_2',
        title: 'Show your voucher code at the store',
        body: 'Get an instant digital voucher with a unique code. Just show it on your phone at Manikanta Wheels.',
      },
      {
        id: 'step_3',
        title: 'Enjoy unlimited services for 1 full year',
        body: 'Come in anytime between 01 Feb 2027 and 01 Feb 2028 for any of the 5 services — as many times as you need.',
      },
    ],
    createdAt: nowIso,
  };

  const coupon1: Coupon = {
    id: 'c1',
    tenantId,
    slug: 'new-year-special-offer',
    title: 'New Year Special Offer',
    titleTe: 'న్యూ ఇయర్ స్పెషల్ ఆఫర్',
    badgeText: 'Valid for 1 Year · Unlimited Times (01 Feb 2027 to 01 Feb 2028)',
    heroImageUrl: HD_IMAGES.heroCar,
    description:
      'Wheel balancing, wheel alignment, nitrogen air, tyre change and tyre puncture. Unlimited times for one full year.',
    descriptionTe:
      'వీల్ బ్యాలెన్సింగ్, వీల్ అలైన్‌మెంట్, నైట్రోజన్ ఎయిర్, టైర్ మార్పు మరియు టైర్ పంక్చర్. ఒక పూర్తి సంవత్సరం పాటు అపరిమిత సార్లు.',
    price: 999,
    discountType: 'none',
    discountValue: 0,
    validFrom: '2027-02-01',
    validTo: '2028-02-01',
    totalLimit: 500,
    perCustomerLimit: 1,
    color: '#ffd60a',
    icon: 'wheel',
    termsList: [
      'Valid from 01/02/2027 to 01/02/2028',
      'Unlimited use of all listed services for one year',
      'Show your pass QR at the shop on every visit',
      'One pass per customer and vehicle',
    ],
    faq: [
      {
        question: 'What is included in the ₹999 pass?',
        answer:
          'Unlimited Wheel Balancing, Wheel Alignment, Nitrogen Air refills, Tyre Change labour, and Tyre Puncture repairs for 1 registered vehicle for 1 year.',
      },
      {
        question: 'Can I use the pass for multiple vehicles?',
        answer:
          'Each pass is valid for one vehicle (registered at your first visit). You can buy additional passes for other vehicles.',
      },
      {
        question: 'Do I have to pay online now?',
        answer:
          'No. You can pay ₹999 online to activate instantly, or reserve your pass now and pay at our Siddipet shop on your first visit.',
      },
    ],
    includedServices: [
      'Wheel Balancing',
      'Wheel Alignment',
      'Nitrogen Air',
      'Tyre Change',
      'Tyre Puncture',
    ],
    status: 'active',
    views: 0,
    seo: {
      title: 'Tyre Mafia Siddipet – New Year Special Offer (₹999 / 1 Year Pass)',
      description:
        'Wheel balancing, wheel alignment, nitrogen air, tyre change and tyre puncture. Unlimited times for one full year at ₹999.',
      ogImage: HD_IMAGES.heroCar,
    },
    createdAt: nowIso,
  };

  const coupon2: Coupon = {
    id: 'c2',
    tenantId,
    slug: 'alignment-balancing-combo',
    title: '3D Alignment + Balancing Combo',
    titleTe: '3D అలైన్‌మెంట్ + బ్యాలెన్సింగ్ కాంబో',
    badgeText: 'Special Combo Offer · Save ₹200 Today',
    heroImageUrl: HD_IMAGES.wheelAlignment,
    description:
      'Computerized 3D Wheel Alignment, Laser Wheel Balancing, and complimentary Nitrogen Air top-up for all 4 wheels.',
    descriptionTe:
      'కంప్యూటరైజ్డ్ 3D వీల్ అలైన్‌మెంట్, వీల్ బ్యాలెన్సింగ్ మరియు ఉచిత నైట్రోజన్ ఎయిర్ టాప్-అప్.',
    price: 799,
    discountType: 'flat',
    discountValue: 200,
    validFrom: '2026-01-01',
    validTo: '2028-02-01',
    totalLimit: 300,
    perCustomerLimit: 2,
    color: '#e11d1d',
    icon: 'car',
    termsList: [
      'Valid for one four-wheeler vehicle',
      'Includes 3D Alignment, 4-Wheel Balancing & Nitrogen refill',
      'Show your digital QR pass at Tyre Mafia Siddipet counter',
    ],
    faq: [
      {
        question: 'What is the final price after discount?',
        answer: 'You pay only ₹599 (₹200 flat off the regular ₹799 combo rate).',
      },
    ],
    includedServices: ['Wheel Balancing', 'Wheel Alignment', 'Nitrogen Air'],
    status: 'active',
    views: 0,
    seo: {
      title: 'Tyre Mafia Siddipet – 3D Alignment + Balancing Combo (₹599)',
      description:
        '3D Wheel Alignment and Wheel Balancing combo with Nitrogen Air at Tyre Mafia Siddipet.',
      ogImage: HD_IMAGES.wheelAlignment,
    },
    createdAt: nowIso,
  };

  const ownerUser: StoredUser = {
    uid: 'usr_owner_1',
    tenantId,
    role: 'owner',
    name: 'Manikanta Wheels Owner',
    email: 'owner@tyremafia.in',
    phone: '7729026218',
    createdAt: nowIso,
  };

  const db: DatabaseSchema = {
    tenants: [tenant],
    users: [ownerUser],
    coupons: [coupon1, coupon2],
    passes: [],
    customers: [],
    visits: [],
    events: [],
    stats: [],
  };

  if (includeDemoData) {
    populateDemoData(db, tenantId);
  } else {
    recomputeTenantDerivedData(db, tenantId);
  }

  return db;
}

/**
 * Ensures original extracted-assets images are restored on the public website
 * while keeping all Admin CMS fields intact.
 */
function upgradeExistingDbToHdAssets(db: DatabaseSchema): boolean {
  let changed = false;

  const restoreMap: Record<string, string> = {
    '/src/assets/images/hd_hero_sports_car_1796478572353.jpg': '/extracted-assets/hero-car.jpg',
    '/src/assets/images/hd_store_tyre_display_1796478580431.jpg': '/extracted-assets/tyres-visit-us.jpg',
    '/src/assets/images/hd_service_wheel_balancing_1796478573089.jpg':
      '/extracted-assets/service-1-wheel-balancing.jpg',
    '/src/assets/images/hd_service_wheel_alignment_1796478574525.jpg':
      '/extracted-assets/service-2-wheel-alignment.jpg',
    '/src/assets/images/hd_service_nitrogen_air_1796478576157.jpg':
      '/extracted-assets/service-3-nitrogen-air.jpg',
    '/src/assets/images/hd_service_tyre_change_1796478575567.jpg':
      '/extracted-assets/service-4-tyre-change.jpg',
    '/extracted-assets/hd-puncture.svg': '/extracted-assets/service-5-tyre-puncture.jpg',
  };

  for (const t of db.tenants) {
    if (t.slug === 'tyre-mafia-siddipet') {
      if (restoreMap[t.heroUrl]) {
        t.heroUrl = restoreMap[t.heroUrl];
        changed = true;
      }
      if (restoreMap[t.visitUsImageUrl]) {
        t.visitUsImageUrl = restoreMap[t.visitUsImageUrl];
        changed = true;
      }
      for (const s of t.services) {
        if (restoreMap[s.imageUrl]) {
          s.imageUrl = restoreMap[s.imageUrl];
          changed = true;
        }
      }
    }
  }

  return changed;
}

export function populateDemoData(db: DatabaseSchema, tenantId: string): void {
  const tenant = db.tenants.find((t) => t.id === tenantId);
  const coupon1 = db.coupons.find((c) => c.tenantId === tenantId);
  if (!tenant || !coupon1) return;

  let coupon2 = db.coupons.find((c) => c.id === 'c2' && c.tenantId === tenantId);
  if (!coupon2) {
    const seed = createInitialSeedDatabase(false);
    coupon2 = seed.coupons[1];
    if (coupon2) db.coupons.push(coupon2);
  }

  let sd = 7;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const firstNames = [
    'Ravi',
    'Anil',
    'Sneha',
    'Lakshmi',
    'Kiran',
    'Suresh',
    'Divya',
    'Mahesh',
    'Priya',
    'Ramesh',
    'Anitha',
    'Srinivas',
    'Pooja',
    'Venkat',
    'Swathi',
    'Naveen',
    'Harish',
    'Madhavi',
    'Sai',
    'Bhavani',
  ];
  const lastNames = ['Reddy', 'Rao', 'Goud', 'Naidu', 'Varma'];
  const demoCustomers = Array.from({length: 35}, (_, i) => ({
    name: `${firstNames[i % 20]} ${lastNames[i % 5]}`,
    mobile: '9' + String(Math.floor(1e8 + rnd() * 9e8)).padStart(9, '0').slice(0, 9),
    email: `${firstNames[i % 20].toLowerCase()}${i + 1}@example.com`,
  }));

  const sources: TrafficSource[] = ['instagram', 'whatsapp', 'facebook', 'qr'];
  const onlinePays: PaymentMethod[] = ['UPI', 'Card', 'Net Banking'];
  const servicesList = tenant.services.map((s) => s.name);

  db.passes = db.passes.filter((p) => p.tenantId !== tenantId);
  db.visits = db.visits.filter((v) => v.tenantId !== tenantId);
  db.events = db.events.filter((e) => e.tenantId !== tenantId);

  const nowMs = Date.now();
  const dayMs = 86400000;

  for (let i = 0; i < 65; i++) {
    const c = rnd() < 0.72 || !coupon2 ? coupon1 : coupon2;
    const cust = demoCustomers[Math.floor(rnd() * rnd() * demoCustomers.length)];
    const isOffline = rnd() < 0.28;
    const src: TrafficSource = isOffline
      ? 'walk-in'
      : sources[Math.floor(rnd() * sources.length)];
    const pay: PaymentMethod = isOffline
      ? 'Cash'
      : onlinePays[Math.floor(rnd() * onlinePays.length)];
    const createdMs = nowMs - Math.floor(rnd() * 330 * dayMs);
    const createdIso = new Date(createdMs).toISOString();
    const passId = `B${1000 + i}`;
    const code = `TM-${Math.floor(100000 + rnd() * 900000)
      .toString(36)
      .toUpperCase()
      .slice(0, 6)}`;
    const token = crypto.randomBytes(12).toString('hex');

    const pass: Pass = {
      id: passId,
      tenantId,
      couponId: c.id,
      couponTitle: c.title,
      couponSlug: c.slug,
      tenantSlug: tenant.slug,
      customerId: `${tenantId}_${cust.mobile}`,
      name: cust.name,
      mobile: cust.mobile,
      email: cust.email,
      source: src,
      mode: isOffline ? 'offline' : 'online',
      paymentMethod: pay,
      paymentStatus: 'paid',
      amount: calculateFinalPrice(c),
      status: 'active',
      token,
      code,
      validFrom: c.validFrom,
      validTo: c.validTo,
      createdAt: createdIso,
    };
    db.passes.push(pass);

    const viewCount = 4 + Math.floor(rnd() * 4);
    for (let v = 0; v < viewCount; v++) {
      db.events.push({
        id: `evt_${i}_${v}`,
        tenantId,
        couponId: c.id,
        type: 'view',
        source: isOffline ? 'qr' : src,
        sessionId: `sess_${i}_${v}`,
        createdAt: createdIso,
      });
    }

    const numVisits = rnd() < 0.45 ? 2 + Math.floor(rnd() * 2) : 1;
    for (let vIdx = 0; vIdx < numVisits; vIdx++) {
      const visitMs = Math.min(
        nowMs,
        createdMs + vIdx * 12 * dayMs + Math.floor(rnd() * 5 * dayMs)
      );
      db.visits.push({
        id: `V${2000 + db.visits.length}`,
        tenantId,
        passId: pass.id,
        passCode: pass.code,
        couponId: c.id,
        couponTitle: c.title,
        customerId: pass.customerId,
        customerName: pass.name,
        customerMobile: pass.mobile,
        service: servicesList[(i + vIdx) % servicesList.length],
        visitNumber: vIdx + 1,
        loggedBy: 'usr_owner_1',
        loggedByName: 'Manikanta Wheels Owner',
        createdAt: new Date(visitMs).toISOString(),
      });
    }
  }

  db.passes.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  db.visits.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  recomputeTenantDerivedData(db, tenantId);
}

export function recomputeTenantDerivedData(db: DatabaseSchema, tenantId: string): void {
  const tenantPasses = db.passes.filter(
    (p) => p.tenantId === tenantId && p.status !== 'cancelled'
  );
  const tenantVisits = db.visits.filter((v) => v.tenantId === tenantId);
  const tenantEvents = db.events.filter((e) => e.tenantId === tenantId && e.type === 'view');

  for (const coupon of db.coupons.filter((c) => c.tenantId === tenantId)) {
    coupon.views = tenantEvents.filter((e) => e.couponId === coupon.id).length;
  }

  const customerMap = new Map<string, CustomerRecord>();

  for (const p of tenantPasses) {
    const cid = `${tenantId}_${p.mobile}`;
    const existing = customerMap.get(cid);
    const paidAmount = p.paymentStatus === 'paid' ? p.amount : 0;
    if (!existing) {
      customerMap.set(cid, {
        id: cid,
        tenantId,
        name: p.name,
        mobile: p.mobile,
        email: p.email,
        firstSeen: p.createdAt,
        passCount: 1,
        visitCount: 0,
        totalSpent: paidAmount,
        lastVisit: p.createdAt,
      });
    } else {
      existing.passCount += 1;
      existing.totalSpent += paidAmount;
      if (new Date(p.createdAt).getTime() < new Date(existing.firstSeen).getTime()) {
        existing.firstSeen = p.createdAt;
      }
      if (new Date(p.createdAt).getTime() > new Date(existing.lastVisit).getTime()) {
        existing.lastVisit = p.createdAt;
        existing.name = p.name;
        if (p.email && p.email !== '-') existing.email = p.email;
      }
    }
  }

  for (const v of tenantVisits) {
    const cid = `${tenantId}_${v.customerMobile}`;
    const existing = customerMap.get(cid);
    if (existing) {
      existing.visitCount += 1;
      if (new Date(v.createdAt).getTime() > new Date(existing.lastVisit).getTime()) {
        existing.lastVisit = v.createdAt;
      }
    } else {
      customerMap.set(cid, {
        id: cid,
        tenantId,
        name: v.customerName,
        mobile: v.customerMobile,
        email: '-',
        firstSeen: v.createdAt,
        passCount: 0,
        visitCount: 1,
        totalSpent: 0,
        lastVisit: v.createdAt,
      });
    }
  }

  db.customers = [
    ...db.customers.filter((c) => c.tenantId !== tenantId),
    ...Array.from(customerMap.values()).sort(
      (a, b) => b.visitCount - a.visitCount || b.totalSpent - a.totalSpent
    ),
  ];

  const statsMap = new Map<string, MonthlyStats>();
  const getMonthKey = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '2026-12';
    const year = d.getUTCFullYear();
    const month = String(d.getUTCMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  };

  const ensureStat = (month: string): MonthlyStats => {
    const id = `${tenantId}_${month}`;
    let st = statsMap.get(id);
    if (!st) {
      st = {
        id,
        tenantId,
        month,
        views: 0,
        passes: 0,
        revenue: 0,
        onlinePasses: 0,
        offlinePasses: 0,
        visits: 0,
        bySource: {},
        byService: {},
      };
      statsMap.set(id, st);
    }
    return st;
  };

  for (const e of tenantEvents) {
    const st = ensureStat(getMonthKey(e.createdAt));
    st.views += 1;
  }

  for (const p of tenantPasses) {
    const st = ensureStat(getMonthKey(p.createdAt));
    st.passes += 1;
    if (p.paymentStatus === 'paid') {
      st.revenue += p.amount;
    }
    if (p.mode === 'online') {
      st.onlinePasses += 1;
    } else {
      st.offlinePasses += 1;
    }
    st.bySource[p.source] = (st.bySource[p.source] || 0) + 1;
  }

  for (const v of tenantVisits) {
    const st = ensureStat(getMonthKey(v.createdAt));
    st.visits += 1;
    st.byService[v.service] = (st.byService[v.service] || 0) + 1;
  }

  db.stats = [
    ...db.stats.filter((s) => s.tenantId !== tenantId),
    ...Array.from(statsMap.values()).sort((a, b) => a.month.localeCompare(b.month)),
  ];
}

let cachedDb: DatabaseSchema | null = null;
let txQueue: Promise<unknown> = Promise.resolve();

export function loadDb(): DatabaseSchema {
  if (cachedDb) return cachedDb;
  fs.mkdirSync(DATA_DIR, {recursive: true});
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      cachedDb = JSON.parse(raw) as DatabaseSchema;
      if (upgradeExistingDbToHdAssets(cachedDb)) {
        saveDb(cachedDb);
      }
      return cachedDb;
    } catch {
      // Fallback to fresh seed if corrupted
    }
  }
  cachedDb = createInitialSeedDatabase(false);
  saveDb(cachedDb);
  return cachedDb;
}

export function saveDb(db: DatabaseSchema): void {
  fs.mkdirSync(DATA_DIR, {recursive: true});
  cachedDb = db;
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

export async function runTransaction<T>(fn: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
  const next = txQueue.then(async () => {
    const db = loadDb();
    const result = await fn(db);
    saveDb(db);
    return result;
  });
  txQueue = next.catch(() => {});
  return next;
}
