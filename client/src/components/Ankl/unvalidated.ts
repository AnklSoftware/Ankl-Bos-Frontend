import { splitMCPToolKey } from 'librechat-data-provider';

const SERVER = 'ankl-bos';
const TOOL = 'query';

/**
 * True only for the BOS `query` tool whose output is JSON with `validated === false`.
 * The client sees MCP tools as `${tool}${Constants.mcp_delimiter}${server}`.
 * Never throws: non-JSON or non-object output is simply not unvalidated.
 */
export function isUnvalidated(name: string | undefined, output: string | null | undefined) {
  if (!name || !output) {
    return false;
  }
  const [tool, server] = splitMCPToolKey(name, [SERVER]);
  if (tool !== TOOL || server !== SERVER) {
    return false;
  }
  try {
    const data: unknown = JSON.parse(output);
    return (
      typeof data === 'object' &&
      data !== null &&
      'validated' in data &&
      (data as { validated: unknown }).validated === false
    );
  } catch {
    return false;
  }
}
