import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const cardVariants = cva("flex flex-col rounded-2xl border text-card-foreground transition-[transform,box-shadow,border-color] duration-300", {
  variants: {
    variant: {
      /** superficie normal */
      default: "border-border/80 bg-card shadow-soft",
      /** protagonista: sombra marcada y aro de marca */
      raised: "ring-brand border-transparent bg-card shadow-lift",
      /** cristal sobre fondos de color */
      glass: "glass border-transparent shadow-soft",
      /** teñida de la marca, para datos secundarios */
      tinted: "border-primary/10 bg-secondary/70 shadow-none",
      /** bloque de marca con texto claro */
      brand: "bg-brand border-transparent text-white shadow-glow",
      /** solo línea: para listas y formularios */
      outline: "border-border bg-transparent shadow-none",
    },
    interactive: {
      true: "lift cursor-pointer",
      false: "",
    },
  },
  defaultVariants: { variant: "default", interactive: false },
})

function Card({ className, variant, interactive, ...props }: React.ComponentProps<"div"> & VariantProps<typeof cardVariants>) {
  return <div data-slot="card" data-variant={variant ?? "default"} className={cn(cardVariants({ variant, interactive }), className)} {...props} />
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-2 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6",
        className
      )}
      {...props}
    />
  )
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("font-display text-title font-bold", className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className
      )}
      {...props}
    />
  )
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-6", className)}
      {...props}
    />
  )
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-6 [.border-t]:pt-6", className)}
      {...props}
    />
  )
}

export {
  cardVariants,
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
}
