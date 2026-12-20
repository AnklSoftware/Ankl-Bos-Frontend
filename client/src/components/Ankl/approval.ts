import { splitMCPToolKey } from 'librechat-data-provider';

const SERVER = 'ankl-bos';
const CODE = 'approval_requires_human';
/** BOS's AuthError text for agent approval; write approvals say "write card" instead. */
const AGENT = 'Agent approval is a human action';

/**
 * True when a BOS tool refused to approve an agent because approval is a human action.
 * The MCP layer may surface the error code or only its message, so both are accepted;
 * write approvals (handled on their own card) are excluded.
 */
export function needsAgentApproval(name: string | undefined, output: string | null | undefined) {
  if (!name || !output) {
    return false;
  }
  const [, server] = splitMCPToolKey(name, [SERVER]);
  if (server !== SERVER) {
    return false;
  }
  if (output.includes(AGENT)) {
    return true;
  }
  return output.includes(CODE) && !/\bwrite\b/i.test(output);
}
