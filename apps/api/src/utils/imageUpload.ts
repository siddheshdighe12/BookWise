import { AppError } from '../middlewares/errorHandler';
import { getSupabaseStorageClient } from '../config/supabase';

export const MAX_PROVIDER_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const PROVIDER_PHOTOS_PREFIX = 'providers';
export const SUPPORTED_IMAGE_EXTENSIONS = ['jpg', 'png', 'webp'] as const;

export type SupportedImageMime = 'image/jpeg' | 'image/png' | 'image/webp';
export type SupportedImageExtension = (typeof SUPPORTED_IMAGE_EXTENSIONS)[number];

export interface DecodedImage {
  buffer: Buffer;
  mimeType: SupportedImageMime;
  extension: SupportedImageExtension;
}

function detectMimeFromMagicBytes(
  buf: Buffer
): { mimeType: SupportedImageMime; extension: SupportedImageExtension } | null {
  if (buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: 'png' };
  }

  // WebP: "RIFF".... "WEBP"
  if (
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: 'webp' };
  }

  return null;
}

/**
 * Decodes a base64 / data-URL image string, enforces the 5 MB size limit,
 * and validates actual binary magic bytes (JPEG, PNG, WebP).
 */
export function validateAndDecodeImage(input: string): DecodedImage {
  if (!input || typeof input !== 'string') {
    throw new AppError('Image payload is required', 400, 'INVALID_IMAGE');
  }

  const trimmed = input.trim();
  let base64Part = trimmed;

  const dataUrlMatch = /^data:([^;]+);base64,(.+)$/i.exec(trimmed);
  if (dataUrlMatch) {
    const declaredMime = dataUrlMatch[1].toLowerCase();
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(declaredMime)) {
      throw new AppError(
        'Only JPEG, PNG, and WebP images are supported',
        400,
        'UNSUPPORTED_IMAGE_TYPE'
      );
    }
    base64Part = dataUrlMatch[2];
  }

  // Estimate decoded size before allocating large buffers
  const estimatedBytes = Math.floor((base64Part.length * 3) / 4);
  if (estimatedBytes > MAX_PROVIDER_IMAGE_BYTES + 1024) {
    throw new AppError(
      'Image exceeds the 5 MB maximum size limit',
      413,
      'IMAGE_TOO_LARGE'
    );
  }

  const buffer = Buffer.from(base64Part, 'base64');
  if (buffer.length === 0) {
    throw new AppError('Image data is empty or invalid', 400, 'INVALID_IMAGE');
  }

  if (buffer.length > MAX_PROVIDER_IMAGE_BYTES) {
    throw new AppError(
      'Image exceeds the 5 MB maximum size limit',
      413,
      'IMAGE_TOO_LARGE'
    );
  }

  const detected = detectMimeFromMagicBytes(buffer);
  if (!detected) {
    throw new AppError(
      'File contents do not match a valid JPEG, PNG, or WebP image',
      400,
      'UNSUPPORTED_IMAGE_TYPE'
    );
  }

  return {
    buffer,
    mimeType: detected.mimeType,
    extension: detected.extension,
  };
}

/**
 * Builds the deterministic Supabase Storage object path scoped strictly to a provider ID.
 */
export function buildProviderPhotoPath(
  providerId: string,
  extension: SupportedImageExtension
): string {
  const safeId = providerId.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeId || safeId !== providerId) {
    throw new AppError('Invalid provider identifier for image storage', 400, 'INVALID_PROVIDER_ID');
  }
  return `${PROVIDER_PHOTOS_PREFIX}/provider_${safeId}.${extension}`;
}

/**
 * Lists all possible extension paths for a provider so replacements and deletions
 * never leave orphan files or touch another provider's assets.
 */
export function getAllProviderPhotoPaths(providerId: string): string[] {
  return SUPPORTED_IMAGE_EXTENSIONS.map((ext) => buildProviderPhotoPath(providerId, ext));
}

