import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { accountErrorMessage } from '../../services/accountService';
import {
  AuthCard,
  FormMessage,
  authInputClass,
  authLabelClass,
  authPrimaryButtonClass,
} from '../../components/account/AuthCard';

export const ForgotPasswordPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const { requestPasswordReset } = useAuth();

  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await requestPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(accountErrorMessage(err, isFrench));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCard
      title={isFrench ? 'Mot de passe oublié' : 'Forgot password'}
      subtitle={
        isFrench
          ? 'Saisissez votre e-mail : nous vous enverrons un lien pour choisir un nouveau mot de passe.'
          : 'Enter your email and we will send you a link to choose a new password.'
      }
      footer={
        <Link to="/account/login" className="font-bold text-orange-600 hover:underline">
          {isFrench ? 'Retour à la connexion' : 'Back to sign in'}
        </Link>
      }
    >
      {sent ? (
        // Same message whether or not the email has an account, so the form
        // cannot be used to find out who is a customer.
        <FormMessage tone="success">
          {isFrench
            ? 'Si un compte existe avec cet e-mail, un lien de réinitialisation vient de vous être envoyé.'
            : 'If an account exists for this email, a reset link has just been sent.'}
        </FormMessage>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <FormMessage tone="error">{error}</FormMessage>}
          <div>
            <label htmlFor="forgot-email" className={authLabelClass}>E-mail</label>
            <input
              id="forgot-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={authInputClass}
            />
          </div>
          <button type="submit" disabled={submitting} className={authPrimaryButtonClass}>
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{isFrench ? 'Envoyer le lien' : 'Send the link'}</span>
          </button>
        </form>
      )}
    </AuthCard>
  );
};
