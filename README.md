# NiniShop — Modern Full-Stack E-Commerce Platform

**NiniShop** is a high-performance, bilingual (English default / French secondary) e-commerce web platform optimized for the US retail market (USD – $). It features direct catalog browsing on `/`, seamless multi-variant cart management, certified database price recalculation, **card payment with Stripe Checkout** (sales tax by Stripe Tax) and **live USPS / UPS / FedEx shipping with Shippo** (rates, labels, tracking).

---

## 🌟 Key Architectural Features

- **Direct Storefront Landing (`/`)**: No placeholder splash page. The landing page is immediately the active store (*Header $\rightarrow$ Hero Carousel $\rightarrow$ Category Navigation $\rightarrow$ Promotional Banner $\rightarrow$ Product Grid $\rightarrow$ Footer*).
- **Secure Online Payment**: Stripe Checkout hosted page; the site never sees card numbers. Orders are confirmed only by a signed Stripe webhook, stock is reserved during payment and released if it fails.
- **Automated Shipping**: Shippo rates at checkout, label bought automatically after payment, tracking updates by webhook, admin retry / void / refund tools.
- **Customer Accounts**: optional sign-up with order history, tracking, saved addresses; guest checkout stays available.
- **Certified Server-Side Price Recalculation**: The frontend submits only product IDs, variant IDs, quantities, customer details, and promo codes. Unit prices and totals are verified in integer cents directly against the database to guarantee total price integrity.
- **Sequential Human-Readable Order IDs**: Generates atomic order references in the format `NINI-YYYY-XXXXXX` (e.g. `NINI-2026-000042`).
- **Installable Progressive Web App**: Install from the storefront on supported browsers, with an offline-cached application shell and an iOS Add to Home Screen fallback.
- **Comprehensive Admin Dashboard (`/admin`)**: Complete CMS to manage Products, Multi-variants (Sizes, Colors), Categories, Hero Carousel Banners (with live Desktop/Mobile preview and date scheduling), Media Library, Order Statuses, Promotions, and Store Settings.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Framework** | React 18, TypeScript, Vite |
| **Styling & Icons** | Tailwind CSS, Lucide Icons, Headless UI patterns |
| **State & Storage** | React Context (`CartContext`, `AuthContext`), `localStorage` persistence |
| **Routing** | React Router v6 (Public Storefront, Category filters, Search, Cart, Checkout, Admin suite) |
| **Internationalization** | i18next, `react-i18next` (English default, French secondary) |
| **Backend & Database** | Supabase (PostgreSQL 15+, Row Level Security, Auth, Storage, Edge Functions) |
| **Payments & Shipping** | Stripe Checkout + Stripe Tax, Shippo (USPS, UPS, FedEx) |
| **Hosting & CDN** | Render Static Site or Vercel (SPA rewrite routing, CDN delivery) |

---

## 📚 Documentation Index

Detailed guides are available in the [`docs/`](file:///c:/Users/GNONSKAN%20EVARISTE/Desktop/Ninishop/docs) directory:
- [**Store Administrator Guide**](file:///c:/Users/GNONSKAN%20EVARISTE/Desktop/Ninishop/docs/ADMIN_GUIDE.md): Product catalog management, variants, categories, scheduled hero banners, media uploads, and order processing.
- [**Production Deployment Guide**](file:///c:/Users/GNONSKAN%20EVARISTE/Desktop/Ninishop/docs/DEPLOYMENT_GUIDE.md): Step-by-step instructions for Supabase migration execution, seed population, storage configuration, and Render/Vercel hosting.
- [**Payments & Shipping (Stripe + Shippo)**](docs/PAYMENTS_SHIPPING.md): setup, secrets, webhooks, test checklist and go-live steps.

---

## 🚀 Quick Start & Local Development

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/your-username/ninishop.git
cd ninishop
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Fill in your Supabase project credentials (Stripe and Shippo secrets are set on the server, see `docs/PAYMENTS_SHIPPING.md`):
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
VITE_DEFAULT_LOCALE=en
VITE_STORE_NAME=NiniShop
```

*(Note: Supabase credentials are required. The application has no demo or offline data mode: products, categories, banners, orders and settings are read exclusively from your Supabase project.)*

### 3. Start Local Development Server
```bash
npm run dev
```
Open your browser at `http://localhost:5173`.

---

## 🧪 Testing & Quality Assurance

Run the automated test suites (currency, promos, order numbering, browser-side payment safety; then server helpers: parcel packing, cart/address signatures, tracking status mapping):

```bash
node scripts/testSuite.js
cd supabase/functions && npx deno test --node-modules-dir=none _shared/shared_test.ts
```

To verify TypeScript types and generate production build bundles:
```bash
npm run build
```

---

## 🛡️ Security & Zero-Payment Policy

1. **Absence of Online Payment Gateways**:
   - Zero payment form fields (no CC number, expiration, CVC).
   - Zero payment processor SDKs or backend webhooks.
   - Admin KPI metrics strictly utilize non-cash terminology (*Estimated Value of Orders* / *Valeur estimée des commandes*).
2. **PostgreSQL Row Level Security (RLS)**:
   - Unauthenticated shoppers (`anon`) possess read-only privileges strictly on published products, active categories, active promotions, and currently scheduled banners.
   - Writing orders is routed through secured procedures or authenticated admin roles.
   - Administrative tables (`admin_users`, `store_settings`, order status updates) are strictly locked to authenticated admins.

---

## 📄 License & Intellectual Property

NiniShop is built for high-conversion US retail operations. All rights reserved.
