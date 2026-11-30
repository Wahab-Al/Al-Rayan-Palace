import multer from 'multer';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB for category images

const MAX_TEXT_FIELDS = 3;
const MAX_FIELD_SIZE = 8 * 1024;
const MAX_FIELD_NAME_SIZE = 32;
const MAX_MULTIPART_PARTS = 4;

// Category images only - no video
export const categoryAllowedMimeTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export const uploadCategoryImage = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1, // Exactly one image

    fields: MAX_TEXT_FIELDS,
    fieldSize: MAX_FIELD_SIZE,
    fieldNameSize: MAX_FIELD_NAME_SIZE,
    parts: MAX_MULTIPART_PARTS,
  },

  fileFilter: (_req, file, callback) => {
    if (!categoryAllowedMimeTypes.has(file.mimetype)) {
      callback(new Error('Unsupported media type'));
      return;
    }

    callback(null, true);
  },
});
