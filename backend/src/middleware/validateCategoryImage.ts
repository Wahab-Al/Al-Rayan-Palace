import type { RequestHandler } from 'express';
import { fileTypeFromBuffer } from 'file-type';

import { categoryAllowedMimeTypes } from './uploadCategoryImage.js';

const MAX_DETECTION_BUFFER_SIZE = 1024 * 1024;

export async function isValidCategoryImage(
  file: Pick<Express.Multer.File, 'buffer' | 'mimetype'>,
): Promise<boolean> {
  if (!Buffer.isBuffer(file.buffer) || file.buffer.length === 0) {
    return false;
  }

  if (!categoryAllowedMimeTypes.has(file.mimetype)) {
    return false;
  }

  try {
    const detected = await fileTypeFromBuffer(file.buffer, {
      maxBufferSize: MAX_DETECTION_BUFFER_SIZE,
    });

    return Boolean(
      detected && categoryAllowedMimeTypes.has(detected.mime) && detected.mime === file.mimetype,
    );
  } catch {
    return false;
  }
}

export const validateCategoryImage: RequestHandler = async (req, res, next) => {
  const file = req.file;

  if (!file || !(await isValidCategoryImage(file))) {
    res.status(400).json({ message: 'Unsupported or invalid category image' });
    return;
  }

  next();
};
