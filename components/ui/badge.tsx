import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary: "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive: "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline: "text-foreground",
        bug: "border-transparent bg-red-500/20 text-red-400",
        feature: "border-transparent bg-blue-500/20 text-blue-400",
        ux: "border-transparent bg-purple-500/20 text-purple-400",
        critical: "border-transparent bg-severity-critical/20 text-severity-critical",
        high: "border-transparent bg-severity-high/20 text-severity-high",
        medium: "border-transparent bg-severity-medium/20 text-severity-medium",
        low: "border-transparent bg-severity-low/20 text-severity-low",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
