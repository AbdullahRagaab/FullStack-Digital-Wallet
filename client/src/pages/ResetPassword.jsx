import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Input from '../components/Input';
import Button from '../components/Button';
import Toast from '../components/Toast';
import useToast from '../hooks/useToast';
import { resetPassword } from '../services/authService';

const ResetPassword = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const { toast, showToast } = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (password !== confirm) {
      showToast('Passwords do not match', 'error');
      return;
    }
    try {
      setBusy(true);
      await resetPassword({ token, password });
      showToast('Password updated. You can log in now.', 'success');
      setTimeout(() => navigate('/login'), 1200);
    } catch (error) {
      showToast(error.response?.data?.message || 'Could not reset the password', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-slate-900 transition-colors">
      <form onSubmit={handleSubmit} className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-800 p-8 shadow-xl dark:border dark:border-slate-700 transition-colors">
        <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Choose a new password</h1>
        <div className="mt-6 space-y-4">
          <Input label="New password" name="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          <Input label="Confirm new password" name="confirm" type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          <p className="text-xs text-slate-500 dark:text-slate-400">8+ characters with an uppercase letter, a lowercase letter and a number.</p>
          <Button className="w-full" disabled={busy || !token}>
            {busy ? 'Saving...' : 'Save new password'}
          </Button>
          {!token && <p className="text-sm text-rose-600">This reset link is missing its token. Ask for a new one.</p>}
        </div>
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

export default ResetPassword;
