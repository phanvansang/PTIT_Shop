import { Button as ButtonPrimitive } from "@base-ui/react/button"
import { cn } from "cn"
import { buttonVariants } from './buttonVariants'

function Button({ className, variant = "default", size = "default", ...props }) {
  return <ButtonPrimitive data-slot="button" data-size={size} className={cn(buttonVariants({ variant, size, className }))} {...props} />
}

export { Button }
