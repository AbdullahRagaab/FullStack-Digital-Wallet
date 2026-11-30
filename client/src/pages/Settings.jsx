import { useState } from 'react';
import useAuthStore from '../store/authStore';
import useThemeStore from '../store/themeStore';
import Button from '../components/Button';
import Input from '../components/Input';
import Toast from '../components/Toast';
import useToast from '../hooks/useToast';
import { changePassword, updateProfile } from '../services/authService';

const card = 'rounded-2xl bg-white dark:bg-slate-800 p-6 shadow dark:border dark:border-slate-700 transition-colors';

const Settings = () => {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const { isDarkMode, toggleDarkMode } = useThemeStore();
  const { toast, showToast } = useToast();
  const [profile, setProfile] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState('');

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      setBusy('profile');
      const { data } = await updateProfile(profile);
      setUser(data.user);
      showToast('Profile saved', 'success');
    } catch (error) {
      showToast(error.response?.data?.message || 'Could not save the profile', 'error');
    } finally {
      setBusy('');
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirm) {
      showToast('New passwords do not match', 'error');
      return;
    }
    try {
      setBusy('password');
      await changePassword({ currentPassword: passwords.currentPassword, newPassword: passwords.newPassword });
      setPasswords({ currentPassword: '', newPassword: '', confirm: '' });
      showToast('Password changed. Other devices were signed out.', 'success');
    } catch (error) {
      showToast(error.response?.data?.message || 'Could not change the password', 'error');
    } finally {
      setBusy('');
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-slate-900 dark:text-white">Settings</h1>
      <div className="rounded-2xl bg-white dark:bg-slate-800 p-6 shadow dark:border dark:border-slate-700 transition-colors">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Account</p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase text-slate-400 dark:text-slate-500">Name</dt>
            <dd className="text-slate-900 dark:text-white">{user?.name}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-slate-400 dark:text-slate-500">Email</dt>
            <dd className="text-slate-900 dark:text-white">{user?.email}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase text-slate-400 dark:text-slate-500">Role</dt>
            <dd className="capitalize text-slate-900 dark:text-white">{user?.role}</dd>
          </div>
        </dl>
      </div>
      <form onSubmit={saveProfile} className={card}>
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Edit profile</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Input label="Name" name="name" required value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} />
          <Input label="Phone" name="phone" required value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
        </div>
        <Button className="mt-4" disabled={busy === 'profile'}>
          {busy === 'profile' ? 'Saving...' : 'Save profile'}
        </Button>
      </form>
      <form onSubmit={savePassword} className={card}>
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Change password</p>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <Input label="Current password" name="currentPassword" type="password" required value={passwords.currentPassword} onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })} />
          <Input label="New password" name="newPassword" type="password" required value={passwords.newPassword} onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })} />
          <Input label="Confirm new password" name="confirm" type="password" required value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} />
        </div>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">8+ characters with an uppercase letter, a lowercase letter and a number.</p>
        <Button className="mt-4" disabled={busy === 'password'}>
          {busy === 'password' ? 'Saving...' : 'Change password'}
        </Button>
      </form>
      <div className="rounded-2xl bg-white dark:bg-slate-800 p-6 shadow dark:border dark:border-slate-700 transition-colors">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">Appearance</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">Switch between light and dark mode.</p>
          </div>
          <Button variant="secondary" onClick={toggleDarkMode}>
            {isDarkMode ? 'Use light mode' : 'Use dark mode'}
          </Button>
        </div>
      </div>
      <Toast toast={toast} />
    </div>
  );
};

export default Settings;
