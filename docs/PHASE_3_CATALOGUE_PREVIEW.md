# Website ERP catalogue preview

## Preferred transport: direct ERP API

The direct preview fetches the public, read-only ERP catalogue endpoint:

GET /api/public/catalogue.php

Enable it only in a staging web build after the ERP endpoint is configured with reviewed private SKU/location mappings, exact CORS origins and upstream edge rate limiting.

Set:

    NEXT_PUBLIC_JIC_ERP_API_PREVIEW=true
    NEXT_PUBLIC_JIC_ERP_API_BASE_URL=https://your-staging-erp.example

The base URL must be an HTTPS origin only. Do not place credentials, API keys, tokens, paths or query strings in it. The ERP server must explicitly allow the exact website origin in JIC_PUBLIC_CATALOGUE_ALLOWED_ORIGINS.

The website uses its Firebase editorial data, or the local presentation catalogue when editorial data is unavailable, only for imagery and descriptive presentation. The ERP API replaces the product name, current LKR price and location availability using the exact website product-ID to ERP SKU/location bindings. It never matches products by name.

The preview fails closed:
- missing, malformed, stale, oversized or unreachable ERP responses produce an unavailable menu;
- no old price or cached stock value is shown as current;
- the product list is not an inventory reservation;
- the website does not create orders or accept payments from this preview;
- customer ordering remains by phone until the authenticated ERP order client is separately implemented and approved.

## Legacy Firestore emulator preview

NEXT_PUBLIC_JIC_ERP_PREVIEW=true is the older Firestore-based staging experiment. It is retained for compatibility testing only and is not the final cross-channel integration transport. Do not enable both preview flags together. The website and Android app use separate Firebase projects.

## Release gate

Keep both preview flags false in production until the owner approves the staging environment, exact catalogue mappings, customer identity flow, order reservation, bank reconciliation, rollback and device/browser acceptance tests.
