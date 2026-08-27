// Cloudflare R2 client (S3-compatible). Durable object storage so uploads
// survive deploys on ephemeral hosts. (LESSONS #23.)
//
// Env (server): CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_R2_ACCESS_KEY,
//   CLOUDFLARE_R2_SECRET_KEY, CLOUDFLARE_R2_BUCKET, CLOUDFLARE_R2_PUBLIC_URL
const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
} = require('@aws-sdk/client-s3');

const BUCKET = process.env.CLOUDFLARE_R2_BUCKET;
const PUBLIC_URL = (process.env.CLOUDFLARE_R2_PUBLIC_URL || '').replace(/\/$/, '');

const isConfigured = !!(
  BUCKET && PUBLIC_URL &&
  process.env.CLOUDFLARE_ACCOUNT_ID &&
  process.env.CLOUDFLARE_R2_ACCESS_KEY &&
  process.env.CLOUDFLARE_R2_SECRET_KEY
);

const client = isConfigured
  ? new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.CLOUDFLARE_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.CLOUDFLARE_R2_ACCESS_KEY,
        secretAccessKey: process.env.CLOUDFLARE_R2_SECRET_KEY,
      },
    })
  : null;

// ── Generic object operations (used by uploads AND the backup robots) ────────
async function putObject(key, body, contentType) {
  await client.send(new PutObjectCommand({ Bucket: BUCKET, Key: key, Body: body, ContentType: contentType }));
  return `${PUBLIC_URL}/${key}`;
}

async function getObject(key) {
  const res = await client.send(new GetObjectCommand({ Bucket: BUCKET, Key: key }));
  const chunks = [];
  for await (const chunk of res.Body) chunks.push(chunk);
  return Buffer.concat(chunks);
}

async function deleteObject(key) {
  await client.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: key }));
}

// Every object under a prefix, with size + lastModified (paginated).
async function listObjects(prefix = '') {
  const out = [];
  let token;
  do {
    const page = await client.send(
      new ListObjectsV2Command({ Bucket: BUCKET, Prefix: prefix, ContinuationToken: token })
    );
    for (const o of page.Contents || []) out.push({ key: o.Key, size: o.Size || 0, lastModified: o.LastModified });
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return out;
}

// ── Image helpers (thin wrappers over the generic ops) ───────────────────────
function uploadImage(key, buffer, contentType = 'image/jpeg') {
  return putObject(key, buffer, contentType);
}
function deleteImage(key) {
  return deleteObject(key);
}

module.exports = {
  uploadImage,
  deleteImage,
  putObject,
  getObject,
  deleteObject,
  listObjects,
  isConfigured,
  PUBLIC_URL,
};
