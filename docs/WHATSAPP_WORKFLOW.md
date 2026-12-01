# NiniShop — WhatsApp Order Architecture & Protocol

This document details the architecture, data structures, message templates, and transmission mechanisms powering **NiniShop's Zero-Online-Payment WhatsApp Ordering Workflow**.

---

## 1. Architectural Principles

1. **Zero Financial Transaction Processing**:
   - The platform never solicits, collects, or stores credit card numbers, CVVs, expiration dates, or bank account credentials.
   - Payment webhooks, merchant gateway SDKs (Stripe, PayPal, Adyen), and "paid" status badges are completely excluded from the codebase.
2. **Order Integrity & Verification**:
   - Total prices are never trusted from the client side alone. The server/service recalculates item pricing based on verified database prices in cents (`base_price_cents`).
   - Every order receives a unique, sequential order identifier (`NINI-YYYY-XXXXXX`).
3. **Frictionless Customer Handover**:
   - Shoppers review an itemized cart, enter standard US delivery details, and submit their order in 1 click.
   - The order is persisted in the database as `pending_confirmation`, and the shopper is redirected to WhatsApp with their order summary pre-formatted.
4. **Direct Merchant-Customer Relationship**:
   - The merchant confirms stock availability, delivery schedule, and arranges payment terms (e.g. Cash on Delivery, Zelle, invoice, or wire transfer) directly with the customer on WhatsApp.

---

## 2. Order Submission Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Shopper
    participant Web as NiniShop Client
    participant API as Supabase (orderService)
    participant WA as WhatsApp (wa.me)
    actor Admin as Store Merchant

    Customer->>Web: Add items to Cart & Click Checkout
    Customer->>Web: Enter Shipping Info & Optional Promo Code
    Customer->>Web: Click "Submit Order & Open WhatsApp"
    Web->>API: createOrder(orderPayload)
    Note over API: Recalculate price in cents<br/>Generate ID: NINI-2026-XXXXXX<br/>Set status: pending_confirmation
    API-->>Web: Return Saved Order Object
    Web->>Web: Clear local cart
    Web->>WA: Open https://wa.me/{phone}?text={encodedMessage}
    WA->>Admin: Receive Order Summary Message
    Admin->>Customer: Reply to confirm order & delivery
```

---

## 3. Sequential Order ID Generation

Orders use a standardized, human-readable reference format:
`NINI-{YEAR}-{COUNTER:6}`

Examples:
- `NINI-2026-000001`
- `NINI-2026-000042`
- `NINI-2026-001289`

This format guarantees:
- Easy verbal reference when chatting on WhatsApp.
- Date sorting and collision resistance.
- Immediate recognition of the NiniShop brand.

---

## 4. Bilingual Message Specification (Prompt Spec 11.4)

Order messages are constructed strictly according to the approved bilingual templates in `src/services/whatsappService.ts`.

### 4.1 English Format (`en`)

```text
🛍️ *NEW ORDER ON NINISHOP*
Order Reference: NINI-2026-000042
Date: 11/30/2026, 2:30 PM

*Customer Details:*
• Name: Jane Doe
• Phone: (555) 234-5678
• Email: jane.doe@example.com
• Address: 123 Fashion Blvd, Apt 4B, New York, NY 10001, United States

*Items Ordered:*
• Oversized Cotton T-Shirt (Size: L, Color: Black) x 2 — $70.00
• Classic Leather Sneakers (Size: 10) x 1 — $89.99

*Order Summary:*
• Subtotal: $159.99
• Shipping: FREE
• Promo Code (WELCOME10): -$16.00
• *Total Estimated: $143.99*

*Customer Notes:*
Please deliver before 5 PM if possible.

----------------------------------
_Thank you for choosing NiniShop! We will confirm your order and delivery details shortly._
```

### 4.2 French Format (`fr`)

```text
🛍️ *NOUVELLE COMMANDE SUR NINISHOP*
Référence : NINI-2026-000042
Date : 30/11/2026 à 14:30

*Détails du client :*
• Nom : Jane Doe
• Téléphone : (555) 234-5678
• Email : jane.doe@example.com
• Adresse : 123 Fashion Blvd, Apt 4B, New York, NY 10001, États-Unis

*Articles commandés :*
• Oversized Cotton T-Shirt (Taille: L, Couleur: Noir) x 2 — 70,00 $
• Classic Leather Sneakers (Taille: 10) x 1 — 89,99 $

*Récapitulatif de la commande :*
• Sous-total : 159,99 $
• Livraison : GRATUITE
• Code Promo (WELCOME10) : -16,00 $
• *Total estimé : 143,99 $*

*Instructions du client :*
Merci de livrer avant 17h si possible.

----------------------------------
_Merci d'avoir choisi NiniShop ! Nous confirmerons votre commande et les détails de livraison très rapidement._
```

---

## 5. Multi-Device Fallbacks & Redirection

To ensure 100% message delivery across desktop browsers, smartphones, tablets, and restricted webviews, the checkout interface (`CheckoutPage.tsx`) implements a 3-tier delivery mechanism:

1. **Direct Universal Link (wa.me)**:
   - Constructs `https://wa.me/{cleanPhone}?text={encodedText}`.
   - On iOS & Android, this automatically launches the native WhatsApp application.
   - On Desktop browsers, this routes to the WhatsApp Web landing page.
2. **WhatsApp Web Direct Fallback**:
   - Secondary button: `https://web.whatsapp.com/send?phone={cleanPhone}&text={encodedText}`.
   - Guarantees immediate launch for desktop users using WhatsApp Web in Chrome, Safari, Edge, or Firefox.
3. **1-Click Copy Order Text**:
   - Dedicated fallback button: Copies the entire formatted order text to the clipboard.
   - Shows a notification allowing the customer to manually paste it into any chat channel if their browser blocks popup redirection.

---

## 6. Merchant Order Tracking & Notification Dispatch

From the Admin Order Detail screen (`/admin/orders/:id`), the store merchant can execute post-checkout communication with one click:

### 6.1 Direct Customer Chat
- Generates a link to the customer's phone number with context:
  `Hello Jane, regarding your NiniShop order NINI-2026-000042...`

### 6.2 Tracking Dispatch
When an order status is updated to `shipped`:
- The merchant inputs the courier name (e.g. *USPS*, *UPS*) and tracking number (e.g. `9400111899562537612345`).
- Clicking **Send Tracking via WhatsApp** dispatches the formatted message:

```text
📦 *NINISHOP ORDER UPDATE*
Order Reference: NINI-2026-000042
Status: Shipped

Your package has been dispatched via USPS Priority!
Tracking Number: 9400111899562537612345

Track your delivery here:
https://tools.usps.com/go/TrackConfirmAction?tLabels=9400111899562537612345

Thank you for shopping with NiniShop!
```
