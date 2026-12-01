import { Order } from '../types/order';
import { cleanPhoneNumber } from '../utils/currency';

export const notificationService = {
  /**
   * Generates WhatsApp message to notify customer that their order has been confirmed
   */
  buildOrderConfirmedWhatsAppUrl(order: Order, isFrench: boolean = false): string {
    const customerPhone = cleanPhoneNumber(order.customer_phone);
    const text = isFrench
      ? `Bonjour ${order.shipping_address.firstName}, votre commande A Côté #${order.order_number} est désormais CONFIRMÉE ! Nous préparons soigneusement votre colis.`
      : `Hello ${order.shipping_address.firstName}, your A Côté order #${order.order_number} is now CONFIRMED! We are currently preparing your package.`;

    return `https://wa.me/${customerPhone}?text=${encodeURIComponent(text)}`;
  },

  /**
   * Generates WhatsApp message to notify customer that their order has been shipped with tracking
   */
  buildOrderShippedWhatsAppUrl(
    order: Order,
    carrier: string,
    trackingNumber: string,
    isFrench: boolean = false
  ): string {
    const customerPhone = cleanPhoneNumber(order.customer_phone);
    const text = isFrench
      ? `Bonjour ${order.shipping_address.firstName}, bonne nouvelle ! Votre commande A Côté #${order.order_number} a été EXPÉDIÉE.\n\nTransporteur : ${carrier || 'USPS'}\nNuméro de suivi : ${trackingNumber}\n\nMerci de votre confiance !`
      : `Hello ${order.shipping_address.firstName}, great news! Your A Côté order #${order.order_number} has been SHIPPED.\n\nCarrier: ${carrier || 'USPS'}\nTracking Number: ${trackingNumber}\n\nThank you for shopping with A Côté!`;

    return `https://wa.me/${customerPhone}?text=${encodeURIComponent(text)}`;
  },

  /**
   * Email Template builder (ready for Resend / Supabase Edge Functions)
   */
  generateOrderEmailHtml(order: Order, isFrench: boolean = false): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <style>
            body { font-family: 'Inter', sans-serif; background: #f8fafc; color: #0f172a; padding: 20px; }
            .card { background: #ffffff; border-radius: 16px; padding: 30px; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; }
            .header { border-bottom: 2px solid #f97316; padding-bottom: 15px; margin-bottom: 20px; }
            .badge { background: #ffedd5; color: #c2410c; padding: 4px 10px; border-radius: 999px; font-size: 12px; font-weight: bold; }
          </style>
        </head>
        <body>
          <div class="card">
            <div class="header">
              <h2>A Côté - ${isFrench ? 'Récapitulatif de Commande' : 'Order Confirmation'}</h2>
              <span class="badge">${order.order_number}</span>
            </div>
            <p>${isFrench ? 'Bonjour' : 'Hello'} <strong>${order.customer_name}</strong>,</p>
            <p>${isFrench ? 'Votre commande a été enregistrée avec succès.' : 'Your order has been recorded successfully.'}</p>
            <p><strong>Total:</strong> ${order.currency} $${(order.estimated_total_cents / 100).toFixed(2)}</p>
          </div>
        </body>
      </html>
    `;
  },
};
