import { Router } from 'express';
import rateLimit from 'express-rate-limit';

import {
  archiveCategory,
  createCategory,
  deleteCategory,
  dismissCategoryAliasConflict,
  editCategory,
  getAdminCategories,
  getCategoryAliasConflicts,
  removeCategoryImage,
  reorderCategories,
  resolveCategoryAliasConflict,
  restoreCategory,
  setCategoryStatus,
  uploadCategoryImage as uploadCategoryImageController,
} from '../controller/category.controller.js';

import { requireAdmin } from '../middleware/requireAdmin.js';
import { requireTrustedOrigin } from '../middleware/requireTrustedOrigin.js';
import { uploadCategoryImage } from '../middleware/uploadCategoryImage.js';
import { validateCategoryImage } from '../middleware/validateCategoryImage.js';

const router = Router();

const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 120,
});

const imageUploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
});

router.use(adminLimiter);
router.use(requireAdmin);
router.use(requireTrustedOrigin);

router.get('/', getAdminCategories);

router.get('/conflicts', getCategoryAliasConflicts);

router.patch('/conflicts/:id/resolve', resolveCategoryAliasConflict);

router.patch('/conflicts/:id/dismiss', dismissCategoryAliasConflict);

router.post('/', createCategory);

router.patch('/:id/reorder', reorderCategories);

router.patch('/:id/status', setCategoryStatus);

router.patch('/:id/archive', archiveCategory);

router.patch('/:id/restore', restoreCategory);

router.post(
  '/:id/image',
  imageUploadLimiter,
  uploadCategoryImage.single('image'),
  validateCategoryImage,
  uploadCategoryImageController,
);

router.delete('/:id/image', removeCategoryImage);

router.patch('/:id', editCategory);

router.delete('/:id', deleteCategory);

export default router;
