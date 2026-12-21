const express = require('express');
const { createPageHandlers } = require('@librechat/api');
const { configMiddleware, requireJwtAuth } = require('~/server/middleware');
const db = require('~/models');

const router = express.Router();
const handlers = createPageHandlers({
  listPages: db.listPages,
  getPage: db.getPage,
  createPage: db.createPage,
  updatePage: db.updatePage,
  deletePage: db.deletePage,
});
router.use(requireJwtAuth);
router.get('/', handlers.listPages);
router.post('/', configMiddleware, handlers.createPage);
router.get('/:pageId', handlers.getPage);
router.patch('/:pageId', configMiddleware, handlers.updatePage);
router.delete('/:pageId', handlers.deletePage);

module.exports = router;
