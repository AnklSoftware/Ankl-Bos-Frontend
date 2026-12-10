import AnklUnvalidatedBadge from './AnklUnvalidatedBadge';
import { isUnvalidated } from './unvalidated';

/** Marks an exploratory BOS `query` result; renders nothing for any other tool call. */
export default function AnklQueryBadge({
  name,
  output,
}: {
  name?: string;
  output?: string | null;
}) {
  if (!isUnvalidated(name, output)) {
    return null;
  }
  return (
    <div className="mt-1">
      <AnklUnvalidatedBadge validated={false} />
    </div>
  );
}
