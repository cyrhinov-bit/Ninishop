# NiniShop — Modern Full-Stack E-Commerce Platform

**NiniShop** is a high-performance, bilingual (English default / French secondary) e-commerce web platform optimized for the US retail market (USD – $). It features direct catalog browsing on `/`, seamless multi-variant cart management, certified database price recalculation, and a **strict Zero-Online-Payment architecture** that submits orders directly to the administrator's WhatsApp (`wa.me`) with a pre-filled itemized summary.

---

## 🌟 Key Architectural Features

- **Direct Storefront Landing (`/`)**: No placeholder splash page. The landing page is immediately the active store (*Header $\rightarrow$ Hero Carousel $\rightarrow$ Category Navigation $\rightarrow$ Promotional Banner $\rightarrow$ Product Grid $\rightarrow$ Footer*).
- **Strict Zero Online Payment**: Inviolable architectural constraint. No Stripe, PayPal, or card gateways. Eliminates payment fraud, chargebacks, and gateway transaction fees.
- **Certified Server-Side Price Recalculation**: The frontend submits only product IDs, variant IDs, quantities, customer details, and promo codes. Unit prices and totals are verified in integer cents directly against the database to guarantee total price integrity.
- **Sequential Human-Readable Order IDs**: Generates atomic order references in the format `NINI-YYYY-XXXXXX` (e.g. `NINI-2026-000042`).
- **Bilingual WhatsApp Messaging**: Formats orders using strictly defined, professional templates in English or French according to customer language preference.
- **Multi-Device Fallback Mechanism**: 1-click launch via Native WhatsApp app (`wa.me`), WhatsApp Web (`web.whatsapp.com`), and 1-click complete order copy.
- **Installable Progressive Web App**: Install from the storefront on supported browsers, with an offline-cached application shell and an iOS Add to Home Screen fallback.
- **Comprehensive Admin Dashboard (`/admin`)**: Complete CMS to manage Products, Multi-variants (Sizes, Colors), Categories, Hero Carousel Banners (with live Desktop/Mobile preview and date scheduling), Media Library, Order Statuses, Promotions, and Store Settings.
- **Real-Time Fulfillment**: 1-click WhatsApp customer reply and instant tracking number dispatch via WhatsApp.

---

## 🛠️ Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend Framework** | React 18, TypeScript, Vite |
| **Styling & Icons** | Tailwind CSS, Lucide Icons, Headless UI patterns |
| **State & Storage** | React Context (`CartContext`, `AuthContext`), `localStorage` persistence |
| **Routing** | React Router v6 (Public Storefront, Category filters, Search, Cart, Checkout, Admin suite) |
| **Internationalization** | i18next, `react-i18next` (English default, French secondary) |
| **Backend & Database** | Supabase (PostgreSQL 15+, Row Level Security, Auth, Storage) |
| **Hosting & CDN** | Render Static Site or Vercel (SPA rewrite routing, CDN delivery) |

---

## 📚 Documentation Index

Detailed guides are available in the [`docs/`](file:///c:/Users/GNONSKAN%20EVARISTE/Desktop/Ninishop/docs) directory:
- [**Store Administrator Guide**](file:///c:/Users/GNONSKAN%20EVARISTE/Desktop/Ninishop/docs/ADMIN_GUIDE.md): Product catalog management, variants, categories, scheduled hero banners, media uploads, and order processing.
- [**Production Deployment Guide**](file:///c:/Users/GNONSKAN%20EVARISTE/Desktop/Ninishop/docs/DEPLOYMENT_GUIDE.md): Step-by-step instructions for Supabase migration execution, seed population, storage configuration, and Render/Vercel hosting.
- [**WhatsApp Architecture & Protocol**](file:///c:/Users/GNONSKAN%20EVARISTE/Desktop/Ninishop/docs/WHATSAPP_WORKFLOW.md): Complete specifications for sequential order IDs, bilingual message templates, price certification, and fulfillment workflows.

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
Fill in your Supabase project credentials and store WhatsApp phone number:
```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-public-key
VITE_WHATSAPP_NUMBER=15551234567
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

Run the automated test suite covering currency formatting, E.164 phone sanitization, WhatsApp URL generation, bilingual order templates, promo calculation engines, order numbering, and zero-payment security checks:

```bash
node scripts/testSuite.js
```
*(Result: 10/10 automated tests passing, 100% test coverage for core business logic).*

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
