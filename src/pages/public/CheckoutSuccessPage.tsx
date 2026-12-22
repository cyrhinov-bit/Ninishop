import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Clock, Loader2, PackageCheck } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { checkoutService, CheckoutStatus } from '../../services/checkoutService';
import { formatCurrency } from '../../utils/currency';

const POLL_INTERVAL_MS = 2500;
const MAX_POLLS = 24; // ~1 minute

/**
 * Return page after Stripe Checkout. The order is only shown as paid once the
 * server has received Stripe's confirmation (webhook): the redirect alone
 * proves nothing.
 */
export const CheckoutSuccessPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const [searchParams] = useSearchParams();
  const sessionId = searchParams.get('session_id') ?? '';
  const { clearCart } = useCart();
  const { user } = useAuth();

  const [status, setStatus] = useState<CheckoutStatus | null>(null);
  const [error, setError] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const cartCleared = useRef(false);

  useEffect(() => {
    if (!sessionId) {
      setError(true);
      return;
    }
    let cancelled = false;
    let polls = 0;
    let timer: ReturnType<typeof setTimeout>;

    const poll = async () => {
      polls += 1;
      try {
        const next = await checkoutService.getCheckoutStatus(sessionId);
        if (cancelled) return;
        setStatus(next);
        if (['paid', 'processing'].includes(next.paymentStatus) && !cartCleared.current) {
          cartCleared.current = true;
          clearCart();
        }
        if (['paid', 'failed', 'expired', 'refunded', 'partially_refunded'].includes(next.paymentStatus)) return;
      } catch {
        if (cancelled) return;
        if (polls >= 3) {
          setError(true);
          return;
        }
      }
      if (polls >= MAX_POLLS) {
        setTimedOut(true);
        return;
      }
      timer = setTimeout(poll, POLL_INTERVAL_MS);
    };

    poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [sessionId, clearCart]);

  const card = (children: React.ReactNode) => (
    <div className="max-w-xl mx-auto px-4 py-16 flex-1 w-full">
      <div className="bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-sm text-center space-y-5">{children}</div>
    </div>
  );

  if (error) {
    return card(
      <>
        <AlertCircle className="w-12 h-12 text-amber-500 mx-auto" />
        <h1 className="text-xl font-black text-slate-900">
          {isFrench ? 'Nous n’avons pas pu vérifier votre paiement' : 'We could not verify your payment'}
        </h1>
        <p className="text-sm text-slate-600">
          {isFrench
            ? 'Si vous avez été débité, votre commande est bien enregistrée et vous recevrez un e-mail de Stripe. Contactez-nous en cas de doute.'
            : 'If you were charged, your order is recorded and you will receive a receipt from Stripe. Contact us if in doubt.'}
        </p>
        <Link to="/" className="inline-block px-6 py-3 rounded-xl bg-orange-600 text-white text-sm font-bold">
          {isFrench ? 'Retour à la boutique' : 'Back to the store'}
        </Link>
      </>
    );
  }

  const paid = status?.paymentStatus === 'paid';
  const confirming = !status || status.paymentStatus === 'unpaid' || status.paymentStatus === 'processing';

  if (status && (status.paymentStatus === 'failed' || status.paymentStatus === 'expired')) {
    return card(
      <>
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h1 className="text-xl font-black text-slate-900">
          {isFrench ? 'Le paiement n’a pas abouti' : 'The payment did not go through'}
        </h1>
        <p className="text-sm text-slate-600">
          {isFrench
            ? 'Aucun montant n’a été débité et votre commande a été annulée. Votre panier est toujours disponible.'
            : 'You have not been charged and the order was cancelled. Your cart is still available.'}
        </p>
        <Link to="/checkout" className="inline-block px-6 py-3 rounded-xl bg-orange-600 text-white text-sm font-bold">
          {isFrench ? 'Réessayer' : 'Try again'}
        </Link>
      </>
    );
  }

  return card(
    <>
      {paid ? (
        <PackageCheck className="w-14 h-14 text-emerald-600 mx-auto" />
      ) : timedOut ? (
        <Clock className="w-12 h-12 text-amber-500 mx-auto" />
      ) : (
        <Loader2 className="w-12 h-12 text-orange-600 animate-spin mx-auto" />
      )}

      <h1 className="text-2xl font-black text-slate-900 tracking-tight">
        {paid
          ? isFrench ? 'Merci, votre commande est confirmée !' : 'Thank you, your order is confirmed!'
          : isFrench ? 'Confirmation du paiement…' : 'Confirming your payment…'}
      </h1>

      {status && (
        <p className="text-sm text-slate-600">
          {isFrench ? 'Commande' : 'Order'} <span className="font-mono font-black text-slate-900">{status.orderNumber}</span>
          {paid && <> · {formatCurrency(status.totalCents)}</>}
        </p>
      )}

      <p className="text-sm text-slate-600">
        {paid
          ? isFrench
            ? 'Un reçu vous a été envoyé par e-mail. Nous préparons votre colis : le numéro de suivi apparaîtra dès que l’étiquette sera créée.'
            : 'A receipt was sent to your email. We are preparing your package: the tracking number will appear as soon as the label is created.'
          : timedOut
            ? isFrench
              ? 'La confirmation prend plus de temps que prévu. Vous recevrez un e-mail dès que le paiement sera validé.'
              : 'Confirmation is taking longer than usual. You will receive an email as soon as the payment is validated.'
            : confirming
              ? isFrench
                ? 'Merci de patienter quelques secondes, nous attendons la confirmation de Stripe.'
                : 'Please wait a few seconds while we receive Stripe’s confirmation.'
              : ''}
      </p>

      <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
        {user && (
          <Link to="/account" className="px-6 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold">
            {isFrench ? 'Suivre ma commande' : 'Track my order'}
          </Link>
        )}
        <Link to="/" className="px-6 py-3 rounded-xl border border-slate-200 text-slate-700 text-sm font-bold hover:bg-slate-50">
          {isFrench ? 'Continuer mes achats' : 'Continue shopping'}
        </Link>
      </div>
    </>
  );
};
