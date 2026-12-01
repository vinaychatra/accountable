import { cva, type VariantProps } from 'class-variance-authority'
import { Slot } from 'radix-ui'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-control font-semibold transition-colors disabled:pointer-events-none disabled:opacity-55 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        primary: 'bg-sea text-on-fill hover:bg-sea-dark',
        secondary: 'bg-panel text-ink shadow-[inset_0_0_0_1px_var(--color-ink)] hover:bg-hover',
        quiet: 'bg-transparent text-muted hover:bg-page hover:text-ink',
        destructive: 'bg-danger text-white hover:bg-danger-hover',
      },
      size: {
        md: 'h-9 px-3.5 text-[14px]',
        sm: 'h-8 px-3 text-[13px]',
        icon: 'size-8 p-0',
      },
    },
    defaultVariants: { variant: 'primary', size: 'md' },
  },
)

export type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { asChild?: boolean }

export function Button({ className, variant, size, asChild = false, type = 'button', ...props }: ButtonProps) {
  const Component = asChild ? Slot.Root : 'button'
  return (
    <Component
      type={asChild ? undefined : type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}
