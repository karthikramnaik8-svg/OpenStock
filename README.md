# OpenStock

A standalone inventory and point-of-sale demo. Everything from the charts to the barcode reader runs in the browser. All starting records are fictional.

**Demo only.** There is no authentication. Anyone using the demo can switch between Owner and Employee. The roles simulate workflows and provide no access control. Use fictional data only.

## Local use

With Node.js 22 or newer installed, open a terminal in the project folder and run `node server.js`. Visit http://127.0.0.1:4173 in a modern browser with site storage enabled. Stop the server with Ctrl+C. No package installation, build, database setup or cloud account is needed. Opening index.html directly from disk is unsupported.

Run `node server.js 4174` for a separate demo origin. A different browser profile, hostname or port has separate records. Returning to the same origin in the same profile reopens saved data.

## Try a workflow

1. Open **Inventory** and select **Add product**. Choose a unique SKU, price in INR, variant name and low-stock threshold. Keep the generated EAN-13 or supply a valid one. The plus icon on an existing row creates another variant.
2. Receive two batches of the same variant with distinct batch numbers and expiry dates. Use **Batches & expiry** to inspect on-hand quantities.
3. In **Point of sale**, select the variant or enter its barcode and press Enter. Choose the payment method and select **Complete sale**. This automatically deducts the units from the earliest-expiring eligible batches. Check the batch breakdown on the bill and the new balances in **Movements**. Review or print the bill under **Sales history**. No payment is processed.
4. Change the demo role from the sidebar or phone avatar. As Employee, request a count correction from a batch. Switch to Owner, open **Corrections**, then approve or reject the count. A changed batch requires rejection and a fresh count.
5. Use the bell to view low, unavailable, soon-to-expire and expired stock. Dashboard value uses available stock at current selling prices. Sales use their original prices.

## Barcode labels and scanning

**Barcode labels** prepares 62 × 35 mm labels with 2 mm gaps on A4. Print at actual size with headers and footers off. Verify alignment on plain paper before using label sheets. Generated codes use the internal 20 prefix and are intended for this demo.

**Scan** accepts typed codes, keyboard readers, photos and camera input. Camera use needs browser permission and a secure context such as loopback. Align upright, dark EAN-13 bars on a light background and leave white space on both sides. A local scanline decoder is available when the native barcode API is missing. Manual input also accepts SKUs. Test on your target devices.

## Data and limitations

- Inventory lives in localStorage under `openstock.inventory.v1`. The active role uses sessionStorage under `openstock.demo-role.v1`. The current basket is temporary. Clearing site data loses records. No remote sync or backup is provided.
- The browser uses the local date at checkout. A dated batch can sell through its expiry day. Expired units remain on hand but cannot be sold. Ties go in receipt order, with undated batches last. If any item has insufficient eligible stock, the entire sale fails without saving a bill or changing stock.
- Low stock includes the threshold. The expiry alert window includes the coming 30 days.
- Web Locks serialize supported browser writes and revision checks reject stale saves. Use one active editing tab in browsers without Web Locks. Storage quotas and device clock accuracy affect the demo.
- The loopback server serves the application files for local development only.

## Verification

- `node --test tests/*.test.js` runs the Node tests for inventory, billing, storage, barcode decoding and views.
- `node tests/layouts.js` runs layout and workflow checks using installed Chrome, a temporary profile and a disposable loopback origin. Set `CHROME_PATH` to the Chrome executable if it differs from the Windows default. Add `--preview` to save temporary dashboard screenshots outside the project.
- `npm test` and `npm start` are optional shortcuts. There are no npm packages to install.

## Licence

The independently developed OpenStock code is licensed under the [MIT Licence](LICENSE). Copyright © 2026 Karthik Ram Naik.
