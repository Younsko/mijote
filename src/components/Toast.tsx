import React from 'react';
import { Check, Info, AlertCircle, X } from 'lucide-react';
import { useKitchen } from '../store/KitchenContext';

export const Toast: React.FC = () => {
  const { state, dispatch } = useKitchen();
  const toast = state.toast;

  if (!toast) return null;

  const Icon =
    toast.tone === 'success'
      ? Check
      : toast.tone === 'error'
        ? AlertCircle
        : Info;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 animate-fade-up"
    >
      <div className="flex items-center gap-2.5 rounded-full bg-[#151515] text-white px-4 py-2.5 text-sm font-medium shadow-xl">
        <Icon className="h-4 w-4 text-[#FBD160] shrink-0" />
        <span>{toast.text}</span>
        <button
          type="button"
          onClick={() => dispatch({ type: 'DISMISS_TOAST' })}
          aria-label="Fermer la notification"
          className="ml-1 rounded-full p-0.5 text-white/70 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};
