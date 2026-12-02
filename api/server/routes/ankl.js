// [ANKL overlay] Thin read-only proxy: /api/ankl/* -> the ANKL read-API (BFF).
//
// Why a proxy: the ANKL read-API is co-mounted on the ankl-mcp HTTP server at
// /api/ankl (reachable on the compose network as http://ankl-mcp:8000/api/ankl),
// but ankl-mcp has NO host port by design. Browser React can't reach it directly,
// so the shell server bridges it here, same-origin.
//
// Security posture (reviewed 2026-12-01):
//  - OFF by default (ANKL_BFF_PROXY=1 enables it) so it never runs outside the
//    synthetic sandbox — where it uses the BFF's sandbox *default identity*. That
//    per-user-identity gap is an accepted Phase-0/1 de-scope; hosted SSO closes it
//    (see the [SSO hook] below). The default-off flag keeps it out of any real-data
//    deployment until then.
//  - Behind the shell login (requireJwtAuth).
//  - GET only; **allowlisted** sub-paths only (no arbitrary upstream) — prevents
//    SSRF / path traversal via the forwarded path.
//  - Pass-through only: no business logic; numbers stay server-side (Spaces render
//    returns server-built HTML).
const express = require('express');
const { requireJwtAuth } = require('~/server/middleware');

const router = express.Router();

// Base WITHOUT trailing slash; allowlisted sub-paths are appended with their leading slash.
const ANKL_API_BASE = (process.env.ANKL_API_URL || 'http://ankl-mcp:8000/api/ankl').replace(
  /\/+$/,
  '',
);
const PROXY_ENABLED = process.env.ANKL_BFF_PROXY === '1';

// The only sub-paths that may be proxied. Id/trace segments are [^/]+ so they
// cannot contain slashes or traversal. Anything else -> 404.
const ALLOWED_PATHS = [
  /^\/spaces$/,
  /^\/spaces\/[^/]+\/render$/,
  /^\/activity\/[^/]+$/,
  /^\/ideas$/,
];

router.use(requireJwtAuth);

router.use(async (req, res) => {
  if (!PROXY_ENABLED) {
    return res.status(404).json({ error: 'not_found' });
  }
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  // Split sub-path from query; reject traversal before matching the allowlist.
  const queryIdx = req.url.indexOf('?');
  const rawPath = queryIdx === -1 ? req.url : req.url.slice(0, queryIdx);
  const rawQuery = queryIdx === -1 ? '' : req.url.slice(queryIdx); // includes leading '?'

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch (e) {
    return res.status(400).json({ error: 'bad_request' });
  }
  if (
    decodedPath.includes('..') ||
    decodedPath.includes('\\') ||
    !ALLOWED_PATHS.some((re) => re.test(rawPath))
  ) {
    return res.status(404).json({ error: 'not_found' });
  }

  // Build + re-validate the upstream URL stays under the configured base.
  let upstreamUrl;
  try {
    upstreamUrl = new URL(ANKL_API_BASE + rawPath + rawQuery);
  } catch (e) {
    return res.status(400).json({ error: 'bad_request' });
  }
  const base = new URL(ANKL_API_BASE);
  if (upstreamUrl.origin !== base.origin || !upstreamUrl.pathname.startsWith(base.pathname)) {
    return res.status(400).json({ error: 'bad_request' });
  }

  try {
    const headers = {};
    // [ANKL overlay][SSO hook] When per-user identity exists, derive req.user's
    // ANKL token here and set headers.Authorization = `Bearer ${token}`. Until
    // then no token is sent and the BFF uses the sandbox default identity.
    const upstream = await fetch(upstreamUrl, { method: 'GET', headers });
    const body = await upstream.text();
    res.status(upstream.status);
    const contentType = upstream.headers.get('content-type');
    if (contentType) {
      res.set('content-type', contentType);
    }
    return res.send(body);
  } catch (err) {
    return res.status(502).json({ error: 'ankl_api_unreachable' });
  }
});

module.exports = router;
