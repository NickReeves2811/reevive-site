# Stripe Integration: To-Do

Your embedded Stripe checkout is built. These steps connect it to your Stripe account and get it live. Work through them in order.

## Values to Replace

The following values are placeholders and must be updated before going live.

**Files containing placeholders:**
- [public/index.html](public/index.html)
- [netlify/functions/create-checkout-session.mjs](netlify/functions/create-checkout-session.mjs) (reads its values from Netlify environment variables; nothing to edit in the file)
- [public/thanks.html](public/thanks.html)

| Field | Current Value | What to Set |
|-------|--------------|-------------|
| `STRIPE_PUBLISHABLE_KEY` in `public/index.html` | `""` (empty) | Your publishable key (`pk_test_...` while testing, `pk_live_...` at launch). Safe to put in the page. |
| `STRIPE_SECRET_KEY` (Netlify env var) | not set | A **restricted** key (`rk_...`) with **write** permission for **Checkout Sessions** only. Never paste it into a file or a chat. |
| `STRIPE_LAUNCH_PRICE_S` (Netlify env var) | not set | Price ID for size S (`price_...`) from Stripe → Product catalog. |
| `STRIPE_LAUNCH_PRICE_M` (Netlify env var) | not set | Price ID for size M. |
| `STRIPE_LAUNCH_PRICE_L` (Netlify env var) | not set | Price ID for size L. |
| `STRIPE_WEBHOOK_SECRET` (Netlify env var) | not set | Signing secret (`whsec_...`) from the webhook endpoint you create in step 5. |
| `mode` | `payment` | Already correct for a one-time preorder. No change needed. |
| `return_url` | `{your site}/thanks.html?session_id={CHECKOUT_SESSION_ID}` | Set automatically from Netlify's site URL. No change needed. |
| Contact email in `public/thanks.html` | `hello@example.com` | Your real support email (also in `index.html` and `policies.html`). |

## Configured Parameters

These parameters were configured in Checkout Studio and are already set correctly.

**Files containing these parameters:**
- [netlify/functions/create-checkout-session.mjs](netlify/functions/create-checkout-session.mjs)
- [public/index.html](public/index.html) (appearance)

| Parameter | Value |
|-----------|-------|
| `ui_mode` | `form` |
| `billing_address_collection` | `auto` |
| `phone_number_collection.enabled` | `false` |
| `automatic_tax.enabled` | `false` |
| `submit_type` | `auto` |
| `integration_identifier` | `custom_embedded_web_0001` |
| API version | `2026-03-25.dahlia` (Stripe.js loaded from `js.stripe.com/dahlia/stripe.js`) |
| Appearance | stripe theme, `colorPrimary #91d5ff`, font `Be Vietnam Pro`, 4px radius |

**Added beyond Checkout Studio** (needed for a physical product):

| Parameter | Value | Why |
|-----------|-------|-----|
| `shipping_address_collection.allowed_countries` | `["US"]` | You need an address to ship to. |
| `shipping_options` | Free shipping, $0 | Matches "free shipping" on the page. |
| `metadata.size` | S / M / L | Shows the size on every order in the Dashboard. |

## Setup Steps

### 1. Create products and prices
Stripe → **Product catalog** → create **The Sauna Brief – S**, **– M** and **– L**, each **$85**, one-time. Copy each **Price ID** (`price_...`).

### 2. Create a restricted secret key
Stripe → **Developers → API keys → Create restricted key**. Give it **Write** access to **Checkout Sessions** and nothing else. Using a restricted key means that if it ever leaks, it can't touch the rest of your account.

### 3. Add environment variables in Netlify
Netlify → your site → **Site configuration → Environment variables** → add:
`STRIPE_SECRET_KEY`, `STRIPE_LAUNCH_PRICE_S`, `STRIPE_LAUNCH_PRICE_M`, `STRIPE_LAUNCH_PRICE_L`, `STRIPE_WEBHOOK_SECRET`.
Mark the secret key and webhook secret as **secret** values if Netlify offers that option.

### 4. Add your publishable key
Put your `pk_...` key in `STRIPE_PUBLISHABLE_KEY` near the bottom of `public/index.html`.

### 5. Set up the webhook (required before launch)
Stripe → **Developers → Webhooks → Add endpoint**:
- URL: `https://YOUR-DOMAIN/api/stripe-webhook`
- Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`

Copy the signing secret into Netlify as `STRIPE_WEBHOOK_SECRET`. This is what reliably records paid orders. Customers don't always land back on the thank-you page, so don't rely on it.

### 6. Deploy so the server functions run
Netlify drag-and-drop deploys may not run serverless functions. Use one of these:
- **Recommended:** put the `reevive-site` folder in a GitHub repository and connect it in Netlify (**Add new project → Import an existing project**). Every push then redeploys automatically.
- **Or:** the Netlify command-line tool: `npx netlify-cli deploy --prod` from inside `reevive-site`.

Check that it worked: visiting `https://YOUR-DOMAIN/api/create-checkout-session` in a browser should say **Method not allowed**, not show a "Page not found" error.

### 7. Test before going live
Use test mode keys first. Card `4242 4242 4242 4242`, any future date, any CVC, any ZIP. Also try `4000 0000 0000 9995` (declined) to see the error message. Then switch every key and Price ID to live mode.

### 8. Sales tax (Utah)
`automatic_tax` is off. Once you have a Utah sales tax license, add a Utah registration in Stripe Tax and turn on automatic tax in Checkout Studio, then send the updated prompt so the code matches.

## Project Structure

```
reevive-site/
├── netlify.toml                         tells Netlify where the site and functions live
├── public/                              the website (what visitors see)
│   ├── index.html                       landing page + embedded checkout window
│   ├── thanks.html                      page shown after a successful payment
│   ├── policies.html
│   └── assets/
└── netlify/functions/
    ├── create-checkout-session.mjs      creates the checkout session (holds the secret key)
    └── stripe-webhook.mjs               receives Stripe's payment notifications
```

## How It Works

1. A visitor picks a size and clicks **Preorder**.
2. The page asks `/api/create-checkout-session` for a session for that size.
3. The function creates the session with your secret key and returns only a `client_secret`.
4. The Stripe checkout form appears in a window on your page. Card details go straight to Stripe and never touch your site.
5. After payment, the visitor lands on `thanks.html`, and Stripe sends a receipt email.
6. Stripe notifies `/api/stripe-webhook`, which records the paid preorder in your Netlify function logs.

## Next Steps

- **Fulfillment:** paid orders appear in Stripe → **Payments**, with size, email and shipping address. When you ship, export them to a spreadsheet or connect a shipping tool.
- **Receipts:** turn on Stripe → **Settings → Customer emails → Successful payments**.
- **Font:** the checkout uses Be Vietnam Pro as configured. To match the site exactly, switch it to DM Sans in Checkout Studio.
- **Go-live checklist:** https://docs.stripe.com/get-started/checklist/go-live

## Resources

- https://support.stripe.com
- https://docs.stripe.com/mcp
