# MASTER PROMPT: CouponPass, multi-tenant coupon and pass platform (production build)

## 0. Your role and goal
You are a senior full-stack engineer and product designer. I have attached two working prototype files:
- `customer.html` = public offer page (what end customers see)
- `admin.html` = business owner dashboard

These two files are the **single source of truth for UI, UX, copy, layout, colors, fonts, icons and business logic**. Rebuild them as a **production-grade, multi-tenant web app** that keeps the same look and feel and replaces all demo/LocalStorage/seeded data with real backend logic. Do not redesign. Do not ask me questions; make sensible decisions and state them at the end.

Read both files fully first. Extract: design tokens, components, copy, flows, validations, calculations (pricing, limits, repeat-customer logic) and reproduce them.

## 1. Product summary
Businesses (tenants) create coupons/passes. Each coupon gets a shareable URL and QR code (tracked by source: instagram, whatsapp, facebook, qr/poster, direct). Customer opens the link, sees a professional branded offer page, fills a form (name, mobile, email, payment) and gets a pass with a voucher QR. Every time the customer visits the shop, staff scan the QR (or search by mobile) and log a visit with the service done. The owner sees users, bookings, online vs offline, revenue, shop visits and repeat customers.

**First tenant (seed data): Tyre Mafia Siddipet** (Manikanta Wheels)
- Offer: "New Year Special Offer", all services at **₹999**, valid **1 year, unlimited times**, from 01/02/2027 to 01/02/2028
- Services: Wheel Balancing, Wheel Alignment, Nitrogen Air, Tyre Change, Tyre Puncture
- Tagline points: Safe Drive, Better Performance, Longer Tyre Life
- Phones: 7729026218, 8886452676
- Address: Housing Board to Vishal Mart Route, Hyderabad Road, Siddipet - 502 103
- Brand: black (#0a0a0a), yellow (#ffd60a), red (#e11d1d); fonts Barlow Condensed (headings) + Poppins (body)

The app must be **white-label**: brand name, colors, logo, hero image, banner, services (with images), contact info, terms and FAQ all come from the tenant/coupon data, not hardcoded.

## 2. Tech stack (fixed)
- React 18 + Vite + TypeScript, React Router, Tailwind CSS, React Hook Form + Zod, TanStack Query, Recharts, lucide-react (SVG icons only, **no emojis anywhere**), `qrcode` (generate), `html5-qrcode` (scan), react-helmet-async
- Firebase: Authentication, Firestore, Cloud Functions (Node 20, TypeScript), Hosting, App Check
- Cloudinary: all image uploads and delivery (use `f_auto,q_auto,w_*` transforms, responsive `srcset`)
- Razorpay: UPI, cards, net banking (orders created server-side, signature verified server-side)
- PWA (installable, offline shell) so staff can use it like an app on phones

## 3. Routes
Public:
- `/o/:tenantSlug/:couponSlug` offer page (reads `?src=`), with claim form
- `/pass/:passId?t=:token` voucher page (QR, details, visit history, share on WhatsApp)
Admin (auth required):
- `/admin/login`
- `/admin` dashboard
- `/admin/coupons`, `/admin/coupons/new`, `/admin/coupons/:id`
- `/admin/customers`
- `/admin/bookings`
- `/admin/visits` (scan or search, log visit)
- `/admin/settings` (brand, logo/hero/banner, services, contact, staff)
- 404 and error pages

## 4. Firestore data model (all docs carry `tenantId`)
- `tenants/{tenantId}`: slug, brandName, tagline, logoUrl, bannerUrl, heroUrl, colors {primary, accent, bg}, phones[], address, mapsUrl, instagram, services[] {name, imageUrl, description}, createdAt
- `users/{uid}`: tenantId, role (`owner` | `staff`), name, email/phone
- `coupons/{id}`: tenantId, slug, title, description, price, discountType (`none`|`percent`|`flat`), discountValue, validFrom, validTo, totalLimit, perCustomerLimit, termsList[], faq[], includedServices[], status (`draft`|`active`|`paused`|`expired`), seo {title, description, ogImage}, createdAt
- `passes/{id}`: tenantId, couponId, customerId, name, mobile, email, source, mode (`online`|`offline`), paymentMethod, paymentStatus (`pending`|`paid`|`failed`|`refunded`), amount, razorpayOrderId, razorpayPaymentId, status (`pending`|`active`|`expired`|`cancelled`), token (random, for QR), code (short voucher code), createdAt
- `customers/{tenantId_mobile}`: name, mobile, email, firstSeen, passCount, visitCount, totalSpent, lastVisit
- `visits/{id}`: tenantId, passId, customerId, service, loggedBy (uid), createdAt
- `events/{id}`: tenantId, couponId, type (`view`|`claim_start`), source, createdAt (views deduped per session)
- `stats/{tenantId_YYYY-MM}`: views, passes, revenue, onlinePasses, offlinePasses, visits, bySource{}, byService{} (updated by Cloud Function triggers so dashboard reads are cheap)

Provide `firestore.rules` and `firestore.indexes.json`. Rules: users can only read/write documents of their own `tenantId`; staff cannot edit coupons/settings; public can read only active coupons and tenant public fields; public can never read passes/customers/visits (voucher page uses a Cloud Function that validates `passId + token`). All writes that affect money or counts go through Cloud Functions, not directly from the client.

## 5. Customer side: features and logic
1. Offer page is data-driven and matches `customer.html`: top banner image, sticky nav, hero (title, price, validity dates, trust chips, CTA buttons: Claim offer, Call now), services grid with real images, reviews, how it works, terms and FAQ accordions, claim form, "Visit us" (phones as `tel:` links, address, Get directions), footer, mobile sticky bottom CTA.
2. Hide strike-through price and OFF badge when discount is none. Show "Only N passes left" from live count.
3. Form: full name (min 2), Indian mobile `^[6-9]\d{9}$`, email, payment method (UPI, Card, Net Banking, Pay at store). Inline errors, disabled button while submitting, prevent double submit.
4. Server-side rules (Cloud Function, in a Firestore transaction): coupon active and within validity dates, total limit not exceeded, per-customer limit by mobile not exceeded, otherwise return a friendly error. Never trust client checks.
5. Online payment: create Razorpay order (function) then Razorpay Checkout then webhook verifies signature then marks pass `paid` and `active`. Handle failure, cancel and retry. "Pay at store": pass is `pending` until admin marks it paid.
6. On success: show voucher with QR (encodes `passId.token`), voucher code, "Save/Share on WhatsApp", link to the voucher page. Send confirmation message/email through a pluggable `notify()` function (stub now, ready for WhatsApp Cloud API / email later).
7. Track `src` from the URL and store it on the pass. Record page views (once per session per coupon).
8. Languages: English default with a Telugu toggle (i18n files, easy to extend).

## 6. Admin side: features and logic
1. Auth: email + password (and phone OTP optional), protected routes, role based UI (owner vs staff), session persistence, logout.
2. Dashboard (same layout as `admin.html`): date range (30 / 90 / 365 days), KPI cards (page views, passes sold, revenue, conversion %, unique customers, shop visits, repeat customers), bookings per month chart, online vs offline, source breakdown, most used services, top returning customers table. Data from `stats` docs plus small queries.
3. Coupons: create/edit/pause/duplicate/delete with validation; per coupon stats; **share links per source** with copy buttons; QR code (download as PNG and print-ready PDF poster); live preview of the customer page; slug auto-generated and unique per tenant.
4. Customers: searchable, paginated table (name, mobile, email, passes, shop visits, spent, last visit, New/Repeat badge), customer detail drawer with pass and visit history, **export CSV**.
5. Bookings: filters (online/offline, status, coupon, date range, source), mark pay-at-store as paid, cancel/refund flag, add **offline walk-in pass** form, export CSV.
6. **Visits**: scan the voucher QR with the camera (html5-qrcode) or search by mobile/code, show pass status (valid, expired, pending payment), choose service done, record visit, show "Visit #N" and history. Block expired or unpaid passes with clear messages.
7. Settings: brand name, colors, logo/banner/hero upload (Cloudinary), services list with images (add/edit/reorder), contact info, terms template, staff invites.
8. Business definitions: **Repeat customer = 2 or more shop visits** in the selected range. Revenue counts only `paid` passes. All dates in Asia/Kolkata, currency formatted as INR (en-IN).

## 7. Cloud Functions (TypeScript)
`claimPass`, `createRazorpayOrder`, `razorpayWebhook`, `getVoucher`, `logVisit`, `markPassPaid`, Firestore triggers to maintain `customers` and `stats`, scheduled daily function to expire passes, `ogMeta` (returns HTML with correct Open Graph/Twitter tags for crawlers hitting `/o/*`, wired through Hosting rewrites). Add input validation (Zod), rate limiting and App Check enforcement on public functions.

## 8. UI/UX fidelity
- Keep the exact visual language of the two files: customer page dark theme (black, yellow, red, Barlow Condensed + Poppins), admin light theme with red primary, same spacing, radius, cards, tables, badges and tabs.
- Replace all emoji with lucide SVG icons. Keep service photos as real images from Cloudinary.
- Every screen needs loading skeletons, empty states, error states, toasts and confirm dialogs for destructive actions.
- Mobile first: perfect from 320px to 1440px+, tap targets at least 44px, no horizontal scroll (tables scroll inside their container), safe-area aware sticky bars, dark/light friendly inputs.

## 9. SEO, performance, accessibility, security
- SEO: unique `<title>` and meta description per offer page, canonical URL, Open Graph and Twitter cards (image from Cloudinary), JSON-LD (`LocalBusiness` + `Offer`), single `<h1>`, semantic landmarks, `sitemap.xml` and `robots.txt` (admin routes `noindex`), clean slugs, descriptive image `alt`.
- Performance: route-level code splitting, lazy images, Cloudinary `f_auto,q_auto`, font preloading with `font-display: swap`, target Lighthouse 90+ on mobile for the offer page.
- Accessibility: WCAG AA contrast, labels linked to inputs, keyboard navigation, focus states, `aria-live` for form errors, reduced-motion support.
- Security: no secrets in client code, `.env` for all keys, Firestore rules tested, sanitize all user content, HTTPS only, App Check + reCAPTCHA on public forms, webhook signature verification, least-privilege roles.

## 10. Seed data
Create a seed script that adds the Tyre Mafia Siddipet tenant, its first coupon, 5 services (placeholders for Cloudinary image URLs that I will fill), and an owner user. Extract the images embedded in `customer.html` and tell me which files to upload to Cloudinary. Do not seed fake customers in production mode; offer an optional `--demo` flag.

## 11. Deliverables
1. Complete project with folder structure, every file's full code (no placeholders or "rest of code here")
2. `firestore.rules`, `firestore.indexes.json`, `firebase.json` (hosting rewrites), `functions/`
3. `.env.example` with all variables (Firebase, Cloudinary cloud name and upload preset, Razorpay key id; secrets only in Functions config)
4. `README.md`: setup (Firebase project, enable Blaze plan for Functions, Cloudinary preset, Razorpay test mode and webhook URL), run locally with emulators, deploy commands
5. A short test checklist and a list of assumptions you made

## 12. Build order (do all phases in one go, but structure the work this way)
- Phase 1: project setup, design tokens, shared components, Firebase init, Auth, Firestore rules, data model, seed script
- Phase 2: customer offer page, claim flow, Razorpay, voucher page, SEO and OG function
- Phase 3: admin dashboard, coupons, customers, bookings, visits scanner, settings, CSV export, stats triggers
- Phase 4: PWA, accessibility and performance pass, security review, README

## 13. Acceptance criteria
- [ ] Customer page visually matches `customer.html` on mobile and desktop
- [ ] Admin visually matches `admin.html`
- [ ] A new coupon created in admin immediately works at its public URL and QR
- [ ] Per-customer and total limits are enforced on the server
- [ ] Paid pass becomes active only after verified Razorpay webhook
- [ ] Scanning a voucher QR logs a visit and the repeat-customer numbers update
- [ ] Dashboard numbers match underlying data, CSV exports work
- [ ] No emoji, no hardcoded demo data, no console errors
- [ ] Lighthouse mobile 90+ (performance, accessibility, SEO) on the offer page
- [ ] Another tenant can be added with different branding without code changes
