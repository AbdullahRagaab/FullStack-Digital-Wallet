import { Navigate, Outlet } from 'react-router-dom';
import useAuthStore from '../store/authStore';
import Loader from './Loader';

const ProtectedRoute = ({ roles }) => {
  const { user, checking } = useAuthStore();
  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100 dark:bg-slate-900">
        <Loader />
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Outlet />;
};

export default ProtectedRoute;