function mapSupabaseStorageError(
  err: unknown,
  fallbackMessage: string,
  fallbackCode: 'UPLOAD_FAILED' | 'STORAGE_DELETE_FAILED'
): AppError {
  if (err instanceof AppError) {
    return err;
  }

  const anyErr = (err || {}) as Record<string, any>;
  const rawMessage =
    typeof anyErr.message === 'string' && anyErr.message.trim()
      ? anyErr.message.trim()
      : fallbackMessage;
  const lower = rawMessage.toLowerCase();
  const statusCode = Number(anyErr.statusCode || anyErr.status || 0);

  if (
    statusCode === 401 ||
    statusCode === 403 ||
    lower.includes('unauthorized') ||
    lower.includes('forbidden') ||
    lower.includes('permission') ||
    lower.includes('row-level security') ||
    lower.includes('invalid jwt') ||
    lower.includes('invalid api key')
  ) {
    console.error(`[Supabase Storage] Permission/Auth rejected: ${rawMessage}`);
    return new AppError(
      `Image storage permission denied (${rawMessage})`,
      502,
      'STORAGE_PERMISSION_DENIED'
    );
  }

  if (
    lower.includes('fetch failed') ||
    lower.includes('network') ||
    lower.includes('econnrefused') ||
    lower.includes('etimedout') ||
    lower.includes('enotfound') ||
    lower.includes('timeout') ||
    lower.includes('abort')
  ) {
    return new AppError(
      'Image storage service is temporarily unreachable.',
      503,
      'STORAGE_UNAVAILABLE'
    );
  }

  return new AppError(rawMessage, 502, fallbackCode);
}

/**
 * Uploads or replaces a validated provider business image in Supabase Storage
 * using upsert at `providers/provider_<providerId>.<ext>` and returns the public URL.
 */
export async function uploadImageToSupabase(
  image: DecodedImage,
  providerId: string
): Promise<string> {
  const { storage, bucket } = getSupabaseStorageClient();
  const objectPath = buildProviderPhotoPath(providerId, image.extension);
  const bucketClient = storage.from(bucket);

  let uploadResult: { data: { path: string } | null; error: unknown };
  try {
    uploadResult = await bucketClient.upload(objectPath, image.buffer, {
      contentType: image.mimeType,
      cacheControl: '3600',
      upsert: true,
    });
  } catch (err) {
    throw mapSupabaseStorageError(err, 'Image storage service is temporarily unreachable.', 'UPLOAD_FAILED');
  }

  if (uploadResult.error) {
    throw mapSupabaseStorageError(uploadResult.error, 'Failed to upload image to storage', 'UPLOAD_FAILED');
  }

  // Clean up stale sibling extension files if the provider switched formats (e.g. png -> jpg)
  const stalePaths = getAllProviderPhotoPaths(providerId).filter((p) => p !== objectPath);
  if (stalePaths.length > 0) {
    try {
      await bucketClient.remove(stalePaths);
    } catch {
      // Non-fatal: primary upload already succeeded cleanly
    }
  }

  const { data: publicUrlData } = bucketClient.getPublicUrl(objectPath);
  const publicUrl = publicUrlData?.publicUrl?.trim();

  if (!publicUrl) {
    throw new AppError('Failed to resolve public image URL from storage', 502, 'UPLOAD_FAILED');
  }

  // Append cache-busting timestamp so updated photos render immediately after upsert
  const separator = publicUrl.includes('?') ? '&' : '?';
  return `${publicUrl}${separator}v=${Date.now()}`;
}

/**
 * Deletes the authenticated provider's business photo objects from Supabase Storage.
 * Strictly scopes object paths to the provider's own `provider_<providerId>` prefix.
 */
export async function deleteProviderPhotoFromSupabase(providerId: string): Promise<void> {
  const { storage, bucket } = getSupabaseStorageClient();
  const targetPaths = getAllProviderPhotoPaths(providerId);
  const bucketClient = storage.from(bucket);

  let removeResult: { data: unknown; error: unknown };
  try {
    removeResult = await bucketClient.remove(targetPaths);
  } catch (err) {
    throw mapSupabaseStorageError(
      err,
      'Image storage service is temporarily unreachable.',
      'STORAGE_DELETE_FAILED'
    );
  }

  if (removeResult.error) {
    throw mapSupabaseStorageError(
      removeResult.error,
      'Failed to delete image from storage',
      'STORAGE_DELETE_FAILED'
    );
  }
}
