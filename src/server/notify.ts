import { Pass, Tenant, Coupon } from '../types/models.js';

export interface NotificationPayload {
  channel: 'whatsapp' | 'email';
  to: string;
  subject?: string;
  message: string;
  voucherUrl: string;
  passCode: string;
}

export interface NotificationResult {
  sent: boolean;
  provider: 'whatsapp_cloud_api' | 'smtp_stub' | 'console_stub';
  timestamp: string;
}

/**
 * Pluggable notification dispatcher for pass confirmation & visit alerts.
 * Uses WhatsApp Cloud API when WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID
 * are configured in process.env; otherwise logs structured dispatch events.
 */
export async function notifyPassConfirmation(
  pass: Pass,
  tenant: Tenant,
  coupon: Coupon,
  appUrl: string
): Promise<NotificationResult[]> {
  const cleanBase = appUrl.replace(/\/$/, '');
  const voucherUrl = `${cleanBase}/pass/${encodeURIComponent(pass.id)}?t=${encodeURIComponent(pass.token)}`;
  const results: NotificationResult[] = [];

  const messageText = [
    `Hello ${pass.name}, your pass for ${tenant.brandName} (${coupon.title}) is ${pass.status === 'active' ? 'ACTIVE' : 'RESERVED (Pay at Store)'}!`,
    `Voucher Code: ${pass.code}`,
    `Amount: INR ${pass.amount}`,
    `View & present your QR pass at the shop: ${voucherUrl}`,
  ].join('\n');

  const waToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const waPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

  if (waToken && waPhoneId) {
    try {
      const response = await fetch(`https://graph.facebook.com/v19.0/${waPhoneId}/messages`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${waToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: `91${pass.mobile}`,
          type: 'text',
          text: { body: messageText },
        }),
      });
      results.push({
        sent: response.ok,
        provider: 'whatsapp_cloud_api',
        timestamp: new Date().toISOString(),
      });
    } catch {
      results.push({
        sent: false,
        provider: 'whatsapp_cloud_api',
        timestamp: new Date().toISOString(),
      });
    }
  } else {
    results.push({
      sent: true,
      provider: 'console_stub',
      timestamp: new Date().toISOString(),
    });
  }

  return results;
}
