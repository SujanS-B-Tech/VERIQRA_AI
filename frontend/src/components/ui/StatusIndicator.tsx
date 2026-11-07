import React from 'react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

interface StatusIndicatorProps {
  status: 'online' | 'offline' | 'degraded' | 'syncing';
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  label,
  size = 'md',
  className,
}) => {
  const dotColor = {
    online: 'bg-emerald-400',
    offline: 'bg-rose-400',
    degraded: 'bg-amber-400',
    syncing: 'bg-copper-400',
  }[status];

  const pingColor = {
    online: 'bg-emerald-400',
    offline: 'bg-rose-400',
    degraded: 'bg-amber-400',
    syncing: 'bg-copper-400',
  }[status];

  const dotSize = size === 'sm' ? 'w-2 h-2' : 'w-2.5 h-2.5';
  const pingSize = size === 'sm' ? 'w-2 h-2' : 'w-2.5 h-2.5';

  return (
    <div className={twMerge('inline-flex items-center gap-2 select-none', className)}>
      <span className="relative flex items-center justify-center">
        {(status === 'online' || status === 'syncing') && (
          <span
            className={clsx(
              'animate-ping absolute inline-flex rounded-full opacity-75',
              pingSize,
              pingColor
            )}
          />
        )}
        <span className={clsx('relative inline-flex rounded-full', dotSize, dotColor)} />
      </span>
      {label && (
        <span className={clsx('font-medium text-ivory-200 capitalize', size === 'sm' ? 'text-xs' : 'text-sm')}>
          {label}
        </span>
      )}
    </div>
  );
};

