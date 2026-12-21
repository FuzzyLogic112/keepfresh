import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap select-none cursor-pointer ' +
    'transition-[transform,background-color,border-color,color,opacity] duration-150 ease-out ' +
    'active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45',
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] shadow-[0_1px_2px_rgba(0,0,0,0.08)]',
        secondary:
          'bg-[var(--bg-surface)] text-[var(--ink-1)] border border-[var(--border-subtle)] hover:bg-[var(--bg-tint)] hover:border-[var(--border-strong)]',
        soft:
          'bg-[var(--brand-soft)] text-[var(--brand-ink)] hover:opacity-90',
        ghost:
          'bg-transparent text-[var(--ink-2)] hover:bg-[var(--bg-tint)] hover:text-[var(--ink-1)]',
        danger:
          'bg-[var(--danger-bg)] text-[var(--danger-ink)] border border-[var(--danger-border)] hover:opacity-90',
        dangerSolid:
          'bg-[var(--danger-bar)] text-white hover:opacity-95',
      },
      size: {
        xs: 'h-7 px-2.5 text-xs rounded-lg',
        sm: 'h-8 px-3 text-xs rounded-[10px]',
        md: 'h-10 px-4 text-sm rounded-xl',
        icon: 'h-9 w-9 rounded-[10px]',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'sm',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
);

Button.displayName = 'Button';
