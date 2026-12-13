import { formatCents, type Cents } from "@/lib/hallway";

export function Money({ cents, compact = false, className }: { cents: Cents; compact?: boolean; className?: string }) {
  return <span className={className}>{formatCents(cents, { compact })}</span>;
}
