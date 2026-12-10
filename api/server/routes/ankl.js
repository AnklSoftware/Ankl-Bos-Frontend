// [ANKL overlay] /api/ankl/* -> the BOS BFF, under the signed-in user's BOS token.
//
// The BFF is co-mounted on the ankl-mcp server (http://ankl-mcp:8000/api/ankl on the compose
// network) with no host port, so the shell bridges it same-origin. Behavior lives in
// packages/api/src/ankl: path pinning, token exchange (ANKL_SERVICE_KEY), per-user caching.
// Off unless ANKL_BFF_PROXY=1.
const express = require('express');
const { createBosProxy, createBosTokens } = require('@librechat/api');
const { requireJwtAuth } = require('~/server/middleware');

const base = (process.env.ANKL_API_URL || 'http://ankl-mcp:8000/api/ankl').replace(/\/+$/, '');
const tokens = createBosTokens({ base, key: process.env.ANKL_SERVICE_KEY?.trim() || undefined });

const router = express.Router();
router.use(requireJwtAuth);
router.use(createBosProxy({ base, enabled: process.env.ANKL_BFF_PROXY === '1', tokens }));

module.exports = router;
