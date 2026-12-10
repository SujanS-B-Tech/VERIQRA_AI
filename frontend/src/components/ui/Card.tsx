import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'forest-accent' | 'copper-accent' | 'verdant-accent' | 'amber-accent' | 'cerulean-accent';
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  variant = 'default',
  ...props
}) => {
  const baseStyles = 'rounded-xl border transition-colors';

  const variantStyles = {
    default: 'bg-ink-900 border-ink-800 text-ivory-100',
    elevated: 'bg-ink-900/80 backdrop-blur-md border-ink-700/70 shadow-md text-ivory-100',
    'forest-accent': 'bg-ink-900 border-verdant-800/60 text-ivory-100',
    'copper-accent': 'bg-ink-900 border-amber-700/50 text-ivory-100',
    'verdant-accent': 'bg-verdant-950/30 border-verdant-800/60 text-verdant-100',
    'amber-accent': 'bg-amber-950/30 border-amber-800/60 text-amber-100',
    'cerulean-accent': 'bg-cerulean-950/30 border-cerulean-800/60 text-cerulean-100',
  };

  return (
    <div className={twMerge(clsx(baseStyles, variantStyles[variant], className))} {...props}>
      {children}
    </div>
  );
};

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <div className={twMerge('px-6 py-4 border-b border-ink-800 flex items-center justify-between gap-4', className)} {...props}>
      {children}
    </div>
  );
};

export const CardTitle: React.FC<React.HTMLAttributes<HTMLHeadingElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <h3 className={twMerge('text-base font-semibold text-ivory-50 tracking-tight flex items-center gap-2', className)} {...props}>
      {children}
    </h3>
  );
};

export const CardDescription: React.FC<React.HTMLAttributes<HTMLParagraphElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <p className={twMerge('text-xs text-ink-300 mt-0.5', className)} {...props}>
      {children}
    </p>
  );
};

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <div className={twMerge('p-6', className)} {...props}>
      {children}
    </div>
  );
};

export const CardFooter: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({
  children,
  className,
  ...props
}) => {
  return (
    <div className={twMerge('px-6 py-3.5 border-t border-ink-800 bg-ink-950/40 rounded-b-xl flex items-center justify-between text-xs text-ink-300', className)} {...props}>
      {children}
    </div>
  );
};