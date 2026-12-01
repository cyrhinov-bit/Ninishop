import { Order } from '../types/order';
import { formatCurrency, cleanPhoneNumber } from '../utils/currency';

export const whatsappService = {
  /**
   * Generates structured WhatsApp message matching Master Prompt specifications
   */
  generateOrderMessage(order: Order, isFrench: boolean = false): string {
    const address = order.shipping_address;
    const subtotalFormatted = formatCurrency(order.subtotal_cents);
    const totalFormatted = formatCurrency(order.estimated_total_cents);

    if (isFrench) {
      const itemsList = order.items
        .map((item, idx) => {
          const variantStr = item.variant_name_snapshot ? `\n   Variante : ${item.variant_name_snapshot}` : '';
          return `${idx + 1}. Produit : ${item.product_name_snapshot}${variantStr}
   Quantité : ${item.quantity}
   Prix unitaire : ${formatCurrency(item.unit_price_cents)}
   Total : ${formatCurrency(item.total_price_cents)}`;
        })
        .join('\n\n');

      return `Bonjour A Côté,

Je souhaite passer la commande suivante :

COMMANDE : ${order.order_number}

INFORMATIONS CLIENT
Nom : ${address.lastName}
Prénom : ${address.firstName}
Téléphone : ${address.phone}
Email : ${address.email || 'Non renseigné'}

ADRESSE DE LIVRAISON
Adresse : ${address.addressLine1}${address.addressLine2 ? `, ${address.addressLine2}` : ''}
Ville : ${address.city}
État : ${address.state}
ZIP Code : ${address.zipCode}
Pays : ${address.country || 'United States'}

ARTICLES COMMANDÉS
${itemsList}

Sous-total : ${subtotalFormatted}
Promotion : ${order.discount_cents > 0 ? `-${formatCurrency(order.discount_cents)}` : 'Aucune'}
Livraison estimée : À confirmer par A Côté
Taxes : À confirmer si applicable
TOTAL ESTIMÉ : ${totalFormatted} USD
${address.notes ? `\nCommentaire : ${address.notes}` : ''}

Merci de confirmer la disponibilité et les modalités de livraison.`;
    }

    // Default English message
    const itemsList = order.items
      .map((item, idx) => {
        const variantStr = item.variant_name_snapshot ? `\n   Variant: ${item.variant_name_snapshot}` : '';
        return `${idx + 1}. Product: ${item.product_name_snapshot}${variantStr}
   Quantity: ${item.quantity}
   Unit Price: ${formatCurrency(item.unit_price_cents)}
   Total: ${formatCurrency(item.total_price_cents)}`;
      })
      .join('\n\n');

    return `Hello A Côté,

I would like to place the following order:

ORDER: ${order.order_number}

CUSTOMER INFORMATION
Name: ${address.lastName}
First Name: ${address.firstName}
Phone: ${address.phone}
Email: ${address.email || 'Not provided'}

SHIPPING ADDRESS
Address: ${address.addressLine1}${address.addressLine2 ? `, ${address.addressLine2}` : ''}
City: ${address.city}
State: ${address.state}
ZIP Code: ${address.zipCode}
Country: ${address.country || 'United States'}

ORDERED ITEMS
${itemsList}

Subtotal: ${subtotalFormatted}
Discount: ${order.discount_cents > 0 ? `-${formatCurrency(order.discount_cents)}` : 'None'}
Estimated Shipping: To be confirmed by A Côté
Taxes: To be confirmed if applicable
ESTIMATED TOTAL: ${totalFormatted} USD
${address.notes ? `\nSpecial Instructions: ${address.notes}` : ''}

Thank you for confirming availability and delivery details.`;
  },

  /**
   * Constructs wa.me click-to-chat URL
   */
  buildWhatsAppUrl(phone: string, message: string): string {
    const cleanPhone = cleanPhoneNumber(phone);
    const encodedMessage = encodeURIComponent(message);
    return `https://wa.me/${cleanPhone}?text=${encodedMessage}`;
  },

  /**
   * Constructs web.whatsapp.com URL fallback
   */
  buildWhatsAppWebUrl(phone: string, message: string): string {
    const cleanPhone = cleanPhoneNumber(phone);
    const encodedMessage = encodeURIComponent(message);
    return `https://web.whatsapp.com/send?phone=${cleanPhone}&text=${encodedMessage}`;
  },
};
