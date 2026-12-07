import * as admin from 'firebase-admin';
import { onCall, onRequest, HttpsError } from 'firebase-functions/v2/https';
import { onDocumentCreated, onDocumentUpdated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import * as crypto from 'crypto';
import { z } from 'zod';

admin.initializeApp();
const db = admin.firestore();

// Input Validation Schemas (Zod)
const claimPassInput = z.object({
  tenantId: z.string().min(1),
  couponId: z.string().min(1),
  name: z.string().trim().min(2).max(100),
  mobile: z.string().trim().regex(/^[6-9]\d{9}$/),
  email: z.string().trim().email().max(150),
  paymentMethod: z.enum(['UPI', 'Card', 'Net Banking', 'Pay at store']),
  source: z.enum(['instagram', 'whatsapp', 'facebook', 'qr', 'direct', 'walk-in']).default('direct'),
});

const logVisitInput = z.object({
  passId: z.string().min(1),
  service: z.string().trim().min(1),
});

const markPaidInput = z.object({
  passId: z.string().min(1),
});

// 1. claimPass (Callable with App Check enforcement + Firestore transaction)
export const claimPass = onCall({ enforceAppCheck: true }, async (request) => {
  const parsed = claimPassInput.safeParse(request.data);
  if (!parsed.success) {
    throw new HttpsError('invalid-argument', parsed.error.issues[0]?.message || 'Invalid input');
  }

  const { tenantId, couponId, name, mobile, email, paymentMethod, source } = parsed.data;
  const couponRef = db.collection('coupons').doc(couponId);

  return db.runTransaction(async (tx) => {
    const couponSnap = await tx.get(couponRef);
    if (!couponSnap.exists) {
      throw new HttpsError('not-found', 'Coupon offer not found');
    }
    const coupon = couponSnap.data()!;
    if (coupon.tenantId !== tenantId || coupon.status !== 'active') {
      throw new HttpsError('failed-precondition', 'Offer is not currently active');
    }

    const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    if (todayIST > coupon.validTo) {
      throw new HttpsError('failed-precondition', 'Offer has expired');
    }

    const passesQuery = db
      .collection('passes')
      .where('tenantId', '==', tenantId)
      .where('couponId', '==', couponId);
    const passesSnap = await tx.get(passesQuery);
    const validPasses = passesSnap.docs
      .map((d) => d.data())
      .filter((p) => p.status !== 'cancelled' && p.paymentStatus !== 'failed');

    if (validPasses.length >= coupon.totalLimit) {
      throw new HttpsError('resource-exhausted', 'Sorry, this offer is sold out');
    }

    const customerPasses = validPasses.filter((p) => p.mobile === mobile);
    if (customerPasses.length >= coupon.perCustomerLimit) {
      throw new HttpsError(
        'resource-exhausted',
        `You have reached the limit of ${coupon.perCustomerLimit} use(s) for this offer`
      );
    }

    const amount =
      coupon.discountType === 'percent'
        ? Math.round(coupon.price * (1 - coupon.discountValue / 100))
        : coupon.discountType === 'flat'
        ? Math.max(0, coupon.price - coupon.discountValue)
        : coupon.price;

    const passRef = db.collection('passes').doc();
    const token = crypto.randomBytes(16).toString('hex');
    const code = `TM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

    const passDoc = {
      id: passRef.id,
      tenantId,
      couponId,
      customerId: `${tenantId}_${mobile}`,
      name,
      mobile,
      email,
      source,
      mode: 'online',
      paymentMethod,
      paymentStatus: 'pending',
      amount,
      status: 'pending',
      token,
      code,
      validFrom: coupon.validFrom,
      validTo: coupon.validTo,
      createdAt: new Date().toISOString(),
    };

    tx.set(passRef, passDoc);
    return passDoc;
  });
});

// 2. createRazorpayOrder (Callable with App Check enforcement)
export const createRazorpayOrder = onCall({ enforceAppCheck: true }, async (request) => {
  const { passId } = z.object({ passId: z.string().min(1) }).parse(request.data);
  const passRef = db.collection('passes').doc(passId);
  const passSnap = await passRef.get();
  if (!passSnap.exists) {
    throw new HttpsError('not-found', 'Pass not found');
  }
  const pass = passSnap.data()!;
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';

  const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: pass.amount * 100,
      currency: 'INR',
      receipt: passId,
    }),
  });

  if (!response.ok) {
    throw new HttpsError('internal', 'Failed to create Razorpay order');
  }
  const order = (await response.json()) as { id: string; amount: number; currency: string };
  await passRef.update({ razorpayOrderId: order.id });
  return order;
});

// 3. razorpayWebhook (HTTP Webhook verifying X-Razorpay-Signature)
export const razorpayWebhook = onRequest(async (req, res) => {
  if (req.method !== 'POST') {
    res.status(405).send('Method Not Allowed');
    return;
  }
  const signature = req.headers['x-razorpay-signature'] as string | undefined;
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  if (!signature || !webhookSecret) {
    res.status(400).send('Missing webhook signature');
    return;
  }

  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(req.rawBody)
    .digest('hex');

  if (
    signature.length !== expected.length ||
    !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  ) {
    res.status(400).send('Invalid signature');
    return;
  }

  const event = req.body;
  if (event.event === 'payment.captured') {
    const payment = event.payload.payment.entity;
    const orderId = payment.order_id;
    const snap = await db.collection('passes').where('razorpayOrderId', '==', orderId).limit(1).get();
    if (!snap.empty) {
      await snap.docs[0].ref.update({
        paymentStatus: 'paid',
        status: 'active',
        razorpayPaymentId: payment.id,
      });
    }
  }
  res.status(200).json({ received: true });
});

// 4. getVoucher (Validates passId + token so public never queries passes directly)
export const getVoucher = onCall({ enforceAppCheck: true }, async (request) => {
  const { passId, token } = z
    .object({ passId: z.string().min(1), token: z.string().min(8) })
    .parse(request.data);
  const passSnap = await db.collection('passes').doc(passId).get();
  if (!passSnap.exists) {
    throw new HttpsError('not-found', 'Pass not found');
  }
  const pass = passSnap.data()!;
  const a = Buffer.from(token);
  const b = Buffer.from(pass.token);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    throw new HttpsError('permission-denied', 'Invalid voucher token');
  }
  const visitsSnap = await db
    .collection('visits')
    .where('passId', '==', passId)
    .orderBy('createdAt', 'desc')
    .get();
  return {
    pass,
    visits: visitsSnap.docs.map((d) => d.data()),
  };
});

// 5. logVisit (Authenticated tenant owner/staff logs a shop visit)
export const logVisit = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required');
  }
  const { passId, service } = logVisitInput.parse(request.data);
  const userSnap = await db.collection('users').doc(request.auth.uid).get();
  if (!userSnap.exists) {
    throw new HttpsError('permission-denied', 'User profile not found');
  }
  const user = userSnap.data()!;
  const passRef = db.collection('passes').doc(passId);

  return db.runTransaction(async (tx) => {
    const passSnap = await tx.get(passRef);
    if (!passSnap.exists) {
      throw new HttpsError('not-found', 'Pass not found');
    }
    const pass = passSnap.data()!;
    if (pass.tenantId !== user.tenantId) {
      throw new HttpsError('permission-denied', 'Cross-tenant access denied');
    }
    if (pass.paymentStatus !== 'paid' || pass.status !== 'active') {
      throw new HttpsError('failed-precondition', 'Pass is not paid or active');
    }
    const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    if (todayIST > pass.validTo) {
      throw new HttpsError('failed-precondition', 'Pass has expired');
    }

    const visitRef = db.collection('visits').doc();
    const visitData = {
      id: visitRef.id,
      tenantId: pass.tenantId,
      passId,
      customerId: pass.customerId,
      service,
      loggedBy: request.auth!.uid,
      createdAt: new Date().toISOString(),
    };
    tx.set(visitRef, visitData);
    return visitData;
  });
});

// 6. markPassPaid (Authenticated tenant owner/staff marks pay-at-store pass as paid)
export const markPassPaid = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Authentication required');
  }
  const { passId } = markPaidInput.parse(request.data);
  const userSnap = await db.collection('users').doc(request.auth.uid).get();
  const user = userSnap.data();
  if (!user) throw new HttpsError('permission-denied', 'Unauthorized');

  const passRef = db.collection('passes').doc(passId);
  const passSnap = await passRef.get();
  if (!passSnap.exists || passSnap.data()!.tenantId !== user.tenantId) {
    throw new HttpsError('not-found', 'Pass not found');
  }
  await passRef.update({ paymentStatus: 'paid', status: 'active' });
  return { ok: true };
});

// 7. Firestore Triggers to maintain `customers` and `stats`
export const onPassCreated = onDocumentCreated('passes/{passId}', async (event) => {
  const pass = event.data?.data();
  if (!pass) return;
  const month = pass.createdAt.slice(0, 7);
  const statRef = db.collection('stats').doc(`${pass.tenantId}_${month}`);
  const custRef = db.collection('customers').doc(`${pass.tenantId}_${pass.mobile}`);

  await db.runTransaction(async (tx) => {
    tx.set(
      custRef,
      {
        tenantId: pass.tenantId,
        name: pass.name,
        mobile: pass.mobile,
        email: pass.email,
        passCount: admin.firestore.FieldValue.increment(1),
        totalSpent: admin.firestore.FieldValue.increment(pass.paymentStatus === 'paid' ? pass.amount : 0),
        lastVisit: pass.createdAt,
      },
      { merge: true }
    );
    tx.set(
      statRef,
      {
        tenantId: pass.tenantId,
        month,
        passes: admin.firestore.FieldValue.increment(1),
        revenue: admin.firestore.FieldValue.increment(pass.paymentStatus === 'paid' ? pass.amount : 0),
        onlinePasses: admin.firestore.FieldValue.increment(pass.mode === 'online' ? 1 : 0),
        offlinePasses: admin.firestore.FieldValue.increment(pass.mode === 'offline' ? 1 : 0),
        [`bySource.${pass.source}`]: admin.firestore.FieldValue.increment(1),
      },
      { merge: true }
    );
  });
});

export const onPassUpdated = onDocumentUpdated('passes/{passId}', async (event) => {
  const before = event.data?.before.data();
  const after = event.data?.after.data();
  if (!before || !after) return;

  if (before.paymentStatus !== 'paid' && after.paymentStatus === 'paid') {
    const month = after.createdAt.slice(0, 7);
    const statRef = db.collection('stats').doc(`${after.tenantId}_${month}`);
    const custRef = db.collection('customers').doc(`${after.tenantId}_${after.mobile}`);
    await Promise.all([
      custRef.set({ totalSpent: admin.firestore.FieldValue.increment(after.amount) }, { merge: true }),
      statRef.set({ revenue: admin.firestore.FieldValue.increment(after.amount) }, { merge: true }),
    ]);
  }
});

export const onVisitCreated = onDocumentCreated('visits/{visitId}', async (event) => {
  const visit = event.data?.data();
  if (!visit) return;
  const month = visit.createdAt.slice(0, 7);
  const statRef = db.collection('stats').doc(`${visit.tenantId}_${month}`);
  const custRef = db.collection('customers').doc(visit.customerId);

  await Promise.all([
    custRef.set(
      {
        visitCount: admin.firestore.FieldValue.increment(1),
        lastVisit: visit.createdAt,
      },
      { merge: true }
    ),
    statRef.set(
      {
        tenantId: visit.tenantId,
        month,
        visits: admin.firestore.FieldValue.increment(1),
        [`byService.${visit.service}`]: admin.firestore.FieldValue.increment(1),
      },
      { merge: true }
    ),
  ]);
});

// 8. Scheduled daily function to expire passes
export const expirePasses = onSchedule('every day 00:05', async () => {
  const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const snap = await db
    .collection('passes')
    .where('status', '==', 'active')
    .where('validTo', '<', todayIST)
    .get();
  const batch = db.batch();
  snap.docs.forEach((doc) => batch.update(doc.ref, { status: 'expired' }));
  await batch.commit();
});

// 9. ogMeta function for social crawlers hitting /o/:tenantSlug/:couponSlug
export const ogMeta = onRequest(async (req, res) => {
  const parts = req.path.split('/').filter(Boolean);
  const tenantSlug = parts[1] || '';
  const couponSlug = parts[2] || '';

  const tenantSnap = await db.collection('tenants').where('slug', '==', tenantSlug).limit(1).get();
  const tenant = tenantSnap.empty ? null : tenantSnap.docs[0].data();

  let title = 'CouponPass – Official Offer';
  let description = 'Claim your digital pass and save on every visit.';
  let ogImage = '';

  if (tenant) {
    const couponSnap = await db
      .collection('coupons')
      .where('tenantId', '==', tenantSnap.docs[0].id)
      .where('slug', '==', couponSlug)
      .limit(1)
      .get();
    if (!couponSnap.empty) {
      const coupon = couponSnap.docs[0].data();
      title = coupon.seo?.title || `${tenant.brandName} – ${coupon.title}`;
      description = coupon.seo?.description || coupon.description;
      ogImage = coupon.seo?.ogImage || tenant.bannerUrl || '';
    }
  }

  res.set('Cache-Control', 'public, max-age=300, s-maxage=600');
  res.status(200).send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <meta name="description" content="${description}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:image" content="${ogImage}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${title}" />
  <meta name="twitter:description" content="${description}" />
  <meta name="twitter:image" content="${ogImage}" />
</head>
<body>
  <div id="root"></div>
  <script type="module" src="/src/main.tsx"></script>
</body>
</html>`);
});
