import { Check } from 'lucide-react'
import { Checkbox as CheckboxPrimitive } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

/** The tick box for follow-ups and the Done field. */
export function Checkbox({ className, ...props }: ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      className={cn(
        'grid size-[18px] shrink-0 place-items-center rounded-[5px] bg-panel shadow-[inset_0_0_0_1.5px_var(--color-checkbox-line)] transition-colors hover:shadow-[inset_0_0_0_1.5px_var(--color-sea-text)] data-[state=checked]:bg-sea data-[state=checked]:shadow-none',
        className,
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator>
        <Check className="size-3.5 text-on-fill" strokeWidth={3} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}
