# NiniShop — Production Deployment Guide (Render/Vercel & Supabase)

This guide provides end-to-end instructions for deploying **NiniShop** to production using **Render or Vercel** (frontend hosting) and **Supabase** (PostgreSQL database, authentication, and media storage).

---

## 1. Architecture & Architecture Invariants

- **Frontend**: Vite + React 18 + TypeScript + Tailwind CSS (Single Page Application).
- **Backend / Database**: Supabase (PostgreSQL 15+ with Row Level Security, Auth, and Storage).
- **Checkout Model**: **Strict Zero-Online-Payment Policy**.
  - No Stripe, PayPal, or card processing libraries are used or permitted.
  - All orders are recorded with initial status `pending_confirmation` and transmitted to WhatsApp (`wa.me`).

---

## 2. Prerequisites

1. A **GitHub** account with your NiniShop repository pushed.
2. A **Supabase** account ([supabase.com](https://supabase.com)).
3. A **Render** account ([render.com](https://render.com)) or a **Vercel** account ([vercel.com](https://vercel.com)).
4. An active **WhatsApp Business** or personal WhatsApp phone number for order reception.

---

## 3. Step 1: Supabase Setup & Configuration

### 3.1 Create a New Project
1. Log into your Supabase dashboard and click **New project**.
2. Name your project (e.g., `ninishop-production`) and choose a database region closest to your target audience (e.g., `us-east-1` for US market).
3. Securely save your **Database Password**.

### 3.2 Execute SQL Migrations & Database Schema
1. In the Supabase project dashboard, open the **SQL Editor** tab from the left sidebar.
2. Click **New query**.
3. Apply every file in `supabase/migrations/` in filename order, starting with `20261130000000_initial_schema.sql`.
4. Copy each file's entire contents into a new SQL query and click **Run** before moving on to the next file.
   - The initial migration creates the schema and RLS policies; subsequent migrations add order processing, inventory, and settings fixes.
   - `20261201000000_normalize_whatsapp_destination.sql` applies the configured country code to local WhatsApp numbers and updates existing store settings.
   - For an existing project, run only migrations that have not already been applied.

### 3.3 Execute Initial Seed Data
1. Open a new query in the **SQL Editor**.
2. Open `supabase/seed.sql` from your project.
3. Paste the contents and click **Run**.
   - This populates your database with default store settings, initial product categories, featured products with variants, and hero banners.

### 3.4 Create Supabase Storage Buckets
1. Navigate to **Storage** in the Supabase sidebar.
2. Click **New bucket** and create the following three buckets:
   - `product-images` (Set **Public bucket**: `ON`)
   - `banners` (Set **Public bucket**: `ON`)
   - `media` (Set **Public bucket**: `ON`)
3. Under each bucket's **Policies**, ensure that:
   - Read access is allowed for public (`anon`).
   - Write/Upload access is allowed for authenticated users.

### 3.5 Create the Initial Administrator Account
1. Navigate to **Authentication** > **Users** in Supabase.
2. Click **Add user** > **Create user**.
3. Enter your administrator email (e.g., `admin@ninishop.com`) and a strong password.
4. Confirm user creation.
5. In the **SQL Editor**, run the following snippet to register this user as an authorized admin (replace with the created user's ID):
   ```sql
   INSERT INTO admin_users (user_id, email, role)
   VALUES ('<USER_UUID_FROM_AUTH_USERS>', 'admin@ninishop.com', 'superadmin')
   ON CONFLICT (user_id) DO NOTHING;
   ```

### 3.6 Retrieve API Credentials
1. In Supabase, navigate to **Project Settings** > **API**.
2. Copy the following values:
   - **Project URL** (e.g. `https://xyzproject.supabase.co`)
   - **Project API Keys** > `anon` `public` key

---

## 4. Step 2: Render Frontend Deployment

The repository includes a `render.yaml` Blueprint for a Render Static Site. It builds the Vite app, publishes `dist`, and rewrites deep links to `index.html` for React Router.

### 4.1 Import the Git Repository
1. Push the project to GitHub if you have not already.
2. In Render, select **New** > **Blueprint** and connect the GitHub repository.
3. Render will detect `render.yaml` and create the `ninishop` static site.

### 4.2 Configure Environment Variables
Before the first build, add these environment variables to the `ninishop` service in Render (**Environment**). The Blueprint marks them as required inputs:

| Variable Key | Description |
| :--- | :--- |
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anonymous/public key (never use the `service_role` key) |
| `VITE_STORE_NAME` | Store display name, for example `NiniShop` |
| `VITE_DEFAULT_WHATSAPP_NUMBER` | WhatsApp number in international format without `+` |
| `VITE_DEFAULT_CURRENCY` | Store currency, for example `USD` |

These are Vite build-time variables, so set them before triggering a deploy. Then select **Manual Deploy** > **Deploy latest commit** if the initial build ran before configuration was complete.

### 4.3 Verify the Deployment
Wait for the Render deploy to finish, open the generated `onrender.com` URL, and test the storefront and a direct URL such as `/cart` or `/admin`. The rewrite rule should serve the app instead of returning a 404.

The storefront is also an installable Progressive Web App. On supported browsers, use **Install** in the header or mobile menu to open the browser's installation prompt. On iPhone and iPad, use **Share** > **Add to Home Screen**; iOS does not allow websites to launch that installation prompt directly. Installation requires HTTPS, which Render provides for its `onrender.com` domains.

## 5. Alternative: Vercel Frontend Deployment

### 5.1 Import the Git Repository
1. Log into **Vercel** and click **Add New...** > **Project**.
2. Select your `Ninishop` GitHub repository.

### 5.2 Build & Framework Configuration
Vercel will detect Vite automatically. Verify the build settings:
- **Framework Preset**: `Vite`
- **Root Directory**: `./`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Install Command**: `npm install`

### 5.3 Configure Environment Variables
In the **Environment Variables** section of the import flow, add:

| Variable Key | Description | Example Value |
| :--- | :--- | :--- |
| `VITE_SUPABASE_URL` | Your Supabase project URL | `https://your-project.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anonymous public key | `eyJhbGciOi...` |
| `VITE_DEFAULT_WHATSAPP_NUMBER` | Administrator WhatsApp number (E.164 without `+`) | `15551234567` |
| `VITE_STORE_NAME` | Display store name | `NiniShop` |
| `VITE_DEFAULT_CURRENCY` | Store currency | `USD` |

*(Reference file: `.env.production.example`)*

### 5.4 Deploy
Click **Deploy**. Vercel will clone the repo, install dependencies, run `npm run build`, and publish the application.

---

## 6. Single Page Application (SPA) Routing & Headers

The repository includes a pre-configured `vercel.json` file for Vercel:
```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ],
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }
      ]
    }
  ]
}
```
This guarantees that direct navigations to deep routes (e.g. `/category/apparel`, `/admin/orders/123`, `/checkout`) never return 404 errors, while caching immutable production JS/CSS assets for maximum speed.

---

## 7. Step 3: Custom Domain & SSL Setup

1. In Vercel, go to your project **Settings** > **Domains**.
2. Enter your custom domain (e.g. `ninishop.com` or `shop.yourdomain.com`).
3. Follow the DNS instructions provided by Vercel:
   - For apex domain (`ninishop.com`): Add an `A` record pointing to `76.76.21.21`.
   - For subdomain (`www` or `shop`): Add a `CNAME` record pointing to `cname.vercel-dns.com`.
4. Vercel automatically issues and renews a free Let's Encrypt SSL/TLS certificate.

---

## 8. Step 4: Post-Deployment Smoke Test

Perform this end-to-end sanity check on your production URL:

1. **Storefront Direct Landing (`/`)**:
   - Verify the Hero carousel rotates automatically.
   - Verify category navigation pills filter the catalog without reloading.
   - Verify language toggle (`EN` / `FR`) changes UI copy instantly.
2. **Product Detail Page**:
   - Navigate to `/product/:slug`.
   - Test variant selection (Sizes, Colors).
   - Click "Add to Cart" and verify cart badge counter updates.
3. **Cart & Checkout**:
   - Navigate to `/cart` and click "Proceed to Checkout".
   - Fill in a valid US delivery address.
   - Verify that **NO credit card form** appears, and the "Order via WhatsApp" banner is prominent.
   - Click **Submit Order & Open WhatsApp**.
   - Verify the browser opens `https://wa.me/...` with the correctly formatted English/French order message.
4. **Admin Dashboard**:
   - Navigate to `/admin` and log in with your credentials.
   - Check the **Orders** section: verify that the newly submitted test order appears with status `pending_confirmation`.
   - Open the order details and test the **Chat on WhatsApp** and **Send Tracking via WhatsApp** buttons.
