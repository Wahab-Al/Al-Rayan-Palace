import { Router } from 'express';

import { getPublicCategories, getCategoryBySlug } from '../controller/category.controller.js';

const router = Router();

router.get('/', getPublicCategories);
router.get('/:slug', getCategoryBySlug);

export default router;
