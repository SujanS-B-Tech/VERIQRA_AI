import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'elevated' | 'forest-accent' | 'copper-accent';
}

export const Card: React.FC<CardProps> = ({
  children,
  className,
  variant = 'default',
  ...props
}) => {
  const baseStyles = 'rounded-xl border transition-colors';

  const variantStyles = {
    default: 'bg-charcoal-900 border-charcoal-800 text-ivory-100',
    elevated: 'bg-charcoal-850 border-charcoal-700/80 shadow-md text-ivory-100',
    'forest-accent': 'bg-charcoal-900 border-forest-800/80 text-ivory-100',
    'copper-accent': 'bg-charcoal-900 border-copper-700/60 text-ivory-100',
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
    <div className={twMerge('px-6 py-4 border-b border-charcoal-800 flex items-center justify-between', className)} {...props}>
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
    <p className={twMerge('text-xs text-charcoal-300 mt-0.5', className)} {...props}>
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
    <div className={twMerge('px-6 py-3.5 border-t border-charcoal-800 bg-charcoal-950/40 rounded-b-xl flex items-center justify-between text-xs text-charcoal-400', className)} {...props}>
      {children}
    </div>
  );
};

