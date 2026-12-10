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
    offline: 'bg-scarlet-400',
    degraded: 'bg-amber-400',
    syncing: 'bg-amber-400',
  }[status];

  const pingColor = {
    online: 'bg-emerald-300',
    offline: 'bg-scarlet-300',
    degraded: 'bg-amber-300',
    syncing: 'bg-amber-300',
  }[status];

  const dotSize = size === 'sm' ? 'w-2 h-2' : 'w-2.5 h-2.5';
  const pingSize = size === 'sm' ? 'w-2 h-2' : 'w-2.5 h-2.5';

  return (
    <div className={twMerge('inline-flex items-center gap-2 select-none', className)}>
      <span className="relative flex items-center justify-center">
        {(status === 'online' || status === 'syncing') && (
          <span
            className={clsx(
              'animate-pulse-gentle absolute inline-flex rounded-full opacity-60',
              pingSize,
              pingColor
            )}
          />
        )}
        <span className={clsx('relative inline-flex rounded-full shadow-md', dotSize, dotColor, 'bg-opacity-90')} />
      </span>
      {label && (
        <span className={clsx('font-medium capitalize', size === 'sm' ? 'text-xs text-ink-300' : 'text-sm text-ink-200')}>
          {label}
        </span>
      )}
    </div>
  );
};