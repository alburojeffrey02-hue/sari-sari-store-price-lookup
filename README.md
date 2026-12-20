<img src="assets/icon.png" alt="TindaTala storefront with a tiled roof and barcode" width="112" />

# TindaTala

TindaTala helps Philippine sari-sari stores check prices, scan barcodes, and record cash and credit sales in pesos. It works offline and stores products, receipts, and utang records in SQLite on your device.

For a simpler two-tab version, see [TindaTala Personal](https://github.com/alburojeffrey02-hue/sari-sari-store-price-lookup/tree/personal). The two Android editions can be installed side by side and store their data separately.

**Just checking prices?** Add your products and use search or the scanner. Inventory starts off, and you can use the basket as a calculator without completing a sale.

[Store setup](#set-up-your-store) · [Checkout](#record-a-sale) · [Utang](#utang-tracker) · [Backups](#back-up-and-recover-data) · [Developer setup](#run-locally) · [Build an APK](#build-a-standalone-android-apk)

## Set up your store

A fresh installation starts with an empty catalog. On first launch, enter your store name (up to 48 characters) and tap **Continue**, or tap **Skip** to use **My Store**. Both choices are saved on this device. You can change the name later in **Settings → Store name → Save settings**. The Android app label stays **TindaTala**.

Existing catalogs and saved settings open directly. Restoring a backup also restores the store name from that backup.

## Bottom navigation

| Tab | What you can do |
| --- | --- |
| **Home** | Search or scan products, add items, and open Settings. When the basket has items, its total appears just above the tabs. |
| **Sales History** | Check today’s sales total and open individual receipts. |
| **Utang** | Find customers, review balances, and record charges or payments. |

Switching tabs keeps your basket, search, and grid or list choice while the app stays open. When entering an utang charge or payment, save or cancel the form to return to the tabs.

## Start your catalog

1. Tap **Add first product**. Enter the product name, selling unit, and price. Choose a category and add a brand if you know it.
2. To link a barcode, tap **Scan barcode** in the product form or type the code manually. Tap **Save**.
3. Use **Add item** to keep building your catalog.
4. To enable dark mode, open **Settings**, switch on **Dark mode**, and tap **Save settings**.

The eight categories are Food, Snacks, Beverages, Canned Goods, Condiments & Cooking, Personal Care, Household, and Liquor.

## Find and update prices

| Task | How to do it |
| --- | --- |
| Search | Combine words from the name, brand, category, and size. Try `kape`, `gatas 33g`, or `3 pcs`. Search also recognizes barcodes and ignores accents. |
| Browse | Switch between **Grid** and **List**. Type a category into search to narrow the catalog. |
| See full details | Tap a price in either view or a product name in grid view to see the full name, selling unit, and available deals. |
| Change a price | Long-press the price to edit the base price. Existing bundle prices stay the same. |
| Review changes | Tap the pencil, then **Price history** to see dated changes to prices, selling units, and bundles. |

The app checks for duplicate barcodes and matching combinations of product name, brand, and size. Choose **Open existing** to review a match.

## Scan products

Tap the camera beside the search bar. Allow camera access or enter a code manually. The scanner uses your local catalog, so each barcode needs to be linked once.

- **Lookup** finds one product. An unknown code opens a new product form with the barcode filled in. If the product already exists, cancel and scan the code from its edit form instead.
- **Basket** keeps scanning and adds one selling unit per recognized code. Sound and vibration confirm each addition. Repeated camera readings are suppressed. Tap **Add one more** for identical items. Unknown codes are skipped.

The scanner supports EAN-8, EAN-13, UPC-A, UPC-E, Code 39, Code 128, and ITF-14. The scanner starts with the rear camera. Tap **Use front camera** or **Use rear camera** during lookup, basket scanning, or product registration. Switching cameras turns off the flashlight and keeps your basket intact. The flashlight control appears only for the rear camera.

## Set up tingi and bundle prices

Use the smallest unit you sell as the base unit. For candy sold at ₱2 each or three for ₱5, set **Unit / size** to `1 piece`, set **Price** to `2`, then tap **+ Add bundle** and enter quantity `3` and total price `5`.

| Pieces requested | Lowest-cost combination | Basket total |
| ---: | --- | ---: |
| 1 | 1 single | ₱2.00 |
| 3 | 1 bundle | ₱5.00 |
| 4 | 1 bundle + 1 single | ₱7.00 |
| 6 | 2 bundles | ₱10.00 |

The basket automatically finds the lowest total for the exact quantity, including mixed bundles and singles. If you only sell packs, set the base unit to one pack. Bundle quantities then count packs.

Tap **View basket** to adjust quantities, review savings, and enter cash received. Use a peso shortcut or **Exact** to calculate change or the amount still due.

**The basket is temporary.** Closing the basket keeps its items and resets the cash field. Restarting the app clears the basket. Adding items, scanning, and clearing the basket do not change stock or create a sale.

## Record a sale

1. Open **View basket** and review the quantities and bundle savings.
2. For a cash sale, enter the cash received or tap **Exact**. **Complete sale** becomes available when the payment covers the total and tracked stock is sufficient.
3. Tap **Complete sale** and confirm. TindaTala saves the receipt and any stock deductions in one transaction. If checkout fails, the basket stays open. A successful sale clears it and shows the change due or the amount added to utang.

Tap **Sales History** in the bottom bar to see today's sales total in pesos and receipts ordered newest first. Tap a receipt for quantities, selling units, prices, bundle-adjusted totals, cash, and change. Receipts stay on this device even when you rename or delete products. Recording a sale works with inventory off.

### How the daily total works

**Today** uses your phone’s local date. When you open Sales History on a new day, the total starts at ₱0 until you complete a sale. Earlier receipts remain available below the summary. If the tab stayed open overnight, switch to **Home** and back to **Sales History** to refresh it.

The total includes the full value of credit sales. Use the **Utang** tab to check how much customers still owe.

## Utang tracker

Tap **Utang** in the bottom bar to see the total outstanding, search customers, and open a dated account history. Each customer needs a unique name or nickname. Capitalization and extra spaces are ignored, so use distinct labels such as “Ana Cruz” and “Ana Reyes” for customers who share a first name.

### Sell on credit

1. Open **View basket** and turn on **Utang**. Enter a new name or choose a customer suggestion.
2. Leave cash blank for full credit or enter the partial payment. For a fully paid purchase, switch Utang off.
3. Review the unpaid amount and tap **Complete sale**. Confirm the name and balance. TindaTala records the sale, deducts tracked stock, and adds the unpaid amount to the customer's account together.

For example, a ₱100 basket with ₱30 cash adds ₱70 to utang. **Sales history** counts the full ₱100 on the sale date and shows the original credit amount. Check **Utang** for the remaining balance after repayments.

### Record payments and previous debts

- Select a customer and tap **Record payment**. Enter a partial amount or tap **Pay full balance**, add an optional note, and confirm. Payments cannot exceed the balance. Fully paid accounts keep their history.
- Use **Add utang** for an opening balance or a charge outside the basket. Avoid entering a credit sale twice. Manual charges and repayments do not change sales totals or stock.

Balances stay on this device. Backup JSON files contain customer names, notes, and payment history. Keep them private.

## Optional inventory and low-stock alerts

Inventory starts **off**. Turn on **Settings → Inventory tracking** and tap **Save settings**. Existing products start with no count. Add or edit a product to enter whole numbers for these fields.

- **Stock on hand** counts selling units. Leave it blank to keep a product untracked. Enter 0 to mark it out of stock. When restocking, enter the new total.
- **Alert at or below** defaults to 5. Set it to 0 for an alert only when sold out.

For example, if you have 8 pieces and sell a bundle of 3, the count falls to 5. With the default threshold, tap **Low stock** beside the product count on Home to see products at or below their thresholds. Tap **Show all** to return. The catalog shows remaining quantities and the sale confirmation flags low or sold-out items. Alerts appear inside the app.

Switching tracking off hides counts and pauses stock deductions. Counts are retained. Check them before resuming because sales made while tracking was off are never deducted retroactively.

## Back up and recover data

**Back up before uninstalling or switching phones.** Store data stays on each device. To move from Expo Go to a standalone APK, or to another phone, save a backup first and restore it in the new installation.

| Settings option | What it does |
| --- | --- |
| **Save backup** | Exports your catalog, sales, and utang ledger (at least one product, sale, or ledger entry required) to a verified JSON file. Save it outside the app and keep a copy off the phone. Settings shows the last backup date and recommends a backup after 10 changes. |
| **Restore from file** | Validates the file and shows a preview before confirmation. Restoring **replaces** the active catalog, stock, settings, sales history, and utang ledger for v4 backups and clears the basket. Back up current data first. |
| **Recently deleted** | Recover individual products for 30 days, including their prices, barcodes, and history. **Delete forever** removes the recovery copy immediately. |
| **Reset products** | Moves all products to Recently deleted and clears the basket. Utang, sales history, store settings, and existing backup files remain unchanged. |

Version 4 backups include customer charges, repayments, stock counts, thresholds, receipts, products, barcodes, bundle prices, price history, and store settings. They exclude the basket and deleted products. The file limit is 10 MB. Older v1–v3 backups leave the current utang ledger untouched. A v3 restore replaces sales and stock. Restoring an older v1 or v2 backup preserves current receipts but restores products without stock counts. Save a current backup before restoring.

## Run locally

Built with JavaScript, React Native, Expo SDK 58, and Expo SQLite. Use Node.js 24 and npm to reproduce the tested setup.

```sh
git clone https://github.com/alburojeffrey02-hue/sari-sari-store-price-lookup.git
cd sari-sari-store-price-lookup
npm ci
npx expo start
```

Open the project in a compatible version of Expo Go. Use a physical phone to test camera scanning, flashlight, sound, and vibration.

### Update an existing checkout

Run `git pull --ff-only origin main` from the project directory. If `package.json` or `package-lock.json` changed, run `npm ci` before starting Expo. For a README-only change, no reinstall or rebuild is needed.

### Run tests

```sh
node --test *.test.mjs
```

The tests cover credit sales, partial payments, overpayment protection, utang backup and restore, checkout rollback, stock alerts, sales backups, database upgrades, first-launch setup, search, basket calculations, bundle pricing, duplicate detection, price history, backups, recovery, and empty-catalog initialization.

### App icon and launch screen

The white storefront and barcode appear on a blue background when TindaTala launches. The [app icon](assets/icon.png), [Android adaptive foreground](assets/adaptive.png), and [splash artwork](assets/splash.png) are configured in `app.json`. Build and install a new APK to see branding changes.

### Build a standalone Android APK

The `preview` profile in [eas.json](./eas.json) uses internal distribution. This repository is linked to an existing Expo project through `expo.extra.eas.projectId` in [app.json](./app.json).

- **Maintainers** should sign in with an account that has access to the linked project. Keep the Android package and signing key unchanged when updating an installed copy.
- **Building your own fork?** Remove the original project ID from your copy, choose your own Android package name, and link your own Expo project with `npx eas-cli@latest init` after signing in.

Run these commands from the project directory.

```sh
npx eas-cli@latest login
npx eas-cli@latest build --platform android --profile preview
```

Follow the signing prompts. When the build finishes, download the APK from the build page and install it on your phone. Look for **TindaTala** and the blue storefront icon in the app drawer. The installed app runs independently of Expo Go.

To update an existing installation, save a backup first and install the new APK over the existing app. Pulling source changes on your computer leaves the APK on your phone unchanged.

[Expo guide to building and installing APKs](https://docs.expo.dev/build-reference/apk/)

