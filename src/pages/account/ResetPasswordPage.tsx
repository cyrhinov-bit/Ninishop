import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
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

const MIN_PASSWORD_LENGTH = 8;

/**
 * Target of the reset link. Supabase signs the user in from the link (event
 * PASSWORD_RECOVERY); this page then lets them choose a new password.
 */
export const ResetPasswordPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const { user, loading, updatePassword } = useAuth();
  const navigate = useNavigate();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(
        isFrench
          ? `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`
          : `The password must be at least ${MIN_PASSWORD_LENGTH} characters long.`
      );
      return;
    }
    if (password !== confirmPassword) {
      setError(isFrench ? 'Les deux mots de passe ne correspondent pas.' : 'The two passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await updatePassword(password);
      navigate('/account', { replace: true, state: { passwordUpdated: true } });
    } catch (err) {
      setError(accountErrorMessage(err, isFrench));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
      </div>
    );
  }

  if (!user) {
    return (
      <AuthCard title={isFrench ? 'Lien expiré' : 'Link expired'}>
        <div className="space-y-4 text-center">
          <p className="text-sm text-slate-600">
            {isFrench
              ? 'Ce lien de réinitialisation est invalide ou a expiré. Demandez-en un nouveau.'
              : 'This reset link is invalid or has expired. Please request a new one.'}
          </p>
          <Link to="/account/forgot-password" className={authPrimaryButtonClass}>
            {isFrench ? 'Recevoir un nouveau lien' : 'Get a new link'}
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={isFrench ? 'Nouveau mot de passe' : 'New password'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <FormMessage tone="error">{error}</FormMessage>}
        <div>
          <label htmlFor="reset-password" className={authLabelClass}>{isFrench ? 'Nouveau mot de passe' : 'New password'}</label>
          <input
            id="reset-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={authInputClass}
          />
        </div>
        <div>
          <label htmlFor="reset-confirm" className={authLabelClass}>{isFrench ? 'Confirmer' : 'Confirm'}</label>
          <input
            id="reset-confirm"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={authInputClass}
          />
        </div>
        <button type="submit" disabled={submitting} className={authPrimaryButtonClass}>
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{isFrench ? 'Enregistrer' : 'Save'}</span>
        </button>
      </form>
    </AuthCard>
  );
};
