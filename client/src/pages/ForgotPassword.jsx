import { useState } from 'react';
import { Link } from 'react-router-dom';
import Input from '../components/Input';
import Button from '../components/Button';
import Toast from '../components/Toast';
import useToast from '../hooks/useToast';
import { forgotPassword } from '../services/authService';

const ForgotPassword = () => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const { toast, showToast } = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setBusy(true);
      await forgotPassword({ email });
      setSent(true);
    } catch (error) {
      showToast(error.response?.data?.message || 'Could not send the request', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-slate-900 transition-colors">
      <form onSubmit={handleSubmit} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-800 p-8 shadow-xl dark:border dark:border-slate-700 transition-colors">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Forgot password</h1>
        {sent ? (
          <p className="mt-4 text-sm text-slate-600 dark:text-slate-300" role="status">
            If that email has an account, a reset link is on its way. The link works once and expires in 30 minutes.
          </p>
        ) : (
          <div className="mt-6 space-y-4">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Enter your email and we will send you a link to choose a new password.
            </p>
            <Input label="Email" name="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            <Button className="w-full" disabled={busy}>
              {busy ? 'Sending...' : 'Send reset link'}
            </Button>
          </div>
        )}
        <p className="mt-6 text-center text-sm">
          <Link to="/login" className="text-brand-600 dark:text-brand-400">
            Back to login
          </Link>
        </p>
      </form>
      <Toast toast={toast} />
    </div>
  );
};

export default ForgotPassword;
