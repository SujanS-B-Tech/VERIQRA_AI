import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'forest' | 'copper' | 'charcoal' | 'success' | 'warning' | 'danger' | 'info' | 'verdant' | 'amber' | 'cerulean' | 'scarlet';
  size?: 'sm' | 'md';
}

export const Badge: React.FC<BadgeProps> = ({
  children,
  className,
  variant = 'charcoal',
  size = 'md',
  ...props
}) => {
  const baseStyles = 'inline-flex items-center font-medium rounded-full select-none';

  const variantStyles = {
    forest: 'bg-verdant-900/80 text-verdant-300 border border-verdant-700/60',
    copper: 'bg-ink-800/60 text-ink-300 border border-ink-700',
    charcoal: 'bg-ink-800 text-ink-200 border border-ink-700',
    success: 'bg-emerald-950/80 text-emerald-400 border border-emerald-800/60',
    warning: 'bg-amber-950/80 text-amber-400 border border-amber-800/60',
    danger: 'bg-scarlet-950/80 text-scarlet-400 border border-scarlet-800/60',
    info: 'bg-cerulean-950/80 text-cerulean-400 border border-cerulean-800/60',
    verdant: 'bg-verdant-900/80 text-verdant-300 border border-verdant-700/60',
    amber: 'bg-amber-900/80 text-amber-300 border border-amber-700/60',
    cerulean: 'bg-cerulean-900/80 text-cerulean-300 border border-cerulean-700/60',
    scarlet: 'bg-scarlet-900/80 text-scarlet-400 border border-scarlet-800/60',
  };

  const sizeStyles = {
    sm: 'text-[11px] px-2 py-0.5 gap-1',
    md: 'text-xs px-2.5 py-1 gap-1.5',
  };

  return (
    <span className={twMerge(clsx(baseStyles, variantStyles[variant], sizeStyles[size], className))} {...props}>
      {children}
    </span>
  );
};