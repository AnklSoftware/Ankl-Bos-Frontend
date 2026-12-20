import { Link } from 'react-router-dom';
import AnklUnvalidatedBadge from './AnklUnvalidatedBadge';
import { needsAgentApproval } from './approval';
import { isUnvalidated } from './unvalidated';
import useLocalize from '~/hooks/useLocalize';

/**
 * Marks an exploratory BOS `query` result, or links a refused agent approval to the Agent
 * Builder page. Renders nothing for any other tool call.
 */
export default function AnklQueryBadge({
  name,
  output,
}: {
  name?: string;
  output?: string | null;
}) {
  const localize = useLocalize();
  if (needsAgentApproval(name, output)) {
    return (
      <div className="mt-1 text-sm">
        <Link to="/build-agent" className="text-text-primary underline underline-offset-2">
          {localize('com_ankl_agents_review_approve')}
        </Link>
      </div>
    );
  }
  if (!isUnvalidated(name, output)) {
    return null;
  }
  return (
    <div className="mt-1">
      <AnklUnvalidatedBadge validated={false} />
    </div>
  );
}
