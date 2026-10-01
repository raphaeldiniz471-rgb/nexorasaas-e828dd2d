import { cn } from "@/lib/utils";

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("experience-skeleton animate-pulse rounded-[var(--experience-control-radius)] bg-primary/10", className)} {...props} />;
}

export { Skeleton };
