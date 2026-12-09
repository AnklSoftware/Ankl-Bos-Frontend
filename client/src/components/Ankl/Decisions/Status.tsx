import { Button } from '@librechat/client';
import { useLocalize } from '~/hooks';

export function Loading() {
  const localize = useLocalize();
  return (
    <p role="status" className="text-text-secondary text-sm">
      {localize('com_ui_loading')}
    </p>
  );
}

export function Failure({ message, onRetry }: { message: string; onRetry: () => void }) {
  const localize = useLocalize();
  return (
    <div
      role="alert"
      className="border-border-medium flex items-center gap-3 rounded-lg border p-3"
    >
      <span className="text-text-primary text-sm">{message}</span>
      <Button type="button" variant="outline" size="sm" onClick={onRetry}>
        {localize('com_ui_retry')}
      </Button>
    </div>
  );
}

export function Empty({ message }: { message: string }) {
  return <p className="text-text-secondary text-sm">{message}</p>;
}
