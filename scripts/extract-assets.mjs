import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

const htmlPath = path.resolve('public/assets/aistudio/customer__1__37cebd62.html');
const html = fs.readFileSync(htmlPath, 'utf8');

const match = html.match(/const A=(\{[\s\S]*?\});\s*function pub/);
if (!match) {
  throw new Error('Could not find const A in customer.html');
}

const A = JSON.parse(match[1]);
const outDir = path.resolve('public/extracted-assets');
fs.mkdirSync(outDir, { recursive: true });

function saveDataUri(dataUri, filename) {
  const base64 = dataUri.replace(/^data:image\/\w+;base64,/, '');
  const buf = Buffer.from(base64, 'base64');
  const fullPath = path.join(outDir, filename);
  fs.writeFileSync(fullPath, buf);
  console.log(`Extracted ${filename} (${buf.length} bytes)`);
}

saveDataUri(A.banner, 'banner.jpg');
saveDataUri(A.car, 'hero-car.jpg');
saveDataUri(A.tyres, 'tyres-visit-us.jpg');

const serviceNames = [
  'service-1-wheel-balancing.jpg',
  'service-2-wheel-alignment.jpg',
  'service-3-nitrogen-air.jpg',
  'service-4-tyre-change.jpg',
  'service-5-tyre-puncture.jpg',
];

A.s.forEach((uri, idx) => {
  saveDataUri(uri, serviceNames[idx] || `service-${idx + 1}.jpg`);
});

// Create clean brand SVG icon in public/icon.svg
const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  <rect width="512" height="512" rx="112" fill="#0a0a0a"/>
  <circle cx="256" cy="256" r="168" fill="none" stroke="#ffd60a" stroke-width="32"/>
  <circle cx="256" cy="256" r="64" fill="none" stroke="#e11d1d" stroke-width="28"/>
  <line x1="256" y1="88" x2="256" y2="192" stroke="#ffd60a" stroke-width="28" stroke-linecap="round"/>
  <line x1="256" y1="320" x2="256" y2="424" stroke="#ffd60a" stroke-width="28" stroke-linecap="round"/>
  <line x1="88" y1="256" x2="192" y2="256" stroke="#ffd60a" stroke-width="28" stroke-linecap="round"/>
  <line x1="320" y1="256" x2="424" y2="256" stroke="#ffd60a" stroke-width="28" stroke-linecap="round"/>
</svg>`;
fs.writeFileSync(path.resolve('public/icon.svg'), svgIcon);

// Generate valid PNG files (180x180, 192x192, 512x512) programmatically using raw RGBA + zlib
function createPng(size, isMaskable = false) {
  const width = size;
  const height = size;
  const rawData = Buffer.alloc(height * (1 + width * 4));

  const cx = width / 2;
  const cy = height / 2;
  const outerR = size * (isMaskable ? 0.31 : 0.36);
  const innerR = size * (isMaskable ? 0.12 : 0.14);
  const strokeW = size * 0.055;

  for (let y = 0; y < height; y++) {
    const rowStart = y * (1 + width * 4);
    rawData[rowStart] = 0; // filter type 0
    for (let x = 0; x < width; x++) {
      const px = rowStart + 1 + x * 4;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Background #0a0a0a
      let r = 10, g = 10, b = 10, a = 255;

      // Yellow wheel rim (#ffd60a)
      if (Math.abs(dist - outerR) <= strokeW / 2) {
        r = 255; g = 214; b = 10;
      }
      // Spokes (#ffd60a)
      else if (
        dist >= innerR &&
        dist <= outerR &&
        (Math.abs(dx) <= strokeW * 0.45 || Math.abs(dy) <= strokeW * 0.45)
      ) {
        r = 255; g = 214; b = 10;
      }
      // Red hub (#e11d1d)
      if (Math.abs(dist - innerR) <= strokeW * 0.45) {
        r = 225; g = 29; b = 29;
      }

      rawData[px] = r;
      rawData[px + 1] = g;
      rawData[px + 2] = b;
      rawData[px + 3] = a;
    }
  }

  const compressed = zlib.deflateSync(rawData);

  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0);
    const typeBuf = Buffer.from(type, 'ascii');
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([len, typeBuf, data, crcBuf]);
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.writeFileSync(path.resolve('public/apple-touch-icon.png'), createPng(180, false));
fs.writeFileSync(path.resolve('public/pwa-192x192.png'), createPng(192, false));
fs.writeFileSync(path.resolve('public/pwa-512x512.png'), createPng(512, false));
fs.writeFileSync(path.resolve('public/pwa-maskable-512x512.png'), createPng(512, true));
console.log('Generated PWA icons successfully.');
