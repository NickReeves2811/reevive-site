// Receives Stripe events at /api/stripe-webhook and records paid preorders.
// Verifies Stripe's signature before trusting any event.
//
// Required Netlify environment variable:
//   STRIPE_WEBHOOK_SECRET   signing secret (whsec_...) from Stripe → Developers → Webhooks

import crypto from "node:crypto";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const payload = await req.text();
  const signature = req.headers.get("stripe-signature") || "";

  if (!secret || !verifySignature(payload, signature, secret)) {
    console.warn("Webhook signature verification failed.");
    return new Response("Invalid signature", { status: 400 });
  }

  const event = JSON.parse(payload);

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      // Only count it once money has actually been collected.
      if (session.payment_status !== "unpaid") {
        console.log(
          "PREORDER PAID",
          JSON.stringify({
            session: session.id,
            size: session.metadata?.size,
            email: session.customer_details?.email,
            amount: session.amount_total,
          })
        );
        // Next step when you're ready: add the order to a spreadsheet or
        // fulfillment tool here, or send your own confirmation email.
      }
      break;
    }
    case "checkout.session.async_payment_failed":
      console.log("PREORDER PAYMENT FAILED", event.data.object.id);
      break;
    default:
      break;
  }

  return new Response("ok", { status: 200 });
};

// Checks Stripe's "t=...,v1=..." signature header (HMAC-SHA256), with a
// 5-minute tolerance to block replayed events.
function verifySignature(payload, header, secret, toleranceSeconds = 300) {
  const pairs = header.split(",").map((part) => part.split("="));
  const timestamp = pairs.find(([k]) => k === "t")?.[1];
  const signatures = pairs.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!timestamp || signatures.length === 0) return false;

  const age = Math.abs(Date.now() / 1000 - Number(timestamp));
  if (!Number.isFinite(age) || age > toleranceSeconds) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${payload}`)
    .digest("hex");

  return signatures.some(
    (sig) =>
      sig.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))
  );
}

export const config = { path: "/api/stripe-webhook" };
