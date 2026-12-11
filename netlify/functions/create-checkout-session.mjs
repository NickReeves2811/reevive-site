// Creates a Stripe Checkout Session for the embedded checkout form.
// Runs as a Netlify Function at /api/create-checkout-session.
// No npm packages needed: it calls Stripe's API directly with fetch.
//
// Required Netlify environment variables (Site configuration → Environment variables):
//   STRIPE_SECRET_KEY   restricted key (rk_...) with write access to Checkout Sessions
//   STRIPE_LAUNCH_PRICE_S  Price ID for size S (price_...)
//   STRIPE_LAUNCH_PRICE_M  Price ID for size M
//   STRIPE_LAUNCH_PRICE_L  Price ID for size L
//   (STRIPE_PRICE_S / _M / _L are also accepted as a fallback.)

const STRIPE_API_VERSION = "2026-03-25.dahlia";

export default async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  const secretKey = process.env.STRIPE_SECRET_KEY;
  // Launch-price variables take priority; the original names still work as a fallback.
  const prices = {
    S: process.env.STRIPE_LAUNCH_PRICE_S || process.env.STRIPE_PRICE_S,
    M: process.env.STRIPE_LAUNCH_PRICE_M || process.env.STRIPE_PRICE_M,
    L: process.env.STRIPE_LAUNCH_PRICE_L || process.env.STRIPE_PRICE_L,
  };

  let size;
  try {
    ({ size } = await req.json());
  } catch {
    size = undefined;
  }

  const price = prices[size];
  if (!secretKey || !price) {
    return Response.json(
      { error: "Checkout isn't set up for that size yet. Please try again soon." },
      { status: 400 }
    );
  }

  // Netlify sets URL to the site's main address (your custom domain once connected).
  const site = process.env.URL || new URL(req.url).origin;

  const params = new URLSearchParams({
    // Configured in Checkout Studio (fixed_by_ui)
    ui_mode: "form",
    billing_address_collection: "auto",
    "phone_number_collection[enabled]": "false",
    "automatic_tax[enabled]": "false",
    submit_type: "auto",
    integration_identifier: "custom_embedded_web_0001",

    // One-time payment for a physical product
    mode: "payment",
    return_url: `${site}/thanks.html?session_id={CHECKOUT_SESSION_ID}`,
    "line_items[0][price]": price,
    "line_items[0][quantity]": "1",

    // Physical product: collect a US shipping address and offer free shipping
    "shipping_address_collection[allowed_countries][0]": "US",
    "shipping_options[0][shipping_rate_data][type]": "fixed_amount",
    "shipping_options[0][shipping_rate_data][fixed_amount][amount]": "0",
    "shipping_options[0][shipping_rate_data][fixed_amount][currency]": "usd",
    "shipping_options[0][shipping_rate_data][display_name]": "Free shipping",

    // Makes the size easy to see on each order in the Stripe Dashboard
    "metadata[size]": size,
  });

  const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey}`,
      "Stripe-Version": STRIPE_API_VERSION,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: params,
  });

  const session = await res.json();
  if (!res.ok) {
    console.error("Stripe error creating Checkout Session:", session?.error?.message);
    return Response.json(
      { error: "Couldn't start checkout. Please try again." },
      { status: 500 }
    );
  }

  return Response.json({ client_secret: session.client_secret });
};

export const config = { path: "/api/create-checkout-session" };
