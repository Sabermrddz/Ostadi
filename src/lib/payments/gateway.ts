/**
 * Payment gateway abstraction.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 *  FUTURE INTEGRATION POINT — Algerian payment gateway (Chargily Pay / SATIM)
 * ─────────────────────────────────────────────────────────────────────────────
 * Nothing in the product calls a payment provider directly. Subscription
 * upgrades go through `getPaymentGateway()`, so wiring a real gateway means
 * writing ONE new class here and flipping PAYMENT_PROVIDER in the environment.
 *
 * What a real implementation must do:
 *   1. createCheckout()  → POST /api/v2/checkouts on Chargily with amount in
 *                          DZD (integer), success_url, failure_url and a
 *                          `metadata.subscription_id`; return the redirect URL.
 *   2. verifyWebhook()   → validate the `signature` header (HMAC-SHA256 of the
 *                          raw body with CHARGILY_WEBHOOK_SECRET).
 *   3. On `checkout.paid`, the webhook route calls
 *      `applyPlanChange({ teacherId, plan, provider: 'chargily', providerRef })`
 *      from src/lib/services/subscriptions.ts — the exact same function the
 *      admin panel uses today. No other code changes.
 *
 * Amounts are always integers in DZD. No other currency is ever supported.
 */

export type PlanTier = "free" | "basic" | "pro";

/** Yearly prices in DZD. Single source of truth for the pricing page too. */
export const PLAN_PRICES_DZD: Record<PlanTier, number> = {
  free: 0,
  basic: 4900,
  pro: 9900,
};

export interface CheckoutRequest {
  teacherId: string;
  subscriptionId: string;
  plan: PlanTier;
  amountDzd: number;
  successUrl: string;
  failureUrl: string;
  customer: { name: string; email: string; phone?: string | null };
}

export interface CheckoutResult {
  /** URL to redirect the teacher to, or null when the provider is manual. */
  redirectUrl: string | null;
  providerRef: string | null;
  status: "created" | "manual_pending";
}

export interface WebhookEvent {
  type: string;
  providerRef: string;
  subscriptionId: string | null;
  plan: PlanTier | null;
  paid: boolean;
}

export interface PaymentGateway {
  readonly id: string;
  createCheckout(req: CheckoutRequest): Promise<CheckoutResult>;
  verifyWebhook(rawBody: string, signature: string | null): Promise<WebhookEvent | null>;
}

/**
 * Current implementation: no money moves. An upgrade request is recorded and
 * an administrator activates the plan by hand from /admin.
 */
class ManualGateway implements PaymentGateway {
  readonly id = "manual";

  async createCheckout(req: CheckoutRequest): Promise<CheckoutResult> {
    return {
      redirectUrl: null,
      providerRef: `manual:${req.subscriptionId}:${req.plan}`,
      status: "manual_pending",
    };
  }

  async verifyWebhook(): Promise<WebhookEvent | null> {
    return null;
  }
}

/**
 * Skeleton kept deliberately un-wired. Fill the two marked spots when the
 * Chargily account is ready; the rest of the application already speaks this
 * interface.
 */
class ChargilyGateway implements PaymentGateway {
  readonly id = "chargily";

  constructor(private apiKey: string, private webhookSecret: string) {}

  async createCheckout(_req: CheckoutRequest): Promise<CheckoutResult> {
    // TODO(payments): POST https://pay.chargily.net/api/v2/checkouts
    throw new Error("CHARGILY_NOT_IMPLEMENTED");
  }

  async verifyWebhook(_rawBody: string, _signature: string | null): Promise<WebhookEvent | null> {
    // TODO(payments): HMAC-SHA256 compare against this.webhookSecret
    throw new Error("CHARGILY_NOT_IMPLEMENTED");
  }
}

export function getPaymentGateway(): PaymentGateway {
  const provider = process.env.PAYMENT_PROVIDER ?? "manual";
  if (provider === "chargily") {
    return new ChargilyGateway(
      process.env.CHARGILY_API_KEY ?? "",
      process.env.CHARGILY_WEBHOOK_SECRET ?? "",
    );
  }
  return new ManualGateway();
}
