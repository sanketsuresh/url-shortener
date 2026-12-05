import React, { useEffect } from 'react';
import { CheckCircle2, X } from 'lucide-react';

export interface ToastData {
  message: string;
  tone?: 'success' | 'error';
}

export default function Toast({
  toast,
  onClose,
}: {
  toast: ToastData | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!toast) return undefined;
    const timeout = window.setTimeout(onClose, 3600);
    return () => window.clearTimeout(timeout);
  }, [toast, onClose]);

  if (!toast) return null;

  return (
    <div className={`toast toast-${toast.tone || 'success'}`} role="status">
      <CheckCircle2 size={18} />
      <span>{toast.message}</span>
      <button className="icon-button toast-close" type="button" onClick={onClose} aria-label="Dismiss notification">
        <X size={16} />
      </button>
    </div>
  );
}
