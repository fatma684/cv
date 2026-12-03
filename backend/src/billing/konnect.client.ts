import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Konnect (Tunisia) payment gateway. Docs read 2026-12-01: docs.konnect.network
 * - POST {base}/payments/init-payment  (x-api-key) → { payUrl, paymentRef }; amount in millimes for TND
 * - GET  {base}/payments/:paymentRef    → { payment: { status: 'completed' | 'pending', amount, token, orderId } }
 * - Webhook: GET <our url>?payment_ref=…, unsigned, so we always re-check status with the API.
 */
export interface KonnectPayment {
  status: string;
  amount: number;
  token: string;
  orderId?: string;
}

@Injectable()
export class KonnectClient {
  private readonly base: string;
  private readonly apiKey: string;
  private readonly walletId: string;

  constructor(config: ConfigService) {
    this.base = config.get<string>('KONNECT_API_URL', 'https://api.sandbox.konnect.network/api/v2').replace(/\/$/, '');
    this.apiKey = config.get<string>('KONNECT_API_KEY', '').trim();
    this.walletId = config.get<string>('KONNECT_WALLET_ID', '').trim();
  }

  get configured() {
    return Boolean(this.apiKey && this.walletId);
  }

  async initPayment(p: {
    amountMillimes: number;
    orderId: string;
    description: string;
    webhook: string;
    email: string;
    firstName?: string;
    lastName?: string;
  }): Promise<{ payUrl: string; paymentRef: string }> {
    const body = {
      receiverWalletId: this.walletId,
      token: 'TND',
      amount: p.amountMillimes,
      type: 'immediate',
      description: p.description,
      acceptedPaymentMethods: ['wallet', 'bank_card', 'e-DINAR'],
      lifespan: 30,
      checkoutForm: false,
      addPaymentFeesToAmount: false,
      firstName: p.firstName,
      lastName: p.lastName,
      email: p.email,
      orderId: p.orderId,
      webhook: p.webhook,
    };
    const json = await this.call('POST', '/payments/init-payment', body);
    if (typeof json?.payUrl !== 'string' || typeof json?.paymentRef !== 'string') {
      throw new ServiceUnavailableException('Unexpected response from the payment provider');
    }
    return { payUrl: json.payUrl, paymentRef: json.paymentRef };
  }

  async getPayment(paymentRef: string): Promise<KonnectPayment> {
    const json = await this.call('GET', `/payments/${encodeURIComponent(paymentRef)}`);
    if (!json?.payment) throw new ServiceUnavailableException('Unexpected response from the payment provider');
    return json.payment as KonnectPayment;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- provider JSON, checked by callers
  private async call(method: 'GET' | 'POST', path: string, body?: unknown): Promise<any> {
    if (!this.configured) throw new ServiceUnavailableException('Online payments are not configured');
    const res = await fetch(`${this.base}${path}`, {
      method,
      headers: { 'x-api-key': this.apiKey, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) throw new ServiceUnavailableException(`Payment provider error (HTTP ${res.status})`);
    return res.json();
  }
}
