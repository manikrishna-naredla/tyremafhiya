# CouponPass – Multi-Tenant Coupon & Pass Platform

**CouponPass** is a production-grade, multi-tenant web application that lets any local business (tyre shop, salon, gym, clinic, restaurant, car wash, retail store) create and share promotional coupons or annual passes, collect customer claims online or at the store, issue digital QR vouchers, log repeat shop visits, and view real-time marketing & retention analytics.

The platform is pre-configured with its first real production tenant:
- **Brand:** `Tyre Mafia Siddipet` (`Manikanta Wheels`), slug `tyre-mafia-siddipet`
- **Offer:** `New Year Special Offer` (`new-year-special-offer`) — **₹999** (Valid for 1 Year · Unlimited Times, `01 Feb 2027` to `01 Feb 2028`)
- **5 Included Services:** Wheel Balancing, Wheel Alignment, Nitrogen Air, Tyre Change, Tyre Puncture
- **Location:** `Housing Board to Vishal Mart Route, Hyderabad Road, Siddipet - 502 103.` (`7729026218` / `8886452676`)

---

## 1. Extracted Prototype Images & Cloudinary Upload Guide

All 8 base64 JPEG images embedded in `customer.html` have been automatically extracted by `scripts/extract-assets.mjs` into `/public/extracted-assets/`:

| Asset Role | Local File Path | Dimensions / Notes |
| :--- | :--- | :--- |
| Top Banner | `/public/extracted-assets/banner.jpg` | `Tyre Mafia Siddipet – Manikanta Wheels` promotional banner |
| Hero Car Image | `/public/extracted-assets/hero-car.jpg` | Sports car with performance alloy wheel |
| Visit Us Store Image | `/public/extracted-assets/tyres-visit-us.jpg` | Performance tyres display |
| Service 01 | `/public/extracted-assets/service-1-wheel-balancing.jpg` | Wheel Balancing |
| Service 02 | `/public/extracted-assets/service-2-wheel-alignment.jpg` | Wheel Alignment |
| Service 03 | `/public/extracted-assets/service-3-nitrogen-air.jpg` | Nitrogen Air |
| Service 04 | `/public/extracted-assets/service-4-tyre-change.jpg` | Tyre Change |
| Service 05 | `/public/extracted-assets/service-5-tyre-puncture.jpg` | Tyre Puncture |

### How to Upload to Cloudinary
1. Create a free account at [Cloudinary](https://cloudinary.com) and create an **Unsigned Upload Preset** in **Settings → Upload → Upload presets**.
2. Set `VITE_CLOUDINARY_CLOUD_NAME` and `VITE_CLOUDINARY_UPLOAD_PRESET` in `.env`.
3. Open `/admin/settings` and use the file upload buttons next to Top Banner, Hero Car Image, Visit Us Store Image, or any Service item. The app uploads directly to Cloudinary and automatically injects `f_auto,q_auto,w_*` responsive URL transformations and `srcset` attributes.

---

## 2. Environment Variables & Setup

Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

### Seeding Clean Production vs. Demo Data
- **Clean Production Seed (Default):** Seeds only the real `Tyre Mafia Siddipet` tenant and the real `₹999 New Year Special Offer` with **zero fake customers, passes, or visits**.
  ```bash
  npm run seed
  ```
- **Demo Mode (`--demo`):** Seeds 45 realistic passes across 6 months, 32 unique customers, and 96 shop visits to test charts and repeat customer tables.
  ```bash
  npm run seed:demo
  ```
  *(You can also toggle between Clean Production and Sample Demo Data directly inside the `/admin` dashboard header with one click.)*

---

## 3. Running Locally & Firebase Deliverables

### Full-Stack Express + Vite Server (Port 3000)
```bash
npm install
npm run dev
```

### Firebase Rules, Indexes & Cloud Functions Deliverables
The repository includes complete Firebase configuration deliverables ready for Firebase CLI deployment:
- `firestore.rules` — Tenant-isolated RBAC security rules (`isOwner`, `isStaff`, public read on active coupons).
- `firestore.indexes.json` — Composite indexes for `passes` (`status + createdAt`, `mobile + createdAt`), `visits`, and `customers`.
- `firebase.json` — Hosting, Firestore, Functions, and Emulators configuration.
- `functions/src/index.ts` — Cloud Functions (`claimPass`, `createWalkInPass`, `logVisit`, `markPassPaid`, `cancelPass`, `getPublicVoucher`, `trackCouponView`, `razorpayWebhook`, `onPassCreated`, `onVisitCreated`).

To run with Firebase Emulators or deploy to a Firebase project:
```bash
firebase emulators:start
# or deploy:
firebase deploy --only firestore:rules,firestore:indexes,functions,hosting
```

---

## 4. End-to-End Verification Checklist

1. **Public Offer Page (`/o/tyre-mafia-siddipet/new-year-special-offer`):**
   - Verify dark `#0a0a0a` background, `#ffd60a` primary accent, `#e11d1d` red pill & rotated hero badge, `Barlow Condensed` italic uppercase headings, all 8 extracted images, English/Telugu (`తెలుగు`) toggle, and JSON-LD structured data.
   - Verify `?src=instagram` or `?src=whatsapp` increments the coupon view counter once per browser session.
2. **Claiming a Pass & Razorpay Verification:**
   - Fill in Name + 10-digit Indian mobile (`6-9` prefix) and choose **Pay at store on first visit** or **Pay ₹999 online now**.
   - Verify unique voucher code (`TM-XXXX-XXXX`) and QR code are generated immediately, and `/pass/:passId?t=:token` opens the full digital voucher with visit history and WhatsApp share button.
3. **First-Run Admin Claim & Dashboard (`/admin`):**
   - Navigate to `/admin/login`. Claim the owner account with your chosen password (hashed via `scrypt` on the server; session token held in React memory).
   - Inspect `/admin` KPIs, `/admin/coupons` (tracked source links, QR SVG/PNG, print-ready A4 PDF poster), `/admin/customers` (search, drawer, CSV export), `/admin/bookings` (walk-in pass form, Mark Paid, Cancel, CSV export), `/admin/visits` (camera QR scanner + manual lookup, `Visit #N` confirmation), and `/admin/settings` (brand colors, Cloudinary upload, staff accounts, multi-tenant creation).

---

## 5. Architecture & Security Assumptions
- **No Hardcoded Credentials:** Admin access uses a First-Run Owner Claim flow (`POST /api/auth/setup`) when `ADMIN_PASSWORD` is unset, hashing passwords with salted `scrypt`.
- **In-Memory Session Tokens:** Bearer tokens are stored strictly in React state (`AuthContext`), never in `localStorage`.
- **Atomic Transactions:** Pass claims, walk-in bookings, and shop visit redemptions run inside serialized server-side transactions that prevent over-booking past `maxUses` and automatically recalculate customer and monthly statistics.
