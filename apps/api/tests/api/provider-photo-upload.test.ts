process.env.NODE_ENV = 'test';
import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import app from '../../src/index';
import { createTestClient } from '../helpers/test-client';
import { prisma } from '../../src/config/prisma';
import { setSupabaseClientOverrideForTest } from '../../src/config/supabase';
import {
  validateAndDecodeImage,
  uploadImageToSupabase,
  deleteProviderPhotoFromSupabase,
} from '../../src/utils/imageUpload';
import {
  TEST_PROVIDER,
  customerAuthHeader,
  providerAuthHeader,
} from '../helpers/auth-helper';

const client = createTestClient(app);

describe('Provider Business Photo Upload & Validation (Supabase Storage)', () => {
  const originalProviderFindUnique = prisma.provider.findUnique;
  const originalUserUpdate = prisma.user.update;
  const originalSupabaseUrl = process.env.SUPABASE_URL;
  const originalSupabaseSecret = process.env.SUPABASE_SECRET_KEY;
  const originalSupabaseBucket = process.env.SUPABASE_STORAGE_BUCKET;

  let userUpdateCalls: Array<{ id: string; avatarUrl: string | null }> = [];
  let uploadedObjects: Array<{ bucket: string; path: string; options: any; size: number }> = [];
  let removedBatches: Array<{ bucket: string; paths: string[] }> = [];

  const installMockSupabase = (handlers?: {
    uploadError?: any;
    removeError?: any;
    uploadThrow?: Error;
    removeThrow?: Error;
  }) => {
    setSupabaseClientOverrideForTest({
      storage: {
        from: (bucket: string) => ({
          upload: async (objectPath: string, body: Buffer, options: any) => {
            if (handlers?.uploadThrow) {
              throw handlers.uploadThrow;
            }
            if (handlers?.uploadError) {
              return { data: null, error: handlers.uploadError };
            }
            uploadedObjects.push({
              bucket,
              path: objectPath,
              options,
              size: body.length,
            });
            return { data: { path: objectPath }, error: null };
          },
          remove: async (paths: string[]) => {
            if (handlers?.removeThrow) {
              throw handlers.removeThrow;
            }
            if (handlers?.removeError) {
              return { data: null, error: handlers.removeError };
            }
            removedBatches.push({ bucket, paths });
            return { data: paths.map((name) => ({ name })), error: null };
          },
          getPublicUrl: (objectPath: string) => ({
            data: {
              publicUrl: `https://example-proj.supabase.co/storage/v1/object/public/${bucket}/${objectPath}`,
            },
          }),
        }),
      } as any,
    });
  };

  beforeEach(() => {
    userUpdateCalls = [];
    uploadedObjects = [];
    removedBatches = [];
    process.env.SUPABASE_URL = 'https://example-proj.supabase.co';
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_never_exposed_test_123';
    process.env.SUPABASE_STORAGE_BUCKET = 'provider-photos';

    installMockSupabase();

    prisma.provider.findUnique = (async (args: any) => {
      if (args?.where?.userId === TEST_PROVIDER.userId) {
        return { id: 'prov_photo_1', userId: TEST_PROVIDER.userId };
      }
      if (args?.where?.userId === 'usr_provider_two') {
        return { id: 'prov_photo_2', userId: 'usr_provider_two' };
      }
      return null;
    }) as any;

    prisma.user.update = (async (args: any) => {
      userUpdateCalls.push({ id: args.where.id, avatarUrl: args.data.avatarUrl });
      return {
        id: args.where.id,
        avatarUrl: args.data.avatarUrl,
      };
    }) as any;
  });

  afterEach(() => {
    setSupabaseClientOverrideForTest(null);
    prisma.provider.findUnique = originalProviderFindUnique;
    prisma.user.update = originalUserUpdate;
    if (originalSupabaseUrl === undefined) delete process.env.SUPABASE_URL;
    else process.env.SUPABASE_URL = originalSupabaseUrl;
    if (originalSupabaseSecret === undefined) delete process.env.SUPABASE_SECRET_KEY;
    else process.env.SUPABASE_SECRET_KEY = originalSupabaseSecret;
    if (originalSupabaseBucket === undefined) delete process.env.SUPABASE_STORAGE_BUCKET;
    else process.env.SUPABASE_STORAGE_BUCKET = originalSupabaseBucket;
  });

  it('accepts valid JPEG, PNG, and WebP magic bytes', () => {
    const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const webpBuf = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP')]);

    assert.equal(validateAndDecodeImage(`data:image/jpeg;base64,${jpegBuf.toString('base64')}`).mimeType, 'image/jpeg');
    assert.equal(validateAndDecodeImage(`data:image/png;base64,${pngBuf.toString('base64')}`).mimeType, 'image/png');
    assert.equal(validateAndDecodeImage(`data:image/webp;base64,${webpBuf.toString('base64')}`).mimeType, 'image/webp');
  });

  it('rejects non-image / disguised executable payloads before touching Supabase', async () => {
    const fakeScript = Buffer.from('<script>alert(1)</script>').toString('base64');
    assert.throws(
      () => validateAndDecodeImage(`data:image/png;base64,${fakeScript}`),
      (err: any) => err?.code === 'UNSUPPORTED_IMAGE_TYPE'
    );

    const res = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader(),
      body: { dataUrl: `data:image/png;base64,${Buffer.from('<svg onload=alert(1)>').toString('base64')}` },
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.error?.code, 'UNSUPPORTED_IMAGE_TYPE');
    assert.equal(uploadedObjects.length, 0);
    assert.equal(userUpdateCalls.length, 0);
  });

  it('rejects oversized >5MB files before touching Supabase', async () => {
    const oversized = Buffer.alloc(5 * 1024 * 1024 + 2048);
    assert.throws(
      () => validateAndDecodeImage(`data:image/jpeg;base64,${oversized.toString('base64')}`),
      (err: any) => err?.code === 'IMAGE_TOO_LARGE'
    );

    const res = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader(),
      body: { dataUrl: `data:image/jpeg;base64,${oversized.toString('base64')}` },
    });

    assert.equal(res.status, 413);
    assert.equal(res.body.error?.code, 'IMAGE_TOO_LARGE');
    assert.equal(uploadedObjects.length, 0);
    assert.equal(userUpdateCalls.length, 0);
  });

  it('uploads validated photo to Supabase Storage bucket provider-photos with upsert and saves public URL', async () => {
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
    const res = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader(),
      body: { dataUrl: `data:image/png;base64,${pngBuf.toString('base64')}` },
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.ok(
      res.body.data.avatarUrl.startsWith(
        'https://example-proj.supabase.co/storage/v1/object/public/provider-photos/providers/provider_prov_photo_1.png'
      )
    );
    assert.equal(uploadedObjects.length, 1);
    assert.equal(uploadedObjects[0].bucket, 'provider-photos');
    assert.equal(uploadedObjects[0].path, 'providers/provider_prov_photo_1.png');
    assert.equal(uploadedObjects[0].options.upsert, true);
    assert.equal(uploadedObjects[0].options.contentType, 'image/png');
    assert.equal(userUpdateCalls.length, 1);
    assert.equal(userUpdateCalls[0].id, TEST_PROVIDER.userId);
  });

  it('replaces existing provider photo across formats cleanly with upsert and removes stale sibling extensions', async () => {
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
    const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]);

    const res1 = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader(),
      body: { dataUrl: `data:image/png;base64,${pngBuf.toString('base64')}` },
    });

    const res2 = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader(),
      body: { dataUrl: `data:image/jpeg;base64,${jpegBuf.toString('base64')}` },
    });

    assert.equal(res1.status, 200);
    assert.equal(res2.status, 200);
    assert.equal(uploadedObjects[0].path, 'providers/provider_prov_photo_1.png');
    assert.equal(uploadedObjects[1].path, 'providers/provider_prov_photo_1.jpg');
    assert.deepEqual(removedBatches[1].paths, [
      'providers/provider_prov_photo_1.png',
      'providers/provider_prov_photo_1.webp',
    ]);
    assert.equal(userUpdateCalls.length, 2);
  });

  it('deletes only the authenticated provider Supabase Storage objects and clears DB avatarUrl', async () => {
    const res = await client({
      method: 'DELETE',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader(),
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.avatarUrl, null);
    assert.equal(removedBatches.length, 1);
    assert.equal(removedBatches[0].bucket, 'provider-photos');
    assert.deepEqual(removedBatches[0].paths, [
      'providers/provider_prov_photo_1.jpg',
      'providers/provider_prov_photo_1.png',
      'providers/provider_prov_photo_1.webp',
    ]);
    assert.equal(userUpdateCalls.length, 1);
    assert.equal(userUpdateCalls[0].avatarUrl, null);
  });

  it('enforces authentication, PROVIDER role, and per-provider ownership scoping', async () => {
    const unauthRes = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      body: { dataUrl: 'data:image/png;base64,iVBORw0KGgo=' },
    });
    assert.equal(unauthRes.status, 401);

    const custRes = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: customerAuthHeader(),
      body: { dataUrl: 'data:image/png;base64,iVBORw0KGgo=' },
    });
    assert.equal(custRes.status, 403);

    const noProfileRes = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader('usr_unrelated_provider'),
      body: { dataUrl: 'data:image/png;base64,iVBORw0KGgo=' },
    });
    assert.equal(noProfileRes.status, 404);

    // Provider 2 can only upload/delete under provider_prov_photo_2, never prov_photo_1
    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
    const p2Upload = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader('usr_provider_two'),
      body: { dataUrl: `data:image/png;base64,${pngBuf.toString('base64')}` },
    });
    assert.equal(p2Upload.status, 200);
    assert.equal(uploadedObjects[0].path, 'providers/provider_prov_photo_2.png');

    await deleteProviderPhotoFromSupabase('prov_photo_2');
    assert.ok(
      removedBatches[removedBatches.length - 1].paths.every((p) =>
        p.startsWith('providers/provider_prov_photo_2.')
      )
    );
  });

  it('handles missing Supabase env, permission failures, network errors, and DB errors without leaking secrets', async () => {
    const jpegBuf = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const payload = { dataUrl: `data:image/jpeg;base64,${jpegBuf.toString('base64')}` };

    // 1. Missing env
    delete process.env.SUPABASE_SECRET_KEY;
    const missingEnvRes = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader(),
      body: payload,
    });
    assert.equal(missingEnvRes.status, 503);
    assert.equal(missingEnvRes.body.error?.code, 'STORAGE_UNAVAILABLE');

    // Restore env
    process.env.SUPABASE_SECRET_KEY = 'sb_secret_never_exposed_test_123';

    // 2. Permission failure (403)
    installMockSupabase({
      uploadError: { message: 'new row violates row-level security policy', statusCode: '403' },
    });
    const permRes = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader(),
      body: payload,
    });
    assert.equal(permRes.status, 502);
    assert.equal(permRes.body.error?.code, 'STORAGE_PERMISSION_DENIED');
    assert.ok(!JSON.stringify(permRes.body).includes('sb_secret_never_exposed_test_123'));
    assert.equal(userUpdateCalls.length, 0);

    // 3. Network failure
    installMockSupabase({
      uploadThrow: new Error('fetch failed: ECONNREFUSED'),
    });
    const netRes = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader(),
      body: payload,
    });
    assert.equal(netRes.status, 503);
    assert.equal(netRes.body.error?.code, 'STORAGE_UNAVAILABLE');

    // 4. Direct helper unit check for upload error & delete error
    installMockSupabase({
      removeError: { message: 'Bucket not found', statusCode: '404' },
    });
    await assert.rejects(
      () => deleteProviderPhotoFromSupabase('prov_photo_1'),
      (err: any) => err?.code === 'STORAGE_DELETE_FAILED' && err?.statusCode === 502
    );

    // 5. DB outage after upload propagates 503 DATABASE_UNAVAILABLE cleanly
    installMockSupabase();
    prisma.user.update = (async () => {
      const err: any = new Error("Can't reach database server");
      err.code = 'P1001';
      throw err;
    }) as any;
    const decoded = validateAndDecodeImage(payload.dataUrl);
    const url = await uploadImageToSupabase(decoded, 'prov_photo_1');
    assert.ok(url.includes('/providers/provider_prov_photo_1.jpg'));

    const dbErrRes = await client({
      method: 'POST',
      url: '/api/v1/providers/me/photo',
      headers: providerAuthHeader(),
      body: payload,
    });
    assert.equal(dbErrRes.status, 503);
    assert.equal(dbErrRes.body.error?.code, 'DATABASE_UNAVAILABLE');
  });
});
