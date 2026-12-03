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

## 7. Order Processing & WhatsApp Fulfillment

Access via **Orders** (`/admin/orders`).

### 7.1 The Zero-Online-Payment Order Model
NiniShop operates with **zero online credit card processing**:
- Every customer checkout generates a database record with a unique ID (e.g. `NINI-2026-000142`) and initial status `pending_confirmation`.
- Each order is routed to the WhatsApp number configured for its section: Dishes or African Market.
- A mixed cart is split into two separate orders with separate WhatsApp messages. Any coupon discount is allocated between the orders, while the coupon is counted once.

### 7.2 Handling Incoming Orders
1. Open the order in `/admin/orders/:id`.
2. Inspect the **Order Summary**:
   - Customer name, verified US shipping address, email, and phone number.
   - Itemized products, chosen variants (size/color), unit prices, and promo discount applied.
3. **Contacting the Customer**:
   - Click the green **Chat on WhatsApp** button.
   - This opens a WhatsApp direct chat with the customer (`wa.me/<customer-phone>`) pre-populated with their order reference.
   - Confirm delivery address, shipping time, and finalize payment terms directly with the customer.
4. **Updating Order Status**:
   - `pending_confirmation` $\rightarrow$ Newly submitted order awaiting initial contact.
   - `processing` $\rightarrow$ Order confirmed with customer, items being packed.
   - `shipped` $\rightarrow$ Order dispatched with shipping courier.
   - `delivered` $\rightarrow$ Package confirmed received by customer.
   - `cancelled` $\rightarrow$ Order cancelled upon request.
5. **Dispatching Tracking Information**:
   - Enter the Courier Name (e.g. *USPS Priority*, *UPS Ground*, *FedEx*) and the Tracking Number.
   - Click **Send Tracking via WhatsApp** to instantly send the formatted tracking message directly to the customer.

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

## 9. Store Settings & WhatsApp Destinations

Access via **Settings** (`/admin/settings`).
- **Store Name & Contact**: Configure business legal name, support email, and physical operating address.
- **General Store WhatsApp Contact**: Used for the store header and footer; it is separate from the order destinations.
- **Order WhatsApp Destinations**:
  - Set an international WhatsApp number and country code for **Dishes** and **African Market** separately.
  - Use the number preview to confirm each `wa.me` destination. Numbers must normalize to 10–15 digits.
  - Existing store numbers are copied into both destinations when the migration is applied, preserving the previous routing until you configure separate numbers.
- Each order records the destination number used at checkout, so later settings changes do not alter its routing history.
- **Default Currency & Language**: Configured for USD ($) with English primary and French secondary.
- **Section Announcements**:
  - Configure separate announcement strips for **Dishes** and **African Market**; enable each independently.
  - Enter a message in English and/or French; if one translation is empty, the other is used.
  - Optionally add a bilingual button label and an internal path or `http(s)` link.
  - Set optional start and end dates to schedule each announcement. The end date must be later than the start date.
  - Each strip uses the store's dark green and gold colors and can be dismissed by visitors until they reload the page.
