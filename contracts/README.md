# JIC catalogue projection v1

Canonical contract is maintained in JIC_ERP_PRO. Website and Android contain versioned snapshots for compatibility testing. The fixture is synthetic, never actual products or prices.

- ERP is the proposed sole authority for SKU/variant, approved price and location-specific physical stock; owner and staging reconciliation must confirm this before cutover.
- LKR minor units: 100 minor units = LKR 1. Use exact integer calculations and document rounding; legacy whole-rupee Android prices are **not** directly interchangeable.
- A SKU/location pair is unique. Never infer a location from a missing stock row. `unknown` is not evidence of availability. Empty authoritative catalogue is valid.
- Public projection contains no cost, customer data, staff data, internal ledger or secrets. Price is nullable when not approved or unknown.
- This contract is a read model, not checkout authority. A future authenticated service must revalidate pricing, stock, fulfillment and authorization transactionally.
- No sync, migration, deployment, live configuration or inventory writes are enabled by adding these files.
- Test: `node --test contracts/catalogue-v1.test.cjs`.

Versioning: add a new version for incompatible changes and introduce migration mapping, compatibility tests, explicit rollout and rollback. Preserve approved brand assets and content independently.
