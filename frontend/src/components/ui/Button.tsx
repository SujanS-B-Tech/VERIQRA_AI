import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'copper' | 'outline' | 'ghost' | 'danger';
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
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-lg transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-charcoal-950 disabled:opacity-50 disabled:cursor-not-allowed select-none';

  const variantStyles = {
    primary: 'bg-forest-800 hover:bg-forest-700 text-ivory-50 border border-forest-700 focus:ring-forest-600 shadow-sm',
    secondary: 'bg-charcoal-800 hover:bg-charcoal-700 text-ivory-100 border border-charcoal-700 focus:ring-charcoal-600',
    copper: 'bg-copper-500 hover:bg-copper-400 text-ivory-50 border border-copper-600 focus:ring-copper-400 shadow-sm',
    outline: 'bg-transparent hover:bg-charcoal-800 text-ivory-200 border border-charcoal-700 focus:ring-forest-700',
    ghost: 'bg-transparent hover:bg-charcoal-850 text-ivory-300 hover:text-ivory-100 focus:ring-charcoal-700',
    danger: 'bg-rose-900/80 hover:bg-rose-800 text-rose-100 border border-rose-700 focus:ring-rose-600',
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

