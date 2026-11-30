import { create } from 'zustand';
import useWalletStore from './walletStore';
import useTransactionStore from './transactionStore';
import { getMe, logoutUser } from '../services/authService';

// The login token lives in an httpOnly cookie that page scripts cannot read.
// The store only keeps the user's profile, loaded from the server.
const useAuthStore = create((set) => ({
  user: null,
  checking: true,
  loading: false,
  init: async () => {
    try {
      const { data } = await getMe();
      set({ user: data.user, checking: false });
    } catch {
      set({ user: null, checking: false });
    }
  },
  setAuth: ({ user }) => set({ user, checking: false }),
  setUser: (user) => set({ user }),
  logout: async () => {
    try {
      await logoutUser();
    } catch {
      // The cookie expires on its own if this fails.
    }
    useWalletStore.setState({ wallet: null, history: [] });
    useTransactionStore.setState({ transactions: [] });
    set({ user: null });
  },
  setLoading: (loading) => set({ loading }),
}));

export default useAuthStore;
