import React from 'react';
import { AlertCircle, CheckCircle2, ShieldCheck, Clock, FileText, X } from 'lucide-react';

interface AlertBannerProps {
  variant: 'error' | 'success' | 'warning' | 'info';
  message: string;
  onDismiss?: () => void;
  action?: { label: string; onClick: () => void };
}

const variantConfig: Record<
  NonNullable<AlertBannerProps['variant']>,
  {
    bg: string;
    border: string;
    text: string;
    icon: React.ElementType;
    iconColor: string;
  }
> = {
  error: {
    bg: 'bg-scarlet-950/40',
    border: 'border-scarlet-800/70',
    text: 'text-scarlet-200',
    icon: AlertCircle,
    iconColor: 'text-scarlet-400',
  },
  success: {
    bg: 'bg-emerald-950/40',
    border: 'border-emerald-800/70',
    text: 'text-emerald-200',
    icon: CheckCircle2,
    iconColor: 'text-emerald-400',
  },
  warning: {
    bg: 'bg-amber-950/40',
    border: 'border-amber-800/70',
    text: 'text-amber-200',
    icon: Clock,
    iconColor: 'text-amber-400',
  },
  info: {
    bg: 'bg-cerulean-950/40',
    border: 'border-cerulean-800/70',
    text: 'text-cerulean-200',
    icon: ShieldCheck,
    iconColor: 'text-cerulean-400',
  },
};

export const AlertBanner: React.FC<AlertBannerProps> = ({ variant = 'info', message, onDismiss, action }) => {
  const config = variantConfig[variant];
  const Icon = config.icon;

  return (
    <div
      role={variant === 'error' ? 'alert' : 'status'}
      className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 text-xs ${config.bg} ${config.border} ${config.text}`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <Icon className="w-4 h-4 shrink-0 mt-0.5" />
        <span className="break-words">{message}</span>
      </div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="px-2.5 py-1.5 rounded-lg text-xs font-medium underline-offset-2 hover:underline transition-colors"
        >
          {action.label}
        </button>
      )}
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 rounded-lg hover:bg-ink-800/60 transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};