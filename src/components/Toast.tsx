import React from 'react';
import { X } from 'lucide-react';
import { useStore } from '../store/useStore';

const Toast: React.FC = () => {
  const { toasts, removeToast } = useStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none px-4 w-full max-w-md">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto liquid-glass-dock pl-4 pr-2.5 py-2 rounded-full flex items-center gap-3 text-[13px] font-medium text-white shadow-xl"
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => removeToast(toast.id)}
            aria-label="Dismiss"
            className="w-6 h-6 rounded-full hover:bg-white/15 inline-flex items-center justify-center text-white/65 hover:text-white cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      ))}
    </div>
  );
};

export default Toast;