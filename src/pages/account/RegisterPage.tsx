import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2, MailCheck } from 'lucide-react';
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

export const RegisterPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const { signUp, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/account';

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null);

  useEffect(() => {
    if (user) navigate(from, { replace: true });
  }, [user, from, navigate]);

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
      const { needsConfirmation } = await signUp(email.trim(), password, fullName.trim());
      if (needsConfirmation) setConfirmationSentTo(email.trim());
    } catch (err) {
      setError(accountErrorMessage(err, isFrench));
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmationSentTo) {
    return (
      <AuthCard title={isFrench ? 'Vérifiez vos e-mails' : 'Check your inbox'}>
        <div className="text-center space-y-3">
          <MailCheck className="w-10 h-10 text-emerald-600 mx-auto" />
          <p className="text-sm text-slate-600">
            {isFrench
              ? `Nous avons envoyé un lien de confirmation à ${confirmationSentTo}. Cliquez dessus pour activer votre compte.`
              : `We sent a confirmation link to ${confirmationSentTo}. Click it to activate your account.`}
          </p>
          <p className="text-xs text-slate-400">
            {isFrench ? 'Pensez à regarder dans vos courriers indésirables.' : 'Remember to check your spam folder.'}
          </p>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title={isFrench ? 'Créer un compte' : 'Create an account'}
      subtitle={
        isFrench
          ? 'Suivez vos commandes et commandez plus vite. Le compte reste facultatif.'
          : 'Track your orders and check out faster. An account is optional.'
      }
      footer={
        <>
          {isFrench ? 'Déjà un compte ?' : 'Already have an account?'}{' '}
          <Link to="/account/login" state={location.state} className="font-bold text-orange-600 hover:underline">
            {isFrench ? 'Se connecter' : 'Sign in'}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <FormMessage tone="error">{error}</FormMessage>}
        <div>
          <label htmlFor="register-name" className={authLabelClass}>{isFrench ? 'Nom complet' : 'Full name'}</label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            required
            maxLength={120}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className={authInputClass}
          />
        </div>
        <div>
          <label htmlFor="register-email" className={authLabelClass}>E-mail</label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={authInputClass}
          />
        </div>
        <div>
          <label htmlFor="register-password" className={authLabelClass}>{isFrench ? 'Mot de passe' : 'Password'}</label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={authInputClass}
          />
          <p className="text-[11px] text-slate-400 mt-1">
            {isFrench ? `Au moins ${MIN_PASSWORD_LENGTH} caractères.` : `At least ${MIN_PASSWORD_LENGTH} characters.`}
          </p>
        </div>
        <div>
          <label htmlFor="register-confirm" className={authLabelClass}>
            {isFrench ? 'Confirmer le mot de passe' : 'Confirm password'}
          </label>
          <input
            id="register-confirm"
            type="password"
            autoComplete="new-password"
            required
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className={authInputClass}
          />
        </div>
        <p className="text-[11px] text-slate-500">
          {isFrench ? 'En créant un compte, vous acceptez notre ' : 'By creating an account, you accept our '}
          <Link to="/privacy" className="underline">{isFrench ? 'politique de confidentialité' : 'privacy policy'}</Link>.
        </p>
        <button type="submit" disabled={submitting} className={authPrimaryButtonClass}>
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{isFrench ? 'Créer mon compte' : 'Create my account'}</span>
        </button>
      </form>
    </AuthCard>
  );
};
