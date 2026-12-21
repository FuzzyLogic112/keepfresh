import * as SwitchPrimitive from '@radix-ui/react-switch';
import { cn } from '../../lib/utils';

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
  ariaLabel?: string;
}

export function Switch({ checked, onCheckedChange, id, ariaLabel }: SwitchProps) {
  return (
    <SwitchPrimitive.Root
      id={id}
      aria-label={ariaLabel}
      checked={checked}
      onCheckedChange={onCheckedChange}
      className={cn(
        'relative inline-flex h-[26px] w-[46px] shrink-0 cursor-pointer items-center rounded-full p-[2px]',
        'transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
      )}
      style={{
        backgroundColor: checked ? 'var(--switch-on)' : 'var(--switch-off)',
      }}
    >
      <SwitchPrimitive.Thumb
        className={cn(
          'pointer-events-none block h-[22px] w-[22px] rounded-full bg-white',
          'shadow-[0_2px_5px_rgba(0,0,0,0.18),0_0.5px_1px_rgba(0,0,0,0.1)]',
          'transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]',
          checked ? 'translate-x-[20px]' : 'translate-x-0',
        )}
      />
    </SwitchPrimitive.Root>
  );
}
