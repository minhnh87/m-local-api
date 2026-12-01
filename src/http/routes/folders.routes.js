import { Router } from 'express';
import { asyncHandler } from '../middleware/async-handler.js';
import { validate } from '../middleware/validate.js';
import { requireWrites } from '../middleware/require-writes.js';
import { required, isString } from '../../lib/validation.js';
import {
  createFolder, deleteFolder, validateFolder, revealFolder,
} from '../../services/folders.service.js';
import { openFileUrl } from '../../services/open.service.js';

export const foldersRouter = Router();

foldersRouter.post(
  '/folder',
  requireWrites,
  validate('body', { path: [required(), isString()] }),
  asyncHandler(async (req, res) => {
    res.json(await createFolder({ path: req.body.path }));
  }),
);

foldersRouter.delete(
  '/folder',
  requireWrites,
  validate('query', { path: [required(), isString()] }),
  asyncHandler(async (req, res) => {
    res.json(await deleteFolder({ path: req.query.path }));
  }),
);

// Read-only probe — no write guard.
foldersRouter.post(
  '/validate-folder',
  validate('body', { path: [required(), isString()] }),
  asyncHandler(async (req, res) => {
    res.json(await validateFolder({ path: req.body.path }));
  }),
);

// Opens Finder on this machine; changes no file, so no write guard.
foldersRouter.post(
  '/reveal',
  validate('body', { path: [required(), isString()] }),
  asyncHandler(async (req, res) => {
    res.json(await revealFolder({ path: req.body.path }));
  }),
);

// Opens a file:// link in Chrome on this machine; changes no file, so no write guard.
foldersRouter.post(
  '/open-url',
  validate('body', { url: [required(), isString()] }),
  asyncHandler(async (req, res) => {
    res.json(await openFileUrl({ url: req.body.url }));
  }),
);
