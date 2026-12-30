# Shop pickup and website administration

The website now uses the active storeSettings/current document for the shop number. A single active legacy record is also supported. If settings are unavailable, it uses the existing business contact number and asks customers to call. Only one active location should supply the shop WhatsApp number. Confirm the location and number before testing enquiries. Leave WhatsApp blank to hide the action.

Product enquiries open a draft in WhatsApp. Only a published in-stock or low-stock product, a valid shop WhatsApp number and an active order-enabled store qualify. Pausing pickup hides the draft action. The shop confirms the actual price, stock and collection time. No payment, order request or stock hold is sent by the website.

## Review

1. Use isolated development services with the approved HTTPS origin in NEXT_PUBLIC_JIC_ERP_API_BASE_URL. Set NEXT_PUBLIC_JIC_PICKUP_PREVIEW=true and rebuild. The feed uses GET /api/public/pickup.php with no credentials. Confirm the web origin is allowed at the source. An unavailable or expired advisory must fall back to calling the shop.
2. Test the busy, paused and call-first states across a background tab, an offline transition and expiry. Check the phone links on the menu, FAQ and contact sections. Confirm a WhatsApp draft without sending it.
3. NEXT_PUBLIC_JIC_OWNER_LINK=true enables the separate sign-in link inside the authenticated admin area. Public environment values are visible to browsers. Only use an approved public-facing gateway origin. Never put credentials in a URL. The admin page stays disabled on Vercel previews.
4. In an isolated test project, check record edits with mixed-case IDs, concurrent saves, duplicate creates and starter imports. Starter imports now skip existing records. Rebuild with both switches false to remove the advisory feed and admin shortcut.

## Dependency verification

The lockfile uses updated gRPC and PostCSS versions via npm overrides within their existing major series. The overrides supersede narrower ranges selected by Firestore and Next. Re-evaluate them when updating Firebase or Next. Verify login, Firestore listeners and admin transactions against an isolated Firebase project before release. The CI build uses placeholder credentials and cannot validate those live operations.
