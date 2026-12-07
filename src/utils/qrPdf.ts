import QRCode from 'qrcode';
import {jsPDF} from 'jspdf';
import type {Coupon, Tenant} from '../types/models';
import {calculateFinalPrice, formatDateIST, formatINR} from '../types/models';

export async function generateQrDataUrl(text: string, width = 320): Promise<string> {
  return QRCode.toDataURL(text, {
    width,
    margin: 2,
    color: {
      dark: '#0a0a0a',
      light: '#ffffff',
    },
  });
}

export async function generateQrSvgString(text: string): Promise<string> {
  return QRCode.toString(text, {
    type: 'svg',
    margin: 1,
    color: {
      dark: '#0a0a0a',
      light: '#ffffff',
    },
  });
}

export async function downloadQrPng(text: string, filename: string): Promise<void> {
  const dataUrl = await generateQrDataUrl(text, 600);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadCouponPosterPdf(
  tenant: Tenant,
  coupon: Coupon,
  offerUrl: string
): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const finalPrice = calculateFinalPrice(coupon);

  // Dark background
  doc.setFillColor(10, 10, 10);
  doc.rect(0, 0, 210, 297, 'F');

  // Top yellow accent bar
  doc.setFillColor(255, 214, 10);
  doc.rect(0, 0, 210, 14, 'F');

  // Red badge header
  doc.setFillColor(225, 29, 29);
  doc.roundedRect(20, 24, 170, 14, 3, 3, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('VALID FOR 1 YEAR · UNLIMITED TIMES', 105, 33, {align: 'center'});

  // Brand Name
  doc.setTextColor(255, 214, 10);
  doc.setFontSize(26);
  doc.text(tenant.brandName.toUpperCase(), 105, 54, {align: 'center'});

  doc.setTextColor(180, 180, 180);
  doc.setFontSize(12);
  doc.text(tenant.subtitle.toUpperCase(), 105, 62, {align: 'center'});

  // Offer Title & Price
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(24);
  doc.text(coupon.title.toUpperCase(), 105, 78, {align: 'center'});

  doc.setTextColor(255, 214, 10);
  doc.setFontSize(34);
  doc.text(`ONLY ${formatINR(finalPrice).replace('₹', 'RS. ')}`, 105, 93, {align: 'center'});

  // Services Box
  doc.setDrawColor(50, 50, 50);
  doc.setFillColor(20, 20, 20);
  doc.roundedRect(20, 102, 170, 52, 4, 4, 'FD');

  doc.setTextColor(255, 214, 10);
  doc.setFontSize(13);
  doc.text('INCLUDED SERVICES (UNLIMITED FOR 1 YEAR):', 105, 112, {align: 'center'});

  doc.setTextColor(240, 240, 240);
  doc.setFontSize(11);
  const serviceNames = tenant.services.map((s, idx) => `${idx + 1}. ${s.name}`).join('   •   ');
  const splitServices = doc.splitTextToSize(serviceNames, 150);
  doc.text(splitServices, 105, 123, {align: 'center'});

  doc.setTextColor(170, 170, 170);
  doc.setFontSize(10);
  doc.text(
    `Validity: ${formatDateIST(coupon.validFrom)} to ${formatDateIST(coupon.validTo)}`,
    105,
    146,
    {align: 'center'}
  );

  // QR Code Box
  const qrDataUrl = await generateQrDataUrl(offerUrl, 600);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(65, 162, 80, 80, 4, 4, 'F');
  doc.addImage(qrDataUrl, 'PNG', 70, 167, 70, 70);

  doc.setTextColor(255, 214, 10);
  doc.setFontSize(14);
  doc.text('SCAN QR WITH PHONE CAMERA TO CLAIM PASS', 105, 252, {align: 'center'});

  // Footer contact info
  doc.setTextColor(200, 200, 200);
  doc.setFontSize(10);
  doc.text(tenant.address, 105, 266, {align: 'center'});
  doc.text(`Call: ${tenant.phones.join(' / ')}`, 105, 273, {align: 'center'});

  doc.setTextColor(120, 120, 120);
  doc.setFontSize(8);
  doc.text(offerUrl, 105, 285, {align: 'center'});

  doc.save(`${tenant.slug}-${coupon.slug}-poster.pdf`);
}
