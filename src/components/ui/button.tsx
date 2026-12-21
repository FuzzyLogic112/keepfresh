import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-1.5 font-medium whitespace-nowrap select-none cursor-pointer ' +
    'transition-[transform,background-color,border-color,color,opacity,box-shadow] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ' +
    'active:scale-[0.95] disabled:pointer-events-none disabled:opacity-40',
  {
    variants: {
      variant: {
        primary:
          'bg-[var(--cta-bg)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)] ' +
          'shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2px_8px_rgba(0,113,227,0.25)] ' +
          'hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.28),0_4px_14px_rgba(0,113,227,0.34)]',
        soft:
          'bg-[var(--brand-soft)] text-[var(--brand-ink)] hover:bg-[var(--brand-soft-hover)]',
        secondary:
          'bg-[var(--bg-tint)] text-[var(--ink-1)] hover:bg-[var(--bg-hover)]',
        surface:
          'bg-[var(--bg-surface)] text-[var(--ink-1)] border border-[var(--border-subtle)] hover:bg-[var(--bg-tint)]',
        ghost:
          'bg-transparent text-[var(--ink-2)] hover:bg-[var(--bg-tint)] hover:text-[var(--ink-1)]',
        danger:
          'bg-[var(--danger-bg)] text-[var(--danger-ink)] hover:opacity-85',
        dangerSolid:
          'bg-[var(--danger-bar)] text-white shadow-[0_2px_8px_rgba(255,59,48,0.28)] hover:opacity-95',
      },
      size: {
        xs: 'h-7 px-2.5 text-xs rounded-full',
        sm: 'h-8 px-3.5 text-xs rounded-full',
        md: 'h-10 px-4 text-[13.5px] rounded-full',
        icon: 'h-9 w-9 rounded-full',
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
