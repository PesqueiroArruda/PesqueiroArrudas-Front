import * as React from 'react';

import { cn, capitalizeOnChange, CapitalizeMode } from 'lib/utils';

export type InputProps = React.InputHTMLAttributes<HTMLInputElement> & {
  // "words" para nomes, "sentence" para observações e descrições
  capitalize?: CapitalizeMode;
};

const Input = React.forwardRef<HTMLInputElement, InputProps>(({ className, type, capitalize, onChange, ...props }, ref) => (
  <input
    type={type}
    ref={ref}
    className={cn(
      'flex h-10 w-full rounded-(--radius) border border-input bg-card px-3 py-2 text-sm text-foreground placeholder:text-text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50',
      className,
    )}
    onChange={capitalize ? capitalizeOnChange<HTMLInputElement>(capitalize, onChange) : onChange}
    {...props}
  />
));
Input.displayName = 'Input';

export { Input };
