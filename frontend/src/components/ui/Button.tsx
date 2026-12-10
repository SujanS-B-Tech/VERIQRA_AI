import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'copper' | 'outline' | 'ghost' | 'danger' | 'verdant' | 'cerulean';
  size?: 'sm' | 'md' | 'lg';
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  className,
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  leftIcon,
  rightIcon,
  ...props
}) => {
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-lg transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-ink-950 disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const variantStyles = {
    primary: 'bg-verdant-700 hover:bg-verdant-600 text-ivory-50 border border-verdant-600 focus:ring-verdant-500 shadow-sm',
    secondary: 'bg-ink-800 hover:bg-ink-700 text-ivory-100 border border-ink-700 focus:ring-ink-600',
    copper: 'bg-amber-500 hover:bg-amber-400 text-ivory-50 border border-amber-600 focus:ring-amber-400 shadow-sm',
    outline: 'bg-transparent hover:bg-ink-800 text-ivory-200 border border-ink-700 focus:ring-cerulean-500',
    ghost: 'bg-transparent hover:bg-ink-850 text-ivory-300 hover:text-ivory-100 focus:ring-ink-700',
    danger: 'bg-scarlet-900/80 hover:bg-scarlet-800 text-scarlet-100 border border-scarlet-700 focus:ring-scarlet-600',
    verdant: 'bg-verdant-600 hover:bg-verdant-500 text-ivory-50 border border-verdant-500 focus:ring-verdant-400 shadow-sm',
    cerulean: 'bg-cerulean-600 hover:bg-cerulean-500 text-ivory-50 border border-cerulean-500 focus:ring-cerulean-400 shadow-sm',
  };

  const sizeStyles = {
    sm: 'text-xs px-2.5 py-1.5 gap-1.5',
    md: 'text-sm px-4 py-2 gap-2',
    lg: 'text-base px-5 py-2.5 gap-2.5',
  };

  return (
    <button
      className={twMerge(clsx(baseStyles, variantStyles[variant], sizeStyles[size], className))}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="w-4 h-4 animate-spin text-current" />
      ) : (
        leftIcon && <span className="flex-shrink-0">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && <span className="flex-shrink-0">{rightIcon}</span>}
    </button>
  );
};