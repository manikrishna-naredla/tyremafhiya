import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { z } from 'zod';
import {
  loadDb,
  runTransaction,
  hashPassword,
  verifyPasswordHash,
  recomputeTenantDerivedData,
  populateDemoData,
  createInitialSeedDatabase,
  saveDb,
  StoredUser,
} from './src/server/db.js';
import {
  calculateFinalPrice,
  Coupon,
  Pass,
  TrafficSource,
  PaymentMethod,
  CouponIconName,
} from './src/types/models.js';
import { notifyPassConfirmation } from './src/server/notify.js';

dotenv.config();

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface TokenPayload {
  uid: string;
  tenantId: string;
  role: 'owner' | 'staff';
  email: string;
  name: string;
  exp: number;
}

function signToken(payload: Omit<TokenPayload, 'exp'>): string {
  const full: TokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const data = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as TokenPayload;
    if (Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Simple in-memory rate limiter for public mutation routes
const rateLimitBucket = new Map<string, { count: number; resetAt: number }>();
function rateLimiter(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'local'}:${req.path}`;
    const now = Date.now();
    const entry = rateLimitBucket.get(key);
    if (!entry || now > entry.resetAt) {
      rateLimitBucket.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    entry.count += 1;
    return next();
  };
}

// In-memory OTP store for optional phone OTP login
const otpStore = new Map<string, { otp: string; expiresAt: number }>();

interface AuthedRequest extends Request {
  user?: TokenPayload;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const token = authHeader.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
  req.user = payload;
  return next();
}

function requireOwner(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user || req.user.role !== 'owner') {
    return res.status(403).json({ error: 'Owner permissions required for this action' });
  }
  return next();
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'offer';
}

function escapeHtml(str: string): string {
  return String(str).replace(/[&<>"']/g, (c) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[c] || c;
  });
}

// Scheduled pass expiration helper
function expireOutdatedPasses(): number {
  const db = loadDb();
  const todayStr = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }); // YYYY-MM-DD
  let expiredCount = 0;
  for (const pass of db.passes) {
    if ((pass.status === 'active' || pass.status === 'pending') && pass.validTo < todayStr) {
      pass.status = 'expired';
      expiredCount += 1;
    }
  }
  for (const coupon of db.coupons) {
    if (coupon.status === 'active' && coupon.validTo < todayStr) {
      coupon.status = 'expired';
    }
  }
  if (expiredCount > 0) {
    saveDb(db);
  }
  return expiredCount;
}

// Validation Schemas (Zod)
const claimPassSchema = z.object({
  tenantSlug: z.string().min(1).max(100),
  couponSlug: z.string().min(1).max(100),
  name: z.string().trim().min(2, 'Please enter your name').max(100),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
  email: z.string().trim().email('Enter a valid email').max(150),
  paymentMethod: z.enum(['UPI', 'Card', 'Net Banking', 'Pay at store']),
  source: z.enum(['instagram', 'whatsapp', 'facebook', 'qr', 'direct', 'walk-in']).optional().default('direct'),
});

const couponInputSchema = z.object({
  title: z.string().trim().min(2, 'Offer title is required').max(120),
  titleTe: z.string().trim().max(160).optional().default(''),
  description: z.string().trim().max(600).optional().default(''),
  descriptionTe: z.string().trim().max(800).optional().default(''),
  badgeText: z.string().trim().max(80).optional().default(''),
  heroImageUrl: z.string().trim().max(3000000).optional().default(''),
  price: z.number().min(1, 'Price must be at least ₹1').max(1000000),
  discountType: z.enum(['none', 'percent', 'flat']),
  discountValue: z.number().min(0).max(1000000),
  validFrom: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  validTo: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  totalLimit: z.number().int().min(1).max(100000),
  perCustomerLimit: z.number().int().min(1).max(100),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional().default('#ffd60a'),
  icon: z.enum(['wheel', 'car', 'drop', 'sparkle', 'shield', 'wrench', 'tag']).optional().default('wheel'),
  termsList: z.array(z.string().trim().min(1)).optional().default([]),
  faq: z
    .array(
      z.object({
        question: z.string().trim().min(1),
        answer: z.string().trim().min(1),
      })
    )
    .optional()
    .default([]),
  includedServices: z.array(z.string().trim().min(1)).optional().default([]),
  status: z.enum(['draft', 'active', 'paused', 'expired']).optional().default('active'),
  addToHeroSlider: z.boolean().optional().default(true),
  seo: z
    .object({
      title: z.string().trim().max(150).optional().default(''),
      description: z.string().trim().max(300).optional().default(''),
      ogImage: z.string().trim().max(3000000).optional().default(''),
    })
    .optional(),
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Ensure DB is initialized and outdated passes are expired on startup
  loadDb();
  expireOutdatedPasses();

  // ============================================================================
  // SEO: robots.txt & sitemap.xml
  // ============================================================================
  app.get('/robots.txt', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /o/',
        'Disallow: /admin/',
        'Disallow: /pass/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const db = loadDb();
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const urls: string[] = [];

    for (const coupon of db.coupons.filter((c) => c.status === 'active')) {
      const tenant = db.tenants.find((t) => t.id === coupon.tenantId);
      if (!tenant) continue;
      urls.push(
        `  <url>\n    <loc>${escapeHtml(`${baseUrl}/o/${tenant.slug}/${coupon.slug}`)}</loc>\n    <lastmod>${new Date(coupon.createdAt).toISOString().split('T')[0]}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.9</priority>\n  </url>`
      );
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // ============================================================================
  // AUTHENTICATION ROUTES (/api/auth/*)
  // ============================================================================
  app.get('/api/auth/status', (_req, res) => {
    const db = loadDb();
    const envPassSet = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
    const hasClaimedOwner = db.users.some((u) => Boolean(u.passwordHash && u.passwordSalt));
    res.json({
      setupRequired: !envPassSet && !hasClaimedOwner,
      hasDemoData: db.passes.length > 0,
      tenants: db.tenants.map((t) => ({ id: t.id, slug: t.slug, brandName: t.brandName, subtitle: t.subtitle })),
      defaultOwnerEmail: db.users[0]?.email || 'owner@tyremafia.in',
    });
  });

  app.post('/api/auth/setup', rateLimiter(10, 60000), async (req, res) => {
    const schema = z.object({
      email: z.string().trim().email(),
      password: z.string().min(6, 'Password must be at least 6 characters').max(128),
      name: z.string().trim().min(2).max(100).optional(),
      phone: z.string().trim().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid input' });
    }

    try {
      const result = await runTransaction((db) => {
        const envPassSet = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim().length > 0);
        const hasClaimedOwner = db.users.some((u) => Boolean(u.passwordHash && u.passwordSalt));
        if (envPassSet || hasClaimedOwner) {
          throw new Error('Admin account has already been claimed. Please sign in.');
        }

        const { hash, salt } = hashPassword(parsed.data.password);
        let owner = db.users.find((u) => u.role === 'owner');
        if (!owner) {
          owner = {
            uid: 'usr_owner_1',
            tenantId: db.tenants[0].id,
            role: 'owner',
            name: parsed.data.name || 'Manikanta Wheels Owner',
            email: parsed.data.email.toLowerCase(),
            phone: parsed.data.phone || '7729026218',
            createdAt: new Date().toISOString(),
          };
          db.users.push(owner);
        } else {
          owner.email = parsed.data.email.toLowerCase();
          if (parsed.data.name) owner.name = parsed.data.name;
          if (parsed.data.phone) owner.phone = parsed.data.phone;
        }
        owner.passwordHash = hash;
        owner.passwordSalt = salt;

        const token = signToken({
          uid: owner.uid,
          tenantId: owner.tenantId,
          role: owner.role,
          email: owner.email,
          name: owner.name,
        });

        const tenant = db.tenants.find((t) => t.id === owner!.tenantId) || db.tenants[0];

        return {
          token,
          user: {
            uid: owner.uid,
            tenantId: owner.tenantId,
            role: owner.role,
            name: owner.name,
            email: owner.email,
            phone: owner.phone,
          },
          tenant,
          allTenants: db.tenants.map((t) => ({ id: t.id, slug: t.slug, brandName: t.brandName, subtitle: t.subtitle })),
        };
      });

      return res.json(result);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Setup failed' });
    }
  });

  app.post('/api/auth/login', rateLimiter(15, 60000), (req, res) => {
    const schema = z.object({
      email: z.string().trim().email(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please enter a valid email and password' });
    }

    const db = loadDb();
    const emailLower = parsed.data.email.toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === emailLower) || db.users[0];
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    let authenticated = false;

    if (envPassword) {
      const a = Buffer.from(parsed.data.password);
      const b = Buffer.from(envPassword);
      if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
        authenticated = true;
      }
    }

    if (!authenticated && user.passwordHash && user.passwordSalt) {
      authenticated = verifyPasswordHash(parsed.data.password, user.passwordHash, user.passwordSalt);
    }

    if (!authenticated) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = signToken({
      uid: user.uid,
      tenantId: user.tenantId,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    const tenant = db.tenants.find((t) => t.id === user.tenantId) || db.tenants[0];

    return res.json({
      token,
      user: {
        uid: user.uid,
        tenantId: user.tenantId,
        role: user.role,
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
      tenant,
      allTenants: db.tenants.map((t) => ({ id: t.id, slug: t.slug, brandName: t.brandName, subtitle: t.subtitle })),
    });
  });

  app.post('/api/auth/request-otp', rateLimiter(10, 60000), (req, res) => {
    const schema = z.object({
      phone: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter a valid 10-digit mobile number' });
    }
    const db = loadDb();
    const user = db.users.find((u) => u.phone === parsed.data.phone);
    if (!user) {
      return res.status(404).json({ error: 'No owner or staff account found with this mobile number' });
    }
    const otp = String(crypto.randomInt(100000, 999999));
    otpStore.set(parsed.data.phone, { otp, expiresAt: Date.now() + 5 * 60 * 1000 });
    return res.json({
      sent: true,
      devOtpPreview: otp,
      message: 'OTP generated (shown below for preview testing)',
    });
  });

  app.post('/api/auth/verify-otp', rateLimiter(10, 60000), (req, res) => {
    const schema = z.object({
      phone: z.string().trim().regex(/^[6-9]\d{9}$/),
      otp: z.string().trim().length(6),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid mobile number or 6-digit OTP' });
    }
    const record = otpStore.get(parsed.data.phone);
    if (!record || Date.now() > record.expiresAt || record.otp !== parsed.data.otp) {
      return res.status(401).json({ error: 'Invalid or expired OTP' });
    }
    otpStore.delete(parsed.data.phone);
    const db = loadDb();
    const user = db.users.find((u) => u.phone === parsed.data.phone);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    const token = signToken({
      uid: user.uid,
      tenantId: user.tenantId,
      role: user.role,
      email: user.email,
      name: user.name,
    });
    const tenant = db.tenants.find((t) => t.id === user.tenantId) || db.tenants[0];
    return res.json({
      token,
      user: {
        uid: user.uid,
        tenantId: user.tenantId,
        role: user.role,
        name: user.name,
        email: user.email,
        phone: user.phone,
      },
      tenant,
      allTenants: db.tenants.map((t) => ({ id: t.id, slug: t.slug, brandName: t.brandName, subtitle: t.subtitle })),
    });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const user = db.users.find((u) => u.uid === req.user!.uid);
    const tenant = db.tenants.find((t) => t.id === req.user!.tenantId) || db.tenants[0];
    return res.json({
      user: user
        ? {
            uid: user.uid,
            tenantId: user.tenantId,
            role: user.role,
            name: user.name,
            email: user.email,
            phone: user.phone,
          }
        : req.user,
      tenant,
      allTenants: db.tenants.map((t) => ({ id: t.id, slug: t.slug, brandName: t.brandName, subtitle: t.subtitle })),
    });
  });

  app.post('/api/auth/switch-tenant', requireAuth, (req: AuthedRequest, res) => {
    const { tenantId } = req.body as { tenantId?: string };
    const db = loadDb();
    const tenant = db.tenants.find((t) => t.id === tenantId);
    if (!tenant) {
      return res.status(404).json({ error: 'Tenant not found' });
    }
    const token = signToken({
      uid: req.user!.uid,
      tenantId: tenant.id,
      role: req.user!.role,
      email: req.user!.email,
      name: req.user!.name,
    });
    return res.json({
      token,
      tenant,
      allTenants: db.tenants.map((t) => ({ id: t.id, slug: t.slug, brandName: t.brandName, subtitle: t.subtitle })),
    });
  });

  // ============================================================================
  // PUBLIC OFFER, CLAIM, RAZORPAY & VOUCHER ROUTES (/api/public/*)
  // ============================================================================
  app.get('/api/public/default-offer', (_req, res) => {
    const db = loadDb();
    const tenant = db.tenants[0];
    const coupon = db.coupons.find((c) => c.tenantId === tenant?.id && c.status === 'active') || db.coupons[0];
    if (!tenant || !coupon) {
      return res.status(404).json({ error: 'No active offer found' });
    }
    return res.json({
      tenantSlug: tenant.slug,
      couponSlug: coupon.slug,
    });
  });

  app.get('/api/public/offer/:tenantSlug/:couponSlug', (req, res) => {
    const db = loadDb();
    const { tenantSlug, couponSlug } = req.params;
    const tenant = db.tenants.find((t) => t.slug === tenantSlug || t.id === tenantSlug);
    if (!tenant) {
      return res.status(404).json({ error: 'Business not found' });
    }
    const activeCoupons = db.coupons.filter((c) => c.tenantId === tenant.id && c.status === 'active');
    const coupon =
      activeCoupons.find((c) => c.slug === couponSlug || c.id === couponSlug) ||
      db.coupons.find((c) => c.tenantId === tenant.id && (c.slug === couponSlug || c.id === couponSlug));
    if (!coupon || coupon.status !== 'active') {
      return res.status(404).json({ error: 'Offer not found or no longer active' });
    }

    const enrichCoupon = (c: Coupon) => {
      const cPasses = db.passes.filter(
        (p) => p.tenantId === tenant.id && p.couponId === c.id && p.status !== 'cancelled' && p.paymentStatus !== 'failed'
      );
      return {
        ...c,
        soldCount: cPasses.length,
        passesLeft: Math.max(0, c.totalLimit - cPasses.length),
        finalPrice: calculateFinalPrice(c),
      };
    };

    const enrichedActive = enrichCoupon(coupon);
    const allCoupons = activeCoupons.map(enrichCoupon);

    return res.json({
      tenant,
      coupon,
      soldCount: enrichedActive.soldCount,
      passesLeft: enrichedActive.passesLeft,
      finalPrice: enrichedActive.finalPrice,
      allCoupons,
    });
  });

  app.post('/api/public/events', rateLimiter(60, 60000), async (req, res) => {
    const schema = z.object({
      tenantId: z.string().min(1),
      couponId: z.string().min(1),
      type: z.enum(['view', 'claim_start']),
      source: z.string().max(40).optional().default('direct'),
      sessionId: z.string().min(4).max(100),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid event payload' });
    }

    const result = await runTransaction((db) => {
      const { tenantId, couponId, type, source, sessionId } = parsed.data;
      if (type === 'view') {
        const alreadyViewed = db.events.some(
          (e) => e.tenantId === tenantId && e.couponId === couponId && e.type === 'view' && e.sessionId === sessionId
        );
        if (alreadyViewed) {
          return { recorded: false, deduped: true };
        }
      }
      db.events.push({
        id: `evt_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
        tenantId,
        couponId,
        type,
        source,
        sessionId,
        createdAt: new Date().toISOString(),
      });
      recomputeTenantDerivedData(db, tenantId);
      return { recorded: true, deduped: false };
    });

    return res.json(result);
  });

  // Cloud Function equivalent: claimPass + createRazorpayOrder (in a transaction)
  app.post('/api/public/claim-pass', rateLimiter(20, 60000), async (req, res) => {
    const parsed = claimPassSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid form details' });
    }

    const { tenantSlug, couponSlug, name, mobile, email, paymentMethod, source } = parsed.data;

    try {
      const txResult = await runTransaction(async (db) => {
        const tenant = db.tenants.find((t) => t.slug === tenantSlug || t.id === tenantSlug);
        if (!tenant) throw new Error('Business not found');

        const coupon = db.coupons.find(
          (c) => c.tenantId === tenant.id && (c.slug === couponSlug || c.id === couponSlug)
        );
        if (!coupon || coupon.status !== 'active') {
          throw new Error('Sorry, this offer is not currently active');
        }

        // Check validity dates in Asia/Kolkata
        const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        if (todayIST > coupon.validTo) {
          throw new Error('Sorry, this offer has expired');
        }

        // Total limit check
        const validClaims = db.passes.filter(
          (p) =>
            p.tenantId === tenant.id &&
            p.couponId === coupon.id &&
            p.status !== 'cancelled' &&
            p.paymentStatus !== 'failed'
        );
        if (validClaims.length >= coupon.totalLimit) {
          throw new Error('Sorry, this offer is sold out');
        }

        // Per-customer limit by mobile check
        const customerClaims = validClaims.filter((p) => p.mobile === mobile);
        if (customerClaims.length >= coupon.perCustomerLimit) {
          throw new Error(
            `You have reached the limit of ${coupon.perCustomerLimit} use(s) for this offer`
          );
        }

        const amount = calculateFinalPrice(coupon);
        const passId = `B${1000 + db.passes.length + 1}`;
        const prefix = tenant.brandName
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .toUpperCase()
          .slice(0, 2) || 'CP';
        const code = `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        const token = crypto.randomBytes(16).toString('hex');
        const isPayAtStore = paymentMethod === 'Pay at store';

        let razorpayOrderId: string | undefined;
        const rzpKeyId = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '';
        const rzpKeySecret = process.env.RAZORPAY_KEY_SECRET || '';

        if (!isPayAtStore) {
          if (rzpKeyId && rzpKeySecret && !rzpKeyId.startsWith('MY_')) {
            // Create real Razorpay order via Razorpay Orders API
            const authString = Buffer.from(`${rzpKeyId}:${rzpKeySecret}`).toString('base64');
            const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
              method: 'POST',
              headers: {
                Authorization: `Basic ${authString}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                amount: amount * 100, // in paise
                currency: 'INR',
                receipt: passId,
                notes: {
                  tenantId: tenant.id,
                  couponId: coupon.id,
                  mobile,
                },
              }),
            });
            if (rzpRes.ok) {
              const rzpData = (await rzpRes.json()) as { id: string };
              razorpayOrderId = rzpData.id;
            }
          }
          if (!razorpayOrderId) {
            razorpayOrderId = `order_sim_${crypto.randomBytes(6).toString('hex')}`;
          }
        }

        const newPass: Pass = {
          id: passId,
          tenantId: tenant.id,
          couponId: coupon.id,
          couponTitle: coupon.title,
          couponSlug: coupon.slug,
          tenantSlug: tenant.slug,
          customerId: `${tenant.id}_${mobile}`,
          name,
          mobile,
          email,
          source: source as TrafficSource,
          mode: 'online',
          paymentMethod: paymentMethod as PaymentMethod,
          paymentStatus: 'pending',
          amount,
          razorpayOrderId,
          status: 'pending',
          token,
          code,
          validFrom: coupon.validFrom,
          validTo: coupon.validTo,
          createdAt: new Date().toISOString(),
        };

        db.passes.unshift(newPass);
        recomputeTenantDerivedData(db, tenant.id);

        return {
          pass: newPass,
          tenant,
          coupon,
          previousUses: customerClaims.length,
          requiresOnlinePayment: !isPayAtStore,
          razorpayOrder: !isPayAtStore
            ? {
                id: razorpayOrderId!,
                amount: amount * 100,
                currency: 'INR',
                keyId: rzpKeyId && !rzpKeyId.startsWith('MY_') ? rzpKeyId : '',
              }
            : null,
        };
      });

      const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
      if (!txResult.requiresOnlinePayment) {
        await notifyPassConfirmation(txResult.pass, txResult.tenant, txResult.coupon, appUrl);
      }

      return res.json({
        pass: txResult.pass,
        previousUses: txResult.previousUses,
        requiresOnlinePayment: txResult.requiresOnlinePayment,
        razorpayOrder: txResult.razorpayOrder,
      });
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to claim offer',
      });
    }
  });

  // Helper endpoint to generate valid test signature when Razorpay runs in simulated test checkout mode
  app.post('/api/public/razorpay-simulate-checkout', rateLimiter(20, 60000), (req, res) => {
    const schema = z.object({
      passId: z.string().min(1),
      orderId: z.string().min(1),
      outcome: z.enum(['success', 'failed']).optional().default('success'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid checkout request' });
    }
    const { orderId, outcome } = parsed.data;
    const paymentId = `pay_${crypto.randomBytes(7).toString('hex')}`;
    const secret =
      process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET || SESSION_SECRET;
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    return res.json({
      razorpay_order_id: orderId,
      razorpay_payment_id: paymentId,
      razorpay_signature: outcome === 'success' ? signature : 'invalid_signature',
      outcome,
    });
  });

  // Cloud Function equivalent: razorpayWebhook — verifies HMAC-SHA256 signature and marks pass paid & active
  app.post('/api/public/razorpay-webhook', rateLimiter(30, 60000), async (req, res) => {
    const schema = z.object({
      passId: z.string().min(1),
      razorpay_order_id: z.string().min(1),
      razorpay_payment_id: z.string().min(1),
      razorpay_signature: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Missing payment verification parameters' });
    }

    const { passId, razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
    const secret =
      process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET || SESSION_SECRET;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const sigBuf = Buffer.from(razorpay_signature);
    const expBuf = Buffer.from(expectedSignature);
    const isValidSig = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);

    if (!isValidSig) {
      await runTransaction((db) => {
        const pass = db.passes.find((p) => p.id === passId && p.razorpayOrderId === razorpay_order_id);
        if (pass && pass.paymentStatus === 'pending') {
          pass.paymentStatus = 'failed';
        }
      });
      return res.status(400).json({ error: 'Payment signature verification failed. Pass remains inactive.' });
    }

    try {
      const updated = await runTransaction((db) => {
        const pass = db.passes.find((p) => p.id === passId && p.razorpayOrderId === razorpay_order_id);
        if (!pass) {
          throw new Error('Pass order not found');
        }
        pass.paymentStatus = 'paid';
        pass.status = 'active';
        pass.razorpayPaymentId = razorpay_payment_id;
        recomputeTenantDerivedData(db, pass.tenantId);

        const tenant = db.tenants.find((t) => t.id === pass.tenantId)!;
        const coupon = db.coupons.find((c) => c.id === pass.couponId)!;
        return { pass, tenant, coupon };
      });

      const appUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
      await notifyPassConfirmation(updated.pass, updated.tenant, updated.coupon, appUrl);

      return res.json({ verified: true, pass: updated.pass });
    } catch (err) {
      return res.status(400).json({
        error: err instanceof Error ? err.message : 'Webhook processing failed',
      });
    }
  });

  // Cloud Function equivalent: getVoucher — validates passId + token before returning voucher details
  app.get('/api/public/voucher/:passId', (req, res) => {
    const { passId } = req.params;
    const token = typeof req.query.t === 'string' ? req.query.t.trim() : '';
    if (!token) {
      return res.status(403).json({ error: 'Missing voucher security token' });
    }

    const db = loadDb();
    const pass = db.passes.find((p) => p.id === passId);
    if (!pass) {
      return res.status(404).json({ error: 'Voucher pass not found' });
    }

    const a = Buffer.from(token);
    const b = Buffer.from(pass.token);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return res.status(403).json({ error: 'Invalid voucher security token' });
    }

    const tenant = db.tenants.find((t) => t.id === pass.tenantId);
    const coupon = db.coupons.find((c) => c.id === pass.couponId);
    const visits = db.visits
      .filter((v) => v.passId === pass.id)
      .sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime());

    return res.json({
      pass,
      tenant,
      coupon,
      visits,
    });
  });

  // ============================================================================
  // ADMIN PROTECTED ROUTES (/api/admin/*)
  // ============================================================================
  app.get('/api/admin/dashboard', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const tenantId = req.user!.tenantId;
    const rangeDays = Number(req.query.range) || 365;
    const cutoffMs = Date.now() - rangeDays * 86400000;

    const tenantPasses = db.passes.filter(
      (p) => p.tenantId === tenantId && p.status !== 'cancelled' && new Date(p.createdAt).getTime() >= cutoffMs
    );
    const tenantVisits = db.visits.filter(
      (v) => v.tenantId === tenantId && new Date(v.createdAt).getTime() >= cutoffMs
    );
    const tenantEvents = db.events.filter(
      (e) =>
        e.tenantId === tenantId &&
        e.type === 'view' &&
        new Date(e.createdAt).getTime() >= cutoffMs
    );

    const pageViews = tenantEvents.length;
    const passesSold = tenantPasses.length;
    // Business rule: Revenue counts only `paid` passes
    const revenue = tenantPasses
      .filter((p) => p.paymentStatus === 'paid')
      .reduce((sum, p) => sum + p.amount, 0);
    const conversionRate = pageViews > 0 ? Number(((passesSold / pageViews) * 100).toFixed(1)) : 0;

    // Customer aggregation in selected range
    const customerAgg = new Map<
      string,
      {
        name: string;
        mobile: string;
        email: string;
        passes: number;
        visits: number;
        spent: number;
        lastVisit: string;
      }
    >();

    for (const p of tenantPasses) {
      const c = customerAgg.get(p.mobile) || {
        name: p.name,
        mobile: p.mobile,
        email: p.email,
        passes: 0,
        visits: 0,
        spent: 0,
        lastVisit: p.createdAt,
      };
      c.passes += 1;
      if (p.paymentStatus === 'paid') c.spent += p.amount;
      if (new Date(p.createdAt).getTime() > new Date(c.lastVisit).getTime()) {
        c.lastVisit = p.createdAt;
      }
      customerAgg.set(p.mobile, c);
    }

    for (const v of tenantVisits) {
      const c = customerAgg.get(v.customerMobile) || {
        name: v.customerName,
        mobile: v.customerMobile,
        email: '-',
        passes: 0,
        visits: 0,
        spent: 0,
        lastVisit: v.createdAt,
      };
      c.visits += 1;
      if (new Date(v.createdAt).getTime() > new Date(c.lastVisit).getTime()) {
        c.lastVisit = v.createdAt;
      }
      customerAgg.set(v.customerMobile, c);
    }

    const allRangeCustomers = Array.from(customerAgg.values());
    const uniqueCustomers = allRangeCustomers.length;

    // Business definition: Repeat customer = 2 or more shop visits in the selected range
    const repeatCustomersList = allRangeCustomers
      .filter((c) => c.visits >= 2)
      .sort((a, b) => b.visits - a.visits || b.spent - a.spent);

    // 12-month bookings chart
    const now = new Date();
    const monthlySeries: Array<{ month: string; bookings: number; revenue: number; visits: number }> = [];
    for (let i = 11; i >= 0; i--) {
      const start = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
      const label = start.toLocaleString('en-US', { month: 'short' });
      const monthPasses = db.passes.filter(
        (p) =>
          p.tenantId === tenantId &&
          p.status !== 'cancelled' &&
          new Date(p.createdAt) >= start &&
          new Date(p.createdAt) < end
      );
      const monthVisits = db.visits.filter(
        (v) => v.tenantId === tenantId && new Date(v.createdAt) >= start && new Date(v.createdAt) < end
      );
      monthlySeries.push({
        month: label,
        bookings: monthPasses.length,
        revenue: monthPasses
          .filter((p) => p.paymentStatus === 'paid')
          .reduce((s, p) => s + p.amount, 0),
        visits: monthVisits.length,
      });
    }

    const onlineCount = tenantPasses.filter((p) => p.mode === 'online').length;
    const offlineCount = tenantPasses.length - onlineCount;

    const sourcesList: TrafficSource[] = ['instagram', 'whatsapp', 'facebook', 'qr', 'direct', 'walk-in'];
    const bySource = sourcesList.map((src) => ({
      source: src.charAt(0).toUpperCase() + src.slice(1),
      count: tenantPasses.filter((p) => p.source === src).length,
    }));

    const tenant = db.tenants.find((t) => t.id === tenantId);
    const serviceNames = tenant?.services.map((s) => s.name) || [];
    const byServiceMap = new Map<string, number>();
    for (const sName of serviceNames) byServiceMap.set(sName, 0);
    for (const v of tenantVisits) {
      byServiceMap.set(v.service, (byServiceMap.get(v.service) || 0) + 1);
    }
    const byService = Array.from(byServiceMap.entries())
      .map(([service, count]) => ({ service, count }))
      .sort((a, b) => b.count - a.count);

    return res.json({
      kpis: {
        pageViews,
        passesSold,
        revenue,
        conversionRate,
        uniqueCustomers,
        shopVisits: tenantVisits.length,
        repeatCustomers: repeatCustomersList.length,
        repeatPercent:
          uniqueCustomers > 0 ? Math.round((repeatCustomersList.length / uniqueCustomers) * 100) : 0,
      },
      monthlySeries,
      onlineVsOffline: [
        { label: 'Online (via link / QR)', count: onlineCount },
        { label: 'Offline (walk-in)', count: offlineCount },
      ],
      bySource,
      byService,
      topRepeatCustomers: repeatCustomersList.slice(0, 12),
    });
  });

  // COUPONS MANAGEMENT
  app.get('/api/admin/coupons', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const tenantId = req.user!.tenantId;
    const tenant = db.tenants.find((t) => t.id === tenantId);
    const coupons = db.coupons
      .filter((c) => c.tenantId === tenantId)
      .map((c) => {
        const couponPasses = db.passes.filter(
          (p) => p.tenantId === tenantId && p.couponId === c.id && p.status !== 'cancelled'
        );
        const paidPasses = couponPasses.filter((p) => p.paymentStatus === 'paid');
        return {
          ...c,
          tenantSlug: tenant?.slug || 'tyre-mafia-siddipet',
          bookingsCount: couponPasses.length,
          revenue: paidPasses.reduce((sum, p) => sum + p.amount, 0),
          leftCount: Math.max(0, c.totalLimit - couponPasses.length),
          finalPrice: calculateFinalPrice(c),
        };
      });
    return res.json({ coupons, tenant });
  });

  app.post('/api/admin/coupons', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const parsed = couponInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid coupon data' });
    }

    const created = await runTransaction((db) => {
      const tenantId = req.user!.tenantId;
      const tenant = db.tenants.find((t) => t.id === tenantId)!;
      const d = parsed.data;

      let baseSlug = slugify(d.title);
      let candidateSlug = baseSlug;
      let counter = 2;
      while (db.coupons.some((c) => c.tenantId === tenantId && c.slug === candidateSlug)) {
        candidateSlug = `${baseSlug}-${counter}`;
        counter += 1;
      }

      const newCoupon: Coupon = {
        id: `c${Date.now().toString(36)}`,
        tenantId,
        slug: candidateSlug,
        title: d.title,
        titleTe: d.titleTe || undefined,
        description: d.description || `Exclusive offer from ${tenant.brandName}`,
        descriptionTe: d.descriptionTe || undefined,
        badgeText: d.badgeText || `${d.title.toUpperCase()}`,
        heroImageUrl: d.heroImageUrl || tenant.heroUrl,
        price: d.price,
        discountType: d.discountType,
        discountValue: d.discountType === 'none' ? 0 : d.discountValue,
        validFrom: d.validFrom,
        validTo: d.validTo,
        totalLimit: d.totalLimit,
        perCustomerLimit: d.perCustomerLimit,
        color: d.color,
        icon: d.icon as CouponIconName,
        termsList: d.termsList.length > 0 ? d.termsList : ['Terms & conditions apply'],
        faq:
          d.faq.length > 0
            ? d.faq
            : [
                {
                  question: 'How many times can I use it?',
                  answer: 'Unlimited times during the validity period.',
                },
                {
                  question: 'Is my payment safe?',
                  answer: 'Yes. All payments are processed through secure gateways.',
                },
              ],
        includedServices:
          d.includedServices.length > 0
            ? d.includedServices
            : tenant.services.map((s) => s.name),
        status: d.status,
        views: 0,
        seo: {
          title: d.seo?.title || `${tenant.brandName} – ${d.title}`,
          description: d.seo?.description || d.description || `Claim ${d.title} at ${tenant.brandName}`,
          ogImage: d.seo?.ogImage || d.heroImageUrl || tenant.bannerUrl,
        },
        createdAt: new Date().toISOString(),
      };

      db.coupons.unshift(newCoupon);

      if (d.addToHeroSlider) {
        if (!tenant.heroSlides) tenant.heroSlides = [];
        const finalPrice = calculateFinalPrice(newCoupon);
        tenant.heroSlides.unshift({
          id: `slide_${newCoupon.id}`,
          title: newCoupon.title,
          titleTe: newCoupon.titleTe,
          subtitle: newCoupon.description,
          subtitleTe: newCoupon.descriptionTe,
          badgeText: newCoupon.badgeText || 'FEATURED OFFER',
          priceBadge: `₹${finalPrice.toLocaleString('en-IN')}`,
          priceSubtext: `Valid till ${newCoupon.validTo} · ${newCoupon.includedServices.length} Services`,
          imageUrl: newCoupon.heroImageUrl || tenant.heroUrl,
          couponSlug: newCoupon.slug,
          ctaText: 'Claim Offer Now',
          active: true,
        });
      }

      return newCoupon;
    });

    return res.status(201).json({ coupon: created });
  });

  app.put('/api/admin/coupons/:id', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const parsed = couponInputSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid coupon data' });
    }

    try {
      const updated = await runTransaction((db) => {
        const tenantId = req.user!.tenantId;
        const tenant = db.tenants.find((t) => t.id === tenantId);
        const coupon = db.coupons.find((c) => c.id === req.params.id && c.tenantId === tenantId);
        if (!coupon) throw new Error('Coupon not found');
        const d = parsed.data;

        coupon.title = d.title;
        coupon.titleTe = d.titleTe || undefined;
        coupon.description = d.description;
        coupon.descriptionTe = d.descriptionTe || undefined;
        coupon.badgeText = d.badgeText || undefined;
        if (d.heroImageUrl) coupon.heroImageUrl = d.heroImageUrl;
        coupon.price = d.price;
        coupon.discountType = d.discountType;
        coupon.discountValue = d.discountType === 'none' ? 0 : d.discountValue;
        coupon.validFrom = d.validFrom;
        coupon.validTo = d.validTo;
        coupon.totalLimit = d.totalLimit;
        coupon.perCustomerLimit = d.perCustomerLimit;
        coupon.color = d.color;
        coupon.icon = d.icon as CouponIconName;
        if (d.termsList.length > 0) coupon.termsList = d.termsList;
        if (d.faq.length > 0) coupon.faq = d.faq;
        if (d.includedServices.length > 0) coupon.includedServices = d.includedServices;
        coupon.status = d.status;
        if (d.seo) {
          coupon.seo = {
            title: d.seo.title || coupon.seo.title,
            description: d.seo.description || coupon.seo.description,
            ogImage: d.seo.ogImage || d.heroImageUrl || coupon.seo.ogImage,
          };
        }

        // Sync linked hero slide if present or if addToHeroSlider is true
        if (tenant) {
          if (!tenant.heroSlides) tenant.heroSlides = [];
          const existingSlide = tenant.heroSlides.find((s) => s.couponSlug === coupon.slug);
          const finalPrice = calculateFinalPrice(coupon);
          if (existingSlide) {
            existingSlide.title = coupon.title;
            if (coupon.titleTe) existingSlide.titleTe = coupon.titleTe;
            existingSlide.subtitle = coupon.description;
            if (coupon.descriptionTe) existingSlide.subtitleTe = coupon.descriptionTe;
            if (coupon.badgeText) existingSlide.badgeText = coupon.badgeText;
            existingSlide.priceBadge = `₹${finalPrice.toLocaleString('en-IN')}`;
            if (coupon.heroImageUrl) existingSlide.imageUrl = coupon.heroImageUrl;
          } else if (d.addToHeroSlider) {
            tenant.heroSlides.unshift({
              id: `slide_${coupon.id}`,
              title: coupon.title,
              titleTe: coupon.titleTe,
              subtitle: coupon.description,
              subtitleTe: coupon.descriptionTe,
              badgeText: coupon.badgeText || 'SPECIAL OFFER',
              priceBadge: `₹${finalPrice.toLocaleString('en-IN')}`,
              priceSubtext: `Valid till ${coupon.validTo} · ${coupon.includedServices.length} Services`,
              imageUrl: coupon.heroImageUrl || tenant.heroUrl,
              couponSlug: coupon.slug,
              ctaText: 'Claim Offer Now',
              active: true,
            });
          }
        }

        return coupon;
      });
      return res.json({ coupon: updated });
    } catch (err) {
      return res.status(404).json({ error: err instanceof Error ? err.message : 'Update failed' });
    }
  });

  app.patch('/api/admin/coupons/:id/status', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const schema = z.object({ status: z.enum(['draft', 'active', 'paused', 'expired']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    try {
      const updated = await runTransaction((db) => {
        const coupon = db.coupons.find(
          (c) => c.id === req.params.id && c.tenantId === req.user!.tenantId
        );
        if (!coupon) throw new Error('Coupon not found');
        coupon.status = parsed.data.status;
        return coupon;
      });
      return res.json({ coupon: updated });
    } catch (err) {
      return res.status(404).json({ error: err instanceof Error ? err.message : 'Not found' });
    }
  });

  app.post('/api/admin/coupons/:id/duplicate', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    try {
      const duplicated = await runTransaction((db) => {
        const tenantId = req.user!.tenantId;
        const source = db.coupons.find((c) => c.id === req.params.id && c.tenantId === tenantId);
        if (!source) throw new Error('Coupon not found');

        const newTitle = `${source.title} (Copy)`;
        let baseSlug = slugify(newTitle);
        let candidateSlug = baseSlug;
        let counter = 2;
        while (db.coupons.some((c) => c.tenantId === tenantId && c.slug === candidateSlug)) {
          candidateSlug = `${baseSlug}-${counter}`;
          counter += 1;
        }

        const copy: Coupon = {
          ...JSON.parse(JSON.stringify(source)),
          id: `c${Date.now().toString(36)}`,
          slug: candidateSlug,
          title: newTitle,
          views: 0,
          createdAt: new Date().toISOString(),
        };
        db.coupons.unshift(copy);
        return copy;
      });
      return res.status(201).json({ coupon: duplicated });
    } catch (err) {
      return res.status(404).json({ error: err instanceof Error ? err.message : 'Duplicate failed' });
    }
  });

  app.delete('/api/admin/coupons/:id', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    try {
      await runTransaction((db) => {
        const idx = db.coupons.findIndex(
          (c) => c.id === req.params.id && c.tenantId === req.user!.tenantId
        );
        if (idx === -1) throw new Error('Coupon not found');
        db.coupons.splice(idx, 1);
      });
      return res.json({ deleted: true });
    } catch (err) {
      return res.status(404).json({ error: err instanceof Error ? err.message : 'Delete failed' });
    }
  });

  // CUSTOMERS MANAGEMENT
  app.get('/api/admin/customers', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const tenantId = req.user!.tenantId;
    const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    let customers = db.customers.filter((c) => c.tenantId === tenantId);
    if (search) {
      customers = customers.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.mobile.toLowerCase().includes(search) ||
          c.email.toLowerCase().includes(search)
      );
    }
    return res.json({ customers });
  });

  app.get('/api/admin/customers/:customerId', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const tenantId = req.user!.tenantId;
    const customer = db.customers.find(
      (c) => c.id === req.params.customerId && c.tenantId === tenantId
    );
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found' });
    }
    const passes = db.passes.filter((p) => p.tenantId === tenantId && p.mobile === customer.mobile);
    const visits = db.visits.filter(
      (v) => v.tenantId === tenantId && v.customerMobile === customer.mobile
    );
    return res.json({ customer, passes, visits });
  });

  // BOOKINGS / PASSES MANAGEMENT
  app.get('/api/admin/bookings', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const tenantId = req.user!.tenantId;
    const mode = typeof req.query.mode === 'string' ? req.query.mode : 'all';
    const status = typeof req.query.status === 'string' ? req.query.status : 'all';
    const couponId = typeof req.query.couponId === 'string' ? req.query.couponId : 'all';
    const source = typeof req.query.source === 'string' ? req.query.source : 'all';
    const rangeDays = Number(req.query.range) || 0;

    let passes = db.passes.filter((p) => p.tenantId === tenantId);
    if (mode !== 'all') passes = passes.filter((p) => p.mode === mode);
    if (status !== 'all') passes = passes.filter((p) => p.status === status || p.paymentStatus === status);
    if (couponId !== 'all') passes = passes.filter((p) => p.couponId === couponId);
    if (source !== 'all') passes = passes.filter((p) => p.source === source);
    if (rangeDays > 0) {
      const cutoff = Date.now() - rangeDays * 86400000;
      passes = passes.filter((p) => new Date(p.createdAt).getTime() >= cutoff);
    }

    return res.json({ bookings: passes });
  });

  app.post('/api/admin/bookings/walk-in', requireAuth, async (req: AuthedRequest, res) => {
    const schema = z.object({
      couponId: z.string().min(1),
      name: z.string().trim().min(2, 'Enter a valid customer name').max(100),
      mobile: z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
      email: z.string().trim().optional().default('-'),
      paymentMethod: z.enum(['Cash', 'UPI', 'Card']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid walk-in details' });
    }

    try {
      const created = await runTransaction((db) => {
        const tenantId = req.user!.tenantId;
        const tenant = db.tenants.find((t) => t.id === tenantId)!;
        const coupon = db.coupons.find((c) => c.id === parsed.data.couponId && c.tenantId === tenantId);
        if (!coupon) throw new Error('Selected coupon not found');

        const validClaims = db.passes.filter(
          (p) => p.tenantId === tenantId && p.couponId === coupon.id && p.status !== 'cancelled'
        );
        if (validClaims.length >= coupon.totalLimit) {
          throw new Error('Offer limit reached');
        }
        const customerClaims = validClaims.filter((p) => p.mobile === parsed.data.mobile);
        if (customerClaims.length >= coupon.perCustomerLimit) {
          throw new Error(
            `Customer has already reached the limit of ${coupon.perCustomerLimit} pass(es) for this offer`
          );
        }

        const passId = `B${1000 + db.passes.length + 1}`;
        const prefix = tenant.brandName
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .toUpperCase()
          .slice(0, 2) || 'CP';
        const code = `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
        const token = crypto.randomBytes(16).toString('hex');

        const newPass: Pass = {
          id: passId,
          tenantId,
          couponId: coupon.id,
          couponTitle: coupon.title,
          couponSlug: coupon.slug,
          tenantSlug: tenant.slug,
          customerId: `${tenantId}_${parsed.data.mobile}`,
          name: parsed.data.name,
          mobile: parsed.data.mobile,
          email: parsed.data.email || '-',
          source: 'walk-in',
          mode: 'offline',
          paymentMethod: parsed.data.paymentMethod,
          paymentStatus: 'paid',
          amount: calculateFinalPrice(coupon),
          status: 'active',
          token,
          code,
          validFrom: coupon.validFrom,
          validTo: coupon.validTo,
          createdAt: new Date().toISOString(),
        };

        db.passes.unshift(newPass);
        recomputeTenantDerivedData(db, tenantId);
        return newPass;
      });

      return res.status(201).json({ booking: created });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to record booking' });
    }
  });

  // Cloud Function equivalent: markPassPaid
  app.post('/api/admin/bookings/:id/mark-paid', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const updated = await runTransaction((db) => {
        const tenantId = req.user!.tenantId;
        const pass = db.passes.find((p) => p.id === req.params.id && p.tenantId === tenantId);
        if (!pass) throw new Error('Booking not found');
        pass.paymentStatus = 'paid';
        pass.status = 'active';
        recomputeTenantDerivedData(db, tenantId);
        return pass;
      });
      return res.json({ booking: updated });
    } catch (err) {
      return res.status(404).json({ error: err instanceof Error ? err.message : 'Update failed' });
    }
  });

  app.post('/api/admin/bookings/:id/cancel', requireAuth, async (req: AuthedRequest, res) => {
    try {
      const updated = await runTransaction((db) => {
        const tenantId = req.user!.tenantId;
        const pass = db.passes.find((p) => p.id === req.params.id && p.tenantId === tenantId);
        if (!pass) throw new Error('Booking not found');
        if (pass.paymentStatus === 'paid') {
          pass.paymentStatus = 'refunded';
        }
        pass.status = 'cancelled';
        recomputeTenantDerivedData(db, tenantId);
        return pass;
      });
      return res.json({ booking: updated });
    } catch (err) {
      return res.status(404).json({ error: err instanceof Error ? err.message : 'Cancel failed' });
    }
  });

  // VISITS: QR SCAN / LOOKUP & LOG VISIT
  app.get('/api/admin/visits/lookup', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const tenantId = req.user!.tenantId;
    const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (!rawQuery) {
      return res.status(400).json({ error: 'Enter a voucher code, mobile number, or scan a QR code' });
    }

    // Parse formats:
    // 1. URL `/pass/:passId?t=:token`
    // 2. `passId.token`
    // 3. `CODE|MOBILE` (from prototype customer.html)
    // 4. Direct voucher code `TM-XXXXXX`, passId `B1001`, or 10-digit mobile `9876543210`
    let matchedPasses: Pass[] = [];

    if (rawQuery.includes('/pass/')) {
      try {
        const url = new URL(rawQuery, 'http://localhost');
        const parts = url.pathname.split('/');
        const pId = parts[parts.length - 1];
        const tok = url.searchParams.get('t');
        matchedPasses = db.passes.filter(
          (p) => p.tenantId === tenantId && p.id === pId && (!tok || p.token === tok)
        );
      } catch {
        // Fallback below
      }
    } else if (rawQuery.includes('.')) {
      const [pId, tok] = rawQuery.split('.');
      matchedPasses = db.passes.filter(
        (p) => p.tenantId === tenantId && p.id === pId && p.token === tok
      );
    } else if (rawQuery.includes('|')) {
      const [codePart, mobilePart] = rawQuery.split('|');
      matchedPasses = db.passes.filter(
        (p) =>
          p.tenantId === tenantId &&
          (p.code.toLowerCase() === codePart.toLowerCase() || p.mobile === mobilePart)
      );
    }

    if (matchedPasses.length === 0) {
      const qLower = rawQuery.toLowerCase();
      matchedPasses = db.passes.filter(
        (p) =>
          p.tenantId === tenantId &&
          (p.code.toLowerCase() === qLower ||
            p.id.toLowerCase() === qLower ||
            p.mobile.includes(rawQuery) ||
            p.name.toLowerCase().includes(qLower))
      );
    }

    const enriched = matchedPasses.map((p) => {
      const coupon = db.coupons.find((c) => c.id === p.couponId);
      const visits = db.visits
        .filter((v) => v.passId === p.id)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      const isDateExpired = todayIST > p.validTo;

      let eligibility: { allowed: boolean; reason: string } = {
        allowed: true,
        reason: 'Valid active pass — ready to log shop visit',
      };

      if (p.status === 'cancelled' || p.paymentStatus === 'refunded') {
        eligibility = { allowed: false, reason: 'Blocked: This pass was cancelled/refunded.' };
      } else if (p.paymentStatus !== 'paid') {
        eligibility = {
          allowed: false,
          reason: 'Blocked: Payment is pending (Pay at store). Mark pass as paid before logging a visit.',
        };
      } else if (p.status === 'expired' || isDateExpired) {
        eligibility = {
          allowed: false,
          reason: `Blocked: Pass expired on ${p.validTo}.`,
        };
      }

      return {
        pass: p,
        coupon,
        visits,
        eligibility,
      };
    });

    return res.json({ results: enriched });
  });

  // Cloud Function equivalent: logVisit
  app.post('/api/admin/visits', requireAuth, async (req: AuthedRequest, res) => {
    const schema = z.object({
      passId: z.string().min(1),
      service: z.string().trim().min(1, 'Please select a service'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid visit request' });
    }

    try {
      const logged = await runTransaction((db) => {
        const tenantId = req.user!.tenantId;
        const pass = db.passes.find((p) => p.id === parsed.data.passId && p.tenantId === tenantId);
        if (!pass) throw new Error('Pass not found');

        const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
        if (pass.status === 'cancelled' || pass.paymentStatus === 'refunded') {
          throw new Error('Cannot log visit: Pass has been cancelled or refunded');
        }
        if (pass.paymentStatus !== 'paid') {
          throw new Error('Cannot log visit: Pass payment is still pending. Mark it paid first.');
        }
        if (pass.status === 'expired' || todayIST > pass.validTo) {
          pass.status = 'expired';
          throw new Error(`Cannot log visit: Pass expired on ${pass.validTo}`);
        }

        const existingPassVisits = db.visits.filter((v) => v.passId === pass.id);
        const visitNumber = existingPassVisits.length + 1;

        const newVisit = {
          id: `V${2000 + db.visits.length + 1}`,
          tenantId,
          passId: pass.id,
          passCode: pass.code,
          couponId: pass.couponId,
          couponTitle: pass.couponTitle,
          customerId: pass.customerId,
          customerName: pass.name,
          customerMobile: pass.mobile,
          service: parsed.data.service,
          visitNumber,
          loggedBy: req.user!.uid,
          loggedByName: req.user!.name,
          createdAt: new Date().toISOString(),
        };

        db.visits.unshift(newVisit);
        recomputeTenantDerivedData(db, tenantId);

        const allPassVisits = db.visits.filter((v) => v.passId === pass.id);
        return {
          visit: newVisit,
          visitNumber,
          visits: allPassVisits,
        };
      });

      return res.status(201).json(logged);
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to log visit' });
    }
  });

  app.get('/api/admin/visits', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const tenantId = req.user!.tenantId;
    const visits = db.visits.filter((v) => v.tenantId === tenantId).slice(0, 100);
    return res.json({ visits });
  });

  // SETTINGS & MULTI-TENANT MANAGEMENT
  app.get('/api/admin/settings', requireAuth, (req: AuthedRequest, res) => {
    const db = loadDb();
    const tenantId = req.user!.tenantId;
    const tenant = db.tenants.find((t) => t.id === tenantId);
    const staff = db.users
      .filter((u) => u.tenantId === tenantId)
      .map((u) => ({
        uid: u.uid,
        tenantId: u.tenantId,
        role: u.role,
        name: u.name,
        email: u.email,
        phone: u.phone,
        createdAt: u.createdAt,
      }));
    return res.json({
      tenant,
      staff,
      allTenants: db.tenants.map((t) => ({ id: t.id, slug: t.slug, brandName: t.brandName })),
    });
  });

  app.put('/api/admin/settings', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const schema = z.object({
      brandName: z.string().trim().min(2).max(120),
      subtitle: z.string().trim().max(200).optional().default(''),
      tagline: z.string().trim().max(200).optional().default(''),
      taglinePoints: z.array(z.string().trim().min(1)).optional(),
      logoUrl: z.string().trim().max(3000000).optional(),
      faviconUrl: z.string().trim().max(3000000).optional(),
      bannerUrl: z.string().trim().max(3000000).optional(),
      showTopBanner: z.boolean().optional(),
      heroUrl: z.string().trim().max(3000000).optional(),
      visitUsImageUrl: z.string().trim().max(3000000).optional(),
      openHours: z.string().trim().max(200).optional(),
      heroSlides: z
        .array(
          z.object({
            id: z.string().min(1),
            title: z.string().trim().min(1),
            titleTe: z.string().trim().optional(),
            subtitle: z.string().trim().optional().default(''),
            subtitleTe: z.string().trim().optional(),
            badge: z.string().trim().optional(),
            badgeText: z.string().trim().optional().default('SPECIAL OFFER'),
            badgeTextTe: z.string().trim().optional(),
            priceBadge: z.string().trim().optional().default('₹999'),
            priceSub: z.string().trim().optional(),
            priceSubtext: z.string().trim().optional().default('1 Year Unlimited Pass'),
            imageUrl: z.string().trim().min(1).max(3000000),
            couponSlug: z.string().trim().optional(),
            ctaText: z.string().trim().optional().default('Claim Offer Now'),
            active: z.boolean().optional().default(true),
          })
        )
        .optional(),
      colors: z.object({
        primary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
        bg: z.string().regex(/^#[0-9a-fA-F]{6}$/),
      }),
      phones: z.array(z.string().trim().min(6)),
      address: z.string().trim().min(3).max(300),
      mapsUrl: z.string().trim().max(1000),
      instagram: z.string().trim().max(300).optional().default(''),
      termsTemplate: z.string().trim().max(2000).optional().default(''),
      services: z.array(
        z.object({
          id: z.string().min(1),
          name: z.string().trim().min(1),
          nameTe: z.string().trim().optional(),
          imageUrl: z.string().trim().min(1).max(3000000),
          description: z.string().trim().optional().default('Unlimited · 1 year'),
          descriptionTe: z.string().trim().optional(),
          iconType: z
            .enum(['balancing', 'alignment', 'nitrogen', 'tyre-change', 'puncture', 'shield', 'wrench'])
            .optional(),
        })
      ),
      reviews: z
        .array(
          z.object({
            id: z.string().optional(),
            name: z.string().trim().min(1),
            role: z.string().trim().optional(),
            rating: z.number().min(1).max(5).optional().default(5),
            text: z.string().trim().min(1),
            textTe: z.string().trim().optional(),
            avatarColor: z.string().trim().optional().default('#e03131'),
            avatarUrl: z.string().trim().max(3000000).optional(),
          })
        )
        .optional(),
      howItWorks: z
        .array(
          z.object({
            id: z.string().trim().optional(),
            step: z.string().trim().optional().default('1'),
            title: z.string().trim().min(1),
            titleTe: z.string().trim().optional(),
            body: z.string().trim().optional(),
            description: z.string().trim().optional().default(''),
            descriptionTe: z.string().trim().optional(),
          })
        )
        .optional(),
    });

    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid settings data' });
    }

    const updated = await runTransaction((db) => {
      const tenant = db.tenants.find((t) => t.id === req.user!.tenantId);
      if (!tenant) throw new Error('Tenant not found');
      const d = parsed.data;
      tenant.brandName = d.brandName;
      tenant.subtitle = d.subtitle;
      tenant.tagline = d.tagline;
      if (d.taglinePoints) tenant.taglinePoints = d.taglinePoints;
      if (d.logoUrl !== undefined) tenant.logoUrl = d.logoUrl;
      if (d.faviconUrl !== undefined) tenant.faviconUrl = d.faviconUrl;
      if (d.bannerUrl !== undefined) tenant.bannerUrl = d.bannerUrl;
      if (d.showTopBanner !== undefined) tenant.showTopBanner = d.showTopBanner;
      if (d.heroUrl !== undefined) tenant.heroUrl = d.heroUrl;
      if (d.visitUsImageUrl !== undefined) tenant.visitUsImageUrl = d.visitUsImageUrl;
      if (d.openHours !== undefined) tenant.openHours = d.openHours;
      if (d.heroSlides !== undefined) tenant.heroSlides = d.heroSlides;
      tenant.colors = d.colors;
      tenant.phones = d.phones;
      tenant.address = d.address;
      tenant.mapsUrl = d.mapsUrl;
      tenant.instagram = d.instagram;
      tenant.termsTemplate = d.termsTemplate;
      tenant.services = d.services;
      if (d.reviews !== undefined) tenant.reviews = d.reviews;
      if (d.howItWorks !== undefined) tenant.howItWorks = d.howItWorks;
      return tenant;
    });

    return res.json({ tenant: updated });
  });

  app.post('/api/admin/settings/staff', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email(),
      phone: z.string().trim().regex(/^[6-9]\d{9}$/).optional(),
      role: z.enum(['owner', 'staff']).default('staff'),
      password: z.string().min(6, 'Password must be at least 6 characters').max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid staff details' });
    }

    try {
      const staffUser = await runTransaction((db) => {
        const emailLower = parsed.data.email.toLowerCase();
        if (db.users.some((u) => u.email.toLowerCase() === emailLower)) {
          throw new Error('A user with this email already exists');
        }
        const { hash, salt } = hashPassword(parsed.data.password);
        const newUser: StoredUser = {
          uid: `usr_${Date.now().toString(36)}`,
          tenantId: req.user!.tenantId,
          role: parsed.data.role,
          name: parsed.data.name,
          email: emailLower,
          phone: parsed.data.phone,
          passwordHash: hash,
          passwordSalt: salt,
          createdAt: new Date().toISOString(),
        };
        db.users.push(newUser);
        return {
          uid: newUser.uid,
          tenantId: newUser.tenantId,
          role: newUser.role,
          name: newUser.name,
          email: newUser.email,
          phone: newUser.phone,
          createdAt: newUser.createdAt,
        };
      });
      return res.status(201).json({ staffMember: staffUser });
    } catch (err) {
      return res.status(400).json({ error: err instanceof Error ? err.message : 'Failed to invite staff' });
    }
  });

  app.delete('/api/admin/settings/staff/:uid', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    if (req.params.uid === req.user!.uid) {
      return res.status(400).json({ error: 'You cannot remove your own account' });
    }
    await runTransaction((db) => {
      db.users = db.users.filter(
        (u) => !(u.uid === req.params.uid && u.tenantId === req.user!.tenantId)
      );
    });
    return res.json({ deleted: true });
  });

  // Create a new tenant (white-label multi-tenancy acceptance criterion #10)
  app.post('/api/admin/tenants', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const schema = z.object({
      brandName: z.string().trim().min(2).max(120),
      primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#1971c2'),
      accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#e8590c'),
      bgColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#0a0a0a'),
      phone: z.string().trim().min(6).default('9876543210'),
      address: z.string().trim().min(3).default('Main Road, Hyderabad'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid tenant details' });
    }

    const result = await runTransaction((db) => {
      const d = parsed.data;
      const baseSlug = slugify(d.brandName);
      let slug = baseSlug;
      let i = 2;
      while (db.tenants.some((t) => t.slug === slug)) {
        slug = `${baseSlug}-${i++}`;
      }
      const tenantId = `tenant_${Date.now().toString(36)}`;
      const nowIso = new Date().toISOString();

      const newTenant = {
        id: tenantId,
        slug,
        brandName: d.brandName,
        subtitle: `${d.brandName} · Official Service Partner`,
        tagline: 'Premium annual care membership.',
        taglinePoints: ['Certified Experts', 'Fast Turnaround', 'Genuine Care'],
        logoUrl: '/icon.svg',
        bannerUrl: '/extracted-assets/banner.jpg',
        heroUrl: '/extracted-assets/hero-car.jpg',
        visitUsImageUrl: '/extracted-assets/tyres-visit-us.jpg',
        colors: {
          primary: d.primaryColor,
          accent: d.accentColor,
          bg: d.bgColor,
        },
        phones: [d.phone],
        address: d.address,
        mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(d.brandName)}`,
        instagram: '',
        termsTemplate: 'Valid for one vehicle\nShow your pass QR at the shop on every visit',
        services: [
          {
            id: 'srv_1',
            name: 'Full Exterior Foam Wash',
            imageUrl: '/extracted-assets/service-1-wheel-balancing.jpg',
            description: 'Unlimited · 1 year',
          },
          {
            id: 'srv_2',
            name: 'Interior Deep Vacuum',
            imageUrl: '/extracted-assets/service-2-wheel-alignment.jpg',
            description: 'Unlimited · 1 year',
          },
          {
            id: 'srv_3',
            name: 'Ceramic Wax Coat',
            imageUrl: '/extracted-assets/service-3-nitrogen-air.jpg',
            description: '2 free coats · 1 year',
          },
        ],
        reviews: [
          {
            name: 'Kiran V.',
            text: 'Superb service quality and quick QR check-in at the counter.',
            avatarColor: d.primaryColor,
          },
        ],
        createdAt: nowIso,
      };
      db.tenants.push(newTenant);

      const newCoupon: Coupon = {
        id: `c_${Date.now().toString(36)}`,
        tenantId,
        slug: '1-year-membership-pass',
        title: '1-Year Membership Pass',
        description: 'Unlimited exterior foam washes, interior vacuum and ceramic wax coats for 12 months.',
        price: 1999,
        discountType: 'flat',
        discountValue: 500,
        validFrom: '2026-01-01',
        validTo: '2027-12-31',
        totalLimit: 300,
        perCustomerLimit: 2,
        color: d.primaryColor,
        icon: 'car',
        termsList: ['Valid for one vehicle', 'Show your pass QR on every visit'],
        faq: [
          {
            question: 'How many times can I use it?',
            answer: 'Unlimited times during the 1-year validity period.',
          },
        ],
        includedServices: ['Full Exterior Foam Wash', 'Interior Deep Vacuum', 'Ceramic Wax Coat'],
        status: 'active',
        views: 0,
        seo: {
          title: `${d.brandName} – 1-Year Membership Pass`,
          description: `Get the 1-Year Membership Pass from ${d.brandName}.`,
          ogImage: '/extracted-assets/banner.jpg',
        },
        createdAt: nowIso,
      };
      db.coupons.push(newCoupon);
      recomputeTenantDerivedData(db, tenantId);

      const token = signToken({
        uid: req.user!.uid,
        tenantId,
        role: req.user!.role,
        email: req.user!.email,
        name: req.user!.name,
      });

      return { tenant: newTenant, coupon: newCoupon, token };
    });

    return res.status(201).json(result);
  });

  // Toggle demo data or reset to clean production seed
  app.post('/api/admin/seed-demo', requireAuth, requireOwner, async (req: AuthedRequest, res) => {
    const mode = req.body?.mode === 'clean' ? 'clean' : 'demo';
    await runTransaction((db) => {
      const tenantId = req.user!.tenantId;
      if (mode === 'clean') {
        db.passes = db.passes.filter((p) => p.tenantId !== tenantId);
        db.visits = db.visits.filter((v) => v.tenantId !== tenantId);
        db.events = db.events.filter((e) => e.tenantId !== tenantId);
        recomputeTenantDerivedData(db, tenantId);
      } else {
        populateDemoData(db, tenantId);
      }
    });
    return res.json({ ok: true, mode });
  });

  // ============================================================================
  // VITE DEV MIDDLEWARE / STATIC ASSETS + ogMeta SERVER-SIDE HTML INJECTION
  // ============================================================================
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, watch: null },
      appType: 'custom',
    });

    // Serve a WebSocket-free /@vite/client in dev/preview so Vite 8 never throws
    // "Error: WebSocket closed without opened." when HMR WebSockets are disabled in Cloud Run.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      res.send(`import "/@vite/env";
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if (typeof document !== "undefined") {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => {
        lastInsertedStyle = undefined;
      }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
const BaseHTMLElement = typeof HTMLElement !== "undefined" ? HTMLElement : class {};
export class ErrorOverlay extends BaseHTMLElement {
  close() {}
}
`);
    });

    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const url = req.originalUrl;
        let template = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(url, template);
        const html = injectDynamicOgMeta(url, template, req);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      const template = fs.readFileSync(indexFile, 'utf-8');
      const html = injectDynamicOgMeta(req.originalUrl, template, req);
      res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CouponPass full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

/**
 * Cloud Function equivalent: `ogMeta`
 * Returns HTML with accurate Open Graph, Twitter Card, Canonical URL, and JSON-LD
 * structured data when crawlers or browsers hit `/`, `/o/:tenantSlug/:couponSlug`, `/pass/*`, or `/admin/*`.
 */
function injectDynamicOgMeta(originalUrl: string, htmlTemplate: string, req: Request): string {
  const cleanPath = originalUrl.split('?')[0];
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

  // Admin and private pass voucher routes get noindex
  if (cleanPath.startsWith('/admin') || cleanPath.startsWith('/pass/')) {
    return htmlTemplate.replace(
      '</head>',
      '  <meta name="robots" content="noindex, nofollow" />\n  </head>'
    );
  }

  const db = loadDb();
  let tenant = db.tenants[0];
  let coupon =
    db.coupons.find((c) => c.tenantId === tenant?.id && c.status === 'active') || db.coupons[0];

  const offerMatch = cleanPath.match(/^\/o\/([^/]+)\/([^/]+)/);
  if (offerMatch) {
    const [, tenantSlug, couponSlug] = offerMatch;
    const matchedTenant = db.tenants.find((t) => t.slug === tenantSlug || t.id === tenantSlug);
    const matchedCoupon = matchedTenant
      ? db.coupons.find(
          (c) => c.tenantId === matchedTenant.id && (c.slug === couponSlug || c.id === couponSlug)
        )
      : undefined;
    if (!matchedTenant || !matchedCoupon) return htmlTemplate;
    tenant = matchedTenant;
    coupon = matchedCoupon;
  } else if (cleanPath !== '/' && cleanPath !== '/index.html') {
    return htmlTemplate;
  }

  if (!tenant || !coupon) return htmlTemplate;

  const finalPrice = calculateFinalPrice(coupon);
  const pageTitle = escapeHtml(
    coupon.seo?.title || `${tenant.brandName} – ₹${finalPrice} ${coupon.title}`
  );
  const pageDesc = escapeHtml(coupon.seo?.description || coupon.description);
  const rawImg =
    coupon.seo?.ogImage || coupon.heroImageUrl || tenant.bannerUrl || '/extracted-assets/banner.jpg';
  const ogImage = escapeHtml(
    rawImg.startsWith('http') || rawImg.startsWith('data:') ? rawImg : `${baseUrl}${rawImg}`
  );
  const canonicalUrl = escapeHtml(`${baseUrl}/o/${tenant.slug}/${coupon.slug}`);
  const faviconHref = escapeHtml(tenant.faviconUrl || tenant.logoUrl || '/icon.svg');

  const jsonLd = JSON.stringify([
    {
      '@context': 'https://schema.org',
      '@type': 'AutoRepair',
      name: `${tenant.brandName} (${tenant.subtitle})`,
      description: coupon.seo?.description || coupon.description,
      url: `${baseUrl}/o/${tenant.slug}/${coupon.slug}`,
      telephone: tenant.phones[0] ? `+91${tenant.phones[0]}` : '',
      address: {
        '@type': 'PostalAddress',
        streetAddress: tenant.address,
        addressLocality: 'Siddipet',
        addressRegion: 'Telangana',
        postalCode: '502103',
        addressCountry: 'IN',
      },
      image: ogImage,
      makesOffer: {
        '@type': 'Offer',
        name: coupon.title,
        description: coupon.description,
        price: String(finalPrice),
        priceCurrency: 'INR',
        availability: 'https://schema.org/InStock',
        validFrom: coupon.validFrom,
        priceValidUntil: coupon.validTo,
        url: `${baseUrl}/o/${tenant.slug}/${coupon.slug}`,
      },
    },
    ...(coupon.faq && coupon.faq.length > 0
      ? [
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: coupon.faq.map((f) => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: f.answer,
              },
            })),
          },
        ]
      : []),
  ]);

  let updated = htmlTemplate
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${pageTitle}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
      `<meta name="description" content="${pageDesc}" />`
    )
    .replace(
      /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:title" content="${pageTitle}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:description" content="${pageDesc}" />`
    )
    .replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:image" content="${ogImage}" />`
    )
    .replace(
      /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:title" content="${pageTitle}" />`
    )
    .replace(
      /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:description" content="${pageDesc}" />`
    )
    .replace(
      /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/>/,
      `<meta name="twitter:image" content="${ogImage}" />`
    );

  const extraTags = [
    `  <link rel="icon" href="${faviconHref}" />`,
    `  <link rel="canonical" href="${canonicalUrl}" />`,
    `  <meta property="og:url" content="${canonicalUrl}" />`,
    `  <meta property="og:site_name" content="${escapeHtml(tenant.brandName)}" />`,
    `  <script type="application/ld+json">${jsonLd}</script>`,
  ].join('\n');

  updated = updated.replace('</head>', `${extraTags}\n  </head>`);
  return updated;
}

startServer();
