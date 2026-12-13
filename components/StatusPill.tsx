import { STATUS_LABEL, type DropStatus } from "@/lib/hallway";

export function StatusPill({ status, testId }: { status: DropStatus; testId?: string }) {
  return (
    <span className={`pill pill-${status}`} data-testid={testId} data-status={status}>
      {STATUS_LABEL[status]}
    </span>
  );
}
