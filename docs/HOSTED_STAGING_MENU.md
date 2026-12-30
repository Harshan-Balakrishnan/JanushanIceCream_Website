# Hosted staging menu

Only the Vercel preview build for `codex/pickup-and-control-room` connects to the fixed EthioDeploy test catalogue through a bounded, same-origin, read-only proxy. Vercel system environment variables must be exposed to the build. The public production route fails closed with 404; no production configuration, payment or order flag is changed. This review build must remain access-protected and cannot accept customer enquiries about synthetic products. Check the paired ERP draft and verify follow/hold/hide, price and photo changes before promoting a real catalogue.

## Opt-in website pickup integration

Only on the protected preview for this branch, the menu can exercise one synthetic product and one test account. Leave all flags unset outside that environment. Verify access protection first. The three preview-only settings are JIC_WEB_PICKUP_TEST=true, NEXT_PUBLIC_JIC_PICKUP_TEST=true and NEXT_PUBLIC_JIC_TEST_FIREBASE_API_KEY (the web client API key for the dedicated staging project). Never place service-account credentials, a password or an administrative token in client variables. The separate named Firebase app keeps this session in memory. Check the approved web client origin and auth restrictions first.

Publish the designated synthetic item to the website channel. Use the protected preview menu and the synthetic tester. Verify the website price, submit and match the resulting reference with the ERP ticket. The proxy sets the website channel, forwards a Firebase ID token only to the fixed ERP endpoint and supplies synthetic contact details. An interrupted submission can be retried with the original request ID from the same browser. A second tab must not create another order. Test the system with storage disabled, a changed price and an expired session. Sign out after each test. Only a closed ticket can be cleared for another submission.

Use the ERP counter branch for status, receipts and collection. The public website, Android proxy and production catalogue are unchanged by these test settings. Do not enable any public checkout based solely on a passing contract test.
