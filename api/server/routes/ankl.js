// [ANKL overlay] Thin proxy: /api/ankl/* -> the ANKL BFF (read + write-lite).
//
// Why a proxy: the ANKL BFF is co-mounted on the ankl-mcp HTTP server at
// /api/ankl (reachable on the compose network as http://ankl-mcp:8000/api/ankl),
// but ankl-mcp has NO host port by design. Browser React can't reach it directly,
// so the shell server bridges it here, same-origin.
//
// Security posture (reviewed 2026-12-01, generalized 2026-12-03):
//  - OFF by default (ANKL_BFF_PROXY=1 enables it) so it never runs outside the
//    synthetic sandbox — where it uses the BFF's sandbox *default identity*. That
//    per-user-identity gap is an accepted Phase-0/1 de-scope; hosted SSO closes it
//    (see the [SSO hook] below).
//  - Behind the shell login (requireJwtAuth).
//  - Pinned upstream: every request is rebuilt as ANKL_API_BASE + path and
//    re-validated to stay on that exact origin + base path; `..`/`\` rejected.
//    So this can only ever reach the ANKL BFF — no arbitrary upstream / SSRF /
//    traversal. The BFF enforces its own auth + 404s unknown routes, so the shell
//    forwards any /api/ankl/* sub-path + method (unblocks every BFF capability,
//    incl. future ones, without editing this file again).
//  - Pass-through only: no business logic; numbers stay server-side (Spaces/render
//    returns server-built HTML; exploratory/library content is non-authoritative).
const express = require('express');
const { requireJwtAuth } = require('~/server/middleware');

const router = express.Router();

// Base WITHOUT trailing slash; the request sub-path (with its leading slash) is appended.
const ANKL_API_BASE = (process.env.ANKL_API_URL || 'http://ankl-mcp:8000/api/ankl').replace(
  /\/+$/,
  '',
);
const PROXY_ENABLED = process.env.ANKL_BFF_PROXY === '1';

router.use(requireJwtAuth);

router.use(async (req, res) => {
  if (!PROXY_ENABLED) {
    return res.status(404).json({ error: 'not_found' });
  }

  // Split sub-path from query; reject traversal before building the upstream URL.
  const queryIdx = req.url.indexOf('?');
  const rawPath = queryIdx === -1 ? req.url : req.url.slice(0, queryIdx);
  const rawQuery = queryIdx === -1 ? '' : req.url.slice(queryIdx); // includes leading '?'

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawPath);
  } catch (e) {
    return res.status(400).json({ error: 'bad_request' });
  }
  if (decodedPath.includes('..') || decodedPath.includes('\\')) {
    return res.status(400).json({ error: 'bad_request' });
  }

  // Build + re-validate the upstream URL stays under the configured base (pinned upstream).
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
    // [ANKL overlay][SSO hook] Phase-2: derive req.user's ANKL token here and set
    // headers.Authorization = `Bearer ${token}`. Until then no token is sent and
    // the BFF uses the sandbox default identity (one shared tenant, synthetic data).
    const init = { method: req.method, headers };
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      headers['content-type'] = 'application/json';
      init.body = JSON.stringify(req.body ?? {});
    }
    const upstream = await fetch(upstreamUrl, init);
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
