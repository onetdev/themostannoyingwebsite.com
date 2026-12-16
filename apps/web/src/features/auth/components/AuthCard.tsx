import { cn } from 'cn';
import type { PropsWithChildren } from 'react';

interface AuthCardProps {
  className?: string;
}

export function AuthCard({
  children,
  className,
}: PropsWithChildren<AuthCardProps>) {
  return (
    <div
      className={cn(
        'border-border bg-card/50 rounded-2xl border p-5 shadow-sm sm:p-8',
        className,
      )}
    >
      {children}
    </div>
  );
}
