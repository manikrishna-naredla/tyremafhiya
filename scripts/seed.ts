import { createInitialSeedDatabase, saveDb } from '../src/server/db.js';

const args = process.argv.slice(2);
const includeDemo = args.includes('--demo');

console.log(`Seeding CouponPass database (${includeDemo ? 'DEMO mode with sample passes & visits' : 'PRODUCTION mode - zero fake customers'})...`);

const db = createInitialSeedDatabase(includeDemo);
saveDb(db);

console.log('Seed completed successfully!');
console.log(`- Tenants: ${db.tenants.length} (${db.tenants.map((t) => t.brandName).join(', ')})`);
console.log(`- Coupons: ${db.coupons.length} (${db.coupons.map((c) => c.title).join(', ')})`);
console.log(`- Users: ${db.users.length} (${db.users.map((u) => `${u.email} [${u.role}]`).join(', ')})`);
console.log(`- Passes: ${db.passes.length}`);
console.log(`- Customers: ${db.customers.length}`);
console.log(`- Shop Visits: ${db.visits.length}`);
console.log('\nExtracted images from customer.html ready for Cloudinary upload:');
console.log('  1. public/extracted-assets/banner.jpg');
console.log('  2. public/extracted-assets/hero-car.jpg');
console.log('  3. public/extracted-assets/tyres-visit-us.jpg');
console.log('  4. public/extracted-assets/service-1-wheel-balancing.jpg');
console.log('  5. public/extracted-assets/service-2-wheel-alignment.jpg');
console.log('  6. public/extracted-assets/service-3-nitrogen-air.jpg');
console.log('  7. public/extracted-assets/service-4-tyre-change.jpg');
console.log('  8. public/extracted-assets/service-5-tyre-puncture.jpg');
