# NiniShop — Store Administrator Guide (CMS & Orders)

Welcome to the **NiniShop Administration Guide**. This guide explains how to manage your catalog, banners, promotions, media, and customer orders.

---

## 1. Accessing the Admin Dashboard

- **URL**: Navigate to `/admin` (or click **Admin** in the footer of your store).
- **Authentication**: Enter your registered admin email and password.
- **Session Security**: The admin panel uses Supabase secure authentication. If your session expires or if you are not authorized, you will automatically be redirected to the login screen.
- **Header Actions**:
  - **View Store**: Instantly opens the public storefront (`/`) in a new tab.
  - **Language Selector**: Switch between English and French for your dashboard interface.
  - **Logout**: Securely ends your administrative session.

---

## 2. Navigating the Dashboard Overview

The main dashboard (`/admin`) provides at-a-glance store performance metrics:
- **Estimated Total of Orders ($)**: Total monetary value of all orders submitted by shoppers (Strictly labeled as *Estimated Value* — remember that NiniShop collects no online payments).
- **Active Orders**: Count of orders currently requiring confirmation or processing (`pending_confirmation` and `processing`).
- **Catalog Products**: Total count of active products available in your shop.
- **Recent Orders Table**: The 5 most recent orders with customer name, item count, total price, status badge, and direct link to order details.

---

## 3. Product & Inventory Management

Access via **Products** (`/admin/products`) in the sidebar.

### 3.1 Adding a New Product
Click **+ Add Product** (`/admin/products/new`). Fill in:
1. **Basic Information**:
   - **Title (English)** & **Title (French)**: Bilingual names displayed in the catalog.
   - **Slug**: URL identifier (e.g. `oversized-cotton-tshirt`).
   - **Category**: Select the category this product belongs to.
   - **SKU**: Stock Keeping Unit for inventory identification (e.g. `TSH-BLK-001`).
2. **Pricing & Inventory**:
   - **Base Price ($)**: The price in USD. The system automatically stores it in cents for precision.
   - **Compare-at Price ($)**: Optional strikethrough original price to indicate a discount.
   - **Stock Quantity**: Number of units available.
   - **In Stock Toggle**: Easily mark an item out-of-stock without deleting it.
   - **Featured Toggle**: Check this to display the product in the homepage Featured section.
3. **Variants (Sizes, Colors, Styles)**:
   - Click **+ Add Variant** to specify size options (e.g., `S`, `M`, `L`, `XL`), colors (e.g., `Black`, `Navy`), or custom attributes.
   - Set specific price adjustments or unique SKUs per variant if needed.
4. **Media & Images**:
   - Add image URLs (from your Media Library or direct hosted links).
   - Set the primary image that appears on the storefront grid.
5. **SEO & Metadata**:
   - Meta title and meta description in both English and French to maximize Google ranking.

### 3.2 1-Click Product Duplication
To quickly create variations of an existing product:
- In the product list, click the **Duplicate** icon next to any product.
- A new draft product is instantly created with copied specifications and images, appending `(Copy)` to the title so you can edit the details rapidly.

---

## 4. Categories Management

Access via **Categories** (`/admin/categories`).
- **Create Category**: Define English and French titles, slug, image banner URL, and display sorting order.
- **Storefront Display**: Active categories appear automatically in the category pill bar on the storefront (`/`) and have their own dedicated filtered route (e.g. `/category/clothing`).

---

## 5. Hero Carousel & Banner Management

Access via **Hero Carousel** (`/admin/slides`).
The storefront displays an animated promotional hero carousel at the top of the shopping page.

- **Desktop & Mobile Media**: Upload separate image URLs for desktop (high resolution) and mobile (portrait optimized) screens.
- **Bilingual Messaging**: Set main titles, subtitle callouts, and badge tags (e.g. `NEW ARRIVAL`, `LIMITED SALE`) in English and French.
- **Call-to-Action Link**: Set where clicks lead (e.g. `/category/shoes` or `/products/summer-dress`).
- **Scheduling**: Define **Start Date** and **End Date**. Banners automatically activate and deactivate on time.
- **Live Preview**: Toggle between Desktop and Mobile preview modes directly in the slide editor to inspect the visual rendering before publishing.

