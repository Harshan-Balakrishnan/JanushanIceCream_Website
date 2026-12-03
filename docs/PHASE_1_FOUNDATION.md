# Phase 1 - website foundation

- Commercial catalogue uses only server-confirmed snapshots, including an authoritative empty result. In production, a missing or unavailable Firebase configuration does not publish fallback prices or availability.
- A development-only menu preview is visibly unverified; store opening and promotion windows are not inferred. Promotions use modern Sri Lankan local dates (+05:30), invalid dates do not activate an offer.
- Shared catalogue v1 contract is a compatibility snapshot, not a live ERP integration. Actual product/location mapping and owner confirmation are required before cutover.
- Existing contact numbers, brand assets and site design are preserved. Actual stock is still confirmed by staff until the shared service is implemented.
- Run the quality gate, check empty/live/offline catalogue and intentional deletion on staging, and confirm contact details, published offers and accessibility. Never deploy one project's Firebase rules over another without a coordinated compatibility review.
