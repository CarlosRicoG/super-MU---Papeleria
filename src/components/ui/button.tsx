import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-semibold whitespace-nowrap transition-all duration-200 outline-none active:scale-[0.96] focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default:
          "shine bg-brand text-primary-foreground shadow-[0_6px_16px_-6px_rgb(124_58_237/0.55)] hover:-translate-y-0.5 hover:shadow-glow hover:brightness-110",
        accent:
          "shine bg-brand-accent text-accent-foreground shadow-[0_6px_16px_-6px_rgb(245_158_11/0.6)] hover:-translate-y-0.5 hover:shadow-glow-accent hover:brightness-105",
        success:
          "shine bg-brand-success text-white shadow-[0_6px_16px_-6px_rgb(5_150_105/0.55)] hover:-translate-y-0.5 hover:shadow-glow-success hover:brightness-110",
        destructive:
          "bg-destructive text-white shadow-[0_6px_16px_-6px_rgb(225_29_72/0.5)] hover:-translate-y-0.5 hover:brightness-110 focus-visible:ring-destructive/20 dark:bg-destructive/70 dark:focus-visible:ring-destructive/40",
        outline:
          "border border-border bg-card shadow-xs hover:-translate-y-0.5 hover:border-primary/50 hover:bg-secondary hover:text-secondary-foreground hover:shadow-soft dark:bg-input/30 dark:hover:bg-secondary",
        secondary:
          "bg-secondary text-secondary-foreground hover:-translate-y-0.5 hover:bg-secondary/70 hover:shadow-soft",
        ghost:
          "hover:bg-secondary hover:text-secondary-foreground",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-10 px-4 py-2 has-[>svg]:px-3.5",
        xs: "h-6 gap-1 rounded-lg px-2 text-xs has-[>svg]:px-1.5 [&_svg:not([class*='size-'])]:size-3",
        sm: "h-9 gap-1.5 rounded-lg px-3 has-[>svg]:px-2.5",
        lg: "h-12 rounded-xl px-7 text-base has-[>svg]:px-5",
        icon: "size-10",
        "icon-xs": "size-6 rounded-md [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-8",
        "icon-lg": "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
