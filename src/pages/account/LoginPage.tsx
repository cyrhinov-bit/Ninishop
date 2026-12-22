import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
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

export const LoginPage: React.FC = () => {
  const { i18n } = useTranslation();
  const isFrench = i18n.language.startsWith('fr');
  const { signIn, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/account';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (user) navigate(from, { replace: true });
  }, [user, from, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(accountErrorMessage(err, isFrench));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCard
      title={isFrench ? 'Connexion' : 'Sign in'}
      subtitle={isFrench ? 'Accédez à vos commandes et à vos adresses.' : 'Access your orders and saved addresses.'}
      footer={
        <>
          {isFrench ? 'Pas encore de compte ?' : 'No account yet?'}{' '}
          <Link to="/account/register" state={location.state} className="font-bold text-orange-600 hover:underline">
            {isFrench ? 'Créer un compte' : 'Create an account'}
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <FormMessage tone="error">{error}</FormMessage>}
        <div>
          <label htmlFor="login-email" className={authLabelClass}>E-mail</label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={authInputClass}
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label htmlFor="login-password" className="block text-xs font-bold text-slate-700">
              {isFrench ? 'Mot de passe' : 'Password'}
            </label>
            <Link to="/account/forgot-password" className="text-xs font-semibold text-orange-600 hover:underline">
              {isFrench ? 'Mot de passe oublié ?' : 'Forgot password?'}
            </Link>
          </div>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={authInputClass}
          />
        </div>
        <button type="submit" disabled={submitting} className={authPrimaryButtonClass}>
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>{isFrench ? 'Se connecter' : 'Sign in'}</span>
        </button>
      </form>
    </AuthCard>
  );
};
