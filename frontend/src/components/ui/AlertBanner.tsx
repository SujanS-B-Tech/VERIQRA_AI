import React from 'react';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';

interface AlertBannerProps {
  variant: 'error' | 'success';
  message: string;
  onDismiss?: () => void;
}

export const AlertBanner: React.FC<AlertBannerProps> = ({ variant, message, onDismiss }) => {
  const isError = variant === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 text-xs ${
        isError
          ? 'bg-rose-950/40 border-rose-800/70 text-rose-200'
          : 'bg-emerald-950/40 border-emerald-800/70 text-emerald-200'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {isError ? (
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
        ) : (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        )}
        <span className="break-words">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 rounded hover:bg-charcoal-800/60 transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};
