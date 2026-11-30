import { useCallback, useRef, useState } from 'react';

const useToast = () => {
  const [toast, setToast] = useState(null);
  const timer = useRef(null);

  const showToast = useCallback((message, type = 'info') => {
    // A newer toast replaces the old one, and the old timer must not hide it early.
    clearTimeout(timer.current);
    setToast({ message, type });
    timer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  return { toast, showToast };
};

export default useToast;
