import { Clock } from 'lucide-react';
import { Badge } from './Badge';
import { Card } from './Card';

export const isFutureScopeEnabled =
  import.meta.env.VITE_FUTURE_SCOPE === 'true';

export const isShowFeatureEnabled =
  import.meta.env.VITE_SHOW_FEATURE === 'true';

interface FutureScopeBoxProps {
  title: string;
  description?: string;
}

export function FutureScopeBox({
  title,
  description = 'This module is planned for a future release and is currently disabled.',
}: FutureScopeBoxProps) {
  return (
    <Card className="flex min-h-[calc(100vh-13rem)] flex-1 flex-col items-center justify-center gap-3 border-dashed border-[var(--border-strong)] bg-[var(--bg-muted)]/35 px-6 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-warning-soft)] text-[var(--color-warning)]">
        <Clock className="h-5 w-5" />
      </div>
      <Badge tone="warning">Future Scope</Badge>
      <div className="max-w-md space-y-1">
        <h2 className="typo-h3">{title}</h2>
        <p className="typo-caption">{description}</p>
      </div>
    </Card>
  );
}
