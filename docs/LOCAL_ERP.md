# Shop PC

After starting the ERP, set NEXT_PUBLIC_JIC_LOCAL_MENU=true in .env.local and use npm run dev with hostname 127.0.0.1. Open /admin for the local controls and /menu for the public view. This development mode disables Firebase so changes never go to existing customers. Only the website channel is read. Browser polling uses port 8790 every 15 seconds. Prices remain hidden if unavailable. The separate ERP login is on port 8787.

The hosted /admin retains its Firebase access check. Its shop-PC link can only open the ERP on the same device. Do not forward local ports. A real HTTPS origin and access controls are required before serving live traffic. Existing hosted products do not change automatically from the shop PC.

An optional promotion display setting starts a three-star hunt. Codes from public promotion documents can be shared or inspected. Only use marketing codes. Set up a matching authorized app promotion with server-side validation and redemption limits before advertising it. The game never creates a discount.