---

## 6. Media Library

Access via **Media Library** (`/admin/media`).
- Central storage for product photos, category icons, and promotional assets.
- Upload images directly to Supabase Storage (`product-images`, `banners`, `media`).
- 1-click **Copy URL** button to instantly paste image URLs into products or slides.
- Search and filter media by filename or tag.

---

## 7. Orders, Payments & Shipping

Access via **Orders** (`/admin/orders`) and **Shipping** (`/admin/shipping`).
Setup (Stripe, Shippo, secrets, webhooks) is described in [PAYMENTS_SHIPPING.md](PAYMENTS_SHIPPING.md).

### 7.1 Order lifecycle
Customers pay by card on Stripe Checkout; shipping is quoted live by Shippo (USPS, UPS, FedEx) and sales tax is computed by Stripe Tax.

| Status | Meaning |
|---|---|
| `pending_payment` | Customer is on the Stripe page; stock is reserved. Cancelled automatically after 31 minutes without payment. |
| `confirmed` | Payment confirmed by Stripe. The label is being bought automatically. |
| `processing` | Label bought, tracking number known. Print the label and pack the order. |
| `shipped` | The carrier scanned the package (from Shippo tracking). |
| `delivered` | Delivered (from Shippo tracking). |
| `cancelled` | Payment failed/expired, or cancelled by an admin (stock restored). |

Payment status (`paid`, `refunded`, `partially_refunded`…) and shipping status (`label_created`, `in_transit`, `action_required`…) are shown separately and can be filtered in the orders list.

### 7.2 Daily routine
1. Open **Shipping**: download the labels of new shipments (`label_created`), print them and pack.
2. Check the dashboard card **Labels needing action**. Open each order, read the error, fix the cause (address, product weight, box) and click **Retry label purchase**.
3. If a shipment shows **Needs review**, Shippo did not answer during the purchase: check the Shippo dashboard first. Only when no label exists, click **Checked: no label was bought**, then retry.

### 7.3 Order page actions
- **Refund via Stripe**: full (leave the amount empty) or partial, with an internal reason. Refunds are never automatic.
- **Void label**: cancels an unused label (the carrier may refuse after pickup).
- **Manual status**: for exceptional cases only. Cancelling restores stock but does not refund.
- The page shows the label cost versus the shipping charged to the customer, the tracking events and the full history.

### 7.4 Product weights
Every product needs a **shipping weight** (per unit, packaging included); variants may override it. Products without weight show a **No weight** badge and cannot be ordered.

---

## 8. Promotions & Coupon Codes

Access via **Promotions** (`/admin/promotions`).
- **Coupon Code**: Define alphanumeric promo codes (e.g. `WELCOME10`, `SUMMER20`).
- **Discount Type**:
  - `percentage`: Deducts a percentage (e.g. 15% off).
  - `fixed_amount`: Deducts a flat USD amount in cents (e.g. \$10.00 off).
- **Minimum Order Requirement**: Set a minimum subtotal required before the coupon applies.
- **Validity Dates**: Set start and end expiration timestamps.
- **Usage Limits**: Restrict how many times a code can be used across all shoppers.

---

## 9. Store Settings

Access via **Settings** (`/admin/settings`).
- **Store Name**: displayed across the storefront.
- **Payment & shipping**: the card in Settings links to **Shipping → Settings** (`/admin/shipping/settings`): ship-from address, offered carriers, rate validity, label format, shipping boxes and the Stripe/Shippo connection test. Secret keys are never shown or edited in the dashboard.
- **Default Currency & Language**: Configured for USD ($) with English primary and French secondary.
- **Section Announcements**:
  - Configure separate announcement strips for **Dishes** and **African Market**; enable each independently.
  - Enter a message in English and/or French; if one translation is empty, the other is used.
  - Optionally add a bilingual button label and an internal path or `http(s)` link.
  - Set optional start and end dates to schedule each announcement. The end date must be later than the start date.
  - Each strip uses the store's dark green and gold colors and can be dismissed by visitors until they reload the page.
