<img src="assets/icon.png" alt="TindaTala storefront" width="96" />

# TindaTala Personal

An offline price lookup and utang notebook with two tabs. **Home** is for prices and barcodes. **Utang** is for customer balances and payments. The [full TindaTala edition](https://github.com/alburojeffrey02-hue/sari-sari-store-price-lookup/tree/main) also has checkout, sales history, and inventory.

## Get started

Enter your store name or tap **Skip** to use **My Store**. A fresh install has an empty catalog. You can start recording utang immediately, even without products.

## Home

- Tap **Add item** to save a product, selling unit, price, and category. A barcode and bundle prices are optional.
- Search by name, brand, category, size, or barcode. Tap the camera for a lookup. An unknown barcode opens a new item with the code filled in. You can switch between front and rear cameras or type the code manually.
- Tap a price to see details, hold it to change the price, or tap the pencil to edit the product. Use **Grid** or **List** to switch views.

## Utang

**Quick entry** — Tap **Add utang**, enter a customer name and amount, then tap **Save utang** and confirm. Use distinct names for people who share a first name. Capitalization and extra spaces are ignored.

**With products** — Tap **Add products (optional)** to search or scan items. Adjust quantities with + and −. Leave the amount blank to use the calculated total, including bundle pricing. A typed amount overrides the total. For example, if products cost ₱100 and the customer already paid ₱30, enter ₱70 to record only what they owe.

The entry keeps the original product names, quantities and subtotals even after a price edit. Product details and an optional note share a 240-character limit for compatibility with existing backups. Split longer lists into two entries.

**Payments** — Choose a customer, tap **Record payment**, enter a partial amount or tap **Pay full balance**, then confirm. Fully paid accounts keep their history. You can add another debt from the same account.

## Settings and backups

Change the store name, toggle dark mode, save and restore JSON backups, recover recently deleted products for 30 days, or reset the catalog. Resetting products leaves utang records intact.

The TindaTala Personal APK uses its own Android package, `com.alburo.sariscan.personal`. It can be installed alongside the original app. Data stays separate and does not sync. To copy existing data, save a backup in the full app and use **Settings → Restore from file** in Personal. A v4 restore replaces the destination catalog, settings and utang ledger. Save a backup first. Keep backup files private because they contain customer details.

Personal retains the shared backup format. Imported sales and stock data can remain in backups, but there are no checkout, sales, or inventory controls in this edition.

## Run the personal branch

Use Node.js 24 and npm. From an existing clone with a clean working tree, run

```sh
git fetch origin
git switch personal
npm ci
npx expo start
```

Test with a compatible Expo Go installation. To check the data logic and build a standalone Android APK with access to the linked Expo project, run

```sh
node --test *.test.mjs
npx eas-cli@latest build --platform android --profile preview
```

Check that the build uses the Personal package name. Install the resulting APK to get the separate **TindaTala Personal** launcher entry.
