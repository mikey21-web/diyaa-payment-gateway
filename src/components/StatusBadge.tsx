import type { AttemptStatus } from '../types';

interface StatusBadgeProps {
  status: AttemptStatus;
}

const STATUS_META: Record<AttemptStatus, { label: string; tone: string }> = {
  success: { label: 'Successful', tone: 'success' },
  failed: { label: 'Failed', tone: 'danger' },
  timeout: { label: 'Timed out', tone: 'warning' },
  'network-error': { label: 'Network error', tone: 'danger' },
};

/** Compact status pill used by history rows and attempt logs. */
export function StatusBadge({ status }: StatusBadgeProps) {
  const meta = STATUS_META[status];
  return (
    <span className="status-badge" data-tone={meta.tone}>
      {meta.label}
    </span>
  );
}
