import { Constants } from 'librechat-data-provider';
import { isUnvalidated } from '../unvalidated';

const bos = `query${Constants.mcp_delimiter}ankl-bos`;

describe('isUnvalidated', () => {
  it('is true for a BOS query result with validated false', () => {
    expect(isUnvalidated(bos, JSON.stringify({ validated: false, rows: [] }))).toBe(true);
  });

  it('is false for validated true or a missing flag', () => {
    expect(isUnvalidated(bos, JSON.stringify({ validated: true }))).toBe(false);
    expect(isUnvalidated(bos, JSON.stringify({ rows: [] }))).toBe(false);
  });

  it('does not throw on non-JSON, empty, or non-object output', () => {
    expect(isUnvalidated(bos, 'not json {')).toBe(false);
    expect(isUnvalidated(bos, '')).toBe(false);
    expect(isUnvalidated(bos, undefined)).toBe(false);
    expect(isUnvalidated(bos, 'null')).toBe(false);
    expect(isUnvalidated(bos, '42')).toBe(false);
  });

  it('is false for other tools and other servers', () => {
    const out = JSON.stringify({ validated: false });
    expect(isUnvalidated(`render_dashboard${Constants.mcp_delimiter}ankl-bos`, out)).toBe(false);
    expect(isUnvalidated(`query${Constants.mcp_delimiter}other`, out)).toBe(false);
    expect(isUnvalidated('query', out)).toBe(false);
    expect(isUnvalidated(undefined, out)).toBe(false);
  });
});
