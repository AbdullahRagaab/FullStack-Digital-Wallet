import useAuthStore from '../store/authStore';
import useThemeStore from '../store/themeStore';
import Button from '../components/Button';

const Settings = () => {
  const user = useAuthStore((state) => state.user);
  const { isDarkMode, toggleDarkMode } = useThemeStore();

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
    </div>
  );
};

export default Settings;
