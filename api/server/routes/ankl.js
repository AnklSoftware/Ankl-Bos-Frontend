// [ANKL overlay] Thin read-only proxy: /api/ankl/* -> the ANKL read-API (BFF).
//
// Why a proxy: the ANKL read-API is co-mounted on the ankl-mcp HTTP server at
// /api/ankl (reachable on the compose network as http://ankl-mcp:8000/api/ankl),
// but ankl-mcp has NO host port by design (the sandbox default-identity server
// must not touch the host/LAN). Browser React can't reach it directly, so the
// shell server bridges it here, same-origin.
//
// Guardrails: pass-through only (no business logic), GET only (read-only),
// behind the shell login. Identity: none injected for now (sandbox default
// identity per the Phase-0/1 de-scope); when hosted SSO lands, forward the
// caller's token as `Authorization: Bearer <...>` at the marked spot.
const express = require('express');
const { requireJwtAuth } = require('~/server/middleware');

const router = express.Router();

// Upstream base. Override via env for other topologies; default is the compose
// service path.
const ANKL_API_BASE = process.env.ANKL_API_URL || 'http://ankl-mcp:8000/api/ankl';

// Every ANKL surface is authenticated — require a logged-in shell user.
router.use(requireJwtAuth);

// Read-only pass-through. `req.url` is the sub-path (incl. query) relative to the
// /api/ankl mount, e.g. "/spaces" or "/activity/<trace>?x=1".
router.use(async (req, res) => {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }
  try {
    const headers = {};
    // [ANKL overlay][SSO hook] When per-user identity exists, derive the ANKL
    // token for req.user here and set: headers.Authorization = `Bearer ${token}`.
    // Until then, no token is sent and the BFF uses the sandbox default identity.
    const upstream = await fetch(`${ANKL_API_BASE}${req.url}`, { method: 'GET', headers });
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
