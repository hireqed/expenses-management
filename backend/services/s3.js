import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

const s3 = new S3Client({
  region: process.env.AWS_REGION || 'ap-south-1',
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const BUCKET = process.env.S3_BUCKET || 'aohc-expense-management';

export const uploadFile = async (buffer, key, mimetype) => {
  await s3.send(new PutObjectCommand({
    Bucket: BUCKET,
    Key: key,
    Body: buffer,
    ContentType: mimetype,
  }));
  return key; // Return key only - use presigned URLs for access
};

export const extractKeyFromUrl = (url) => {
  if (!url || typeof url !== 'string') return null;
  const match = url.match(/amazonaws\.com\/(.+)$/);
  return match ? match[1] : (url.startsWith('http') ? null : url);
};

export const getSignedUrlForFile = async (key, expiresIn = 3600) => {
  const command = new GetObjectCommand({ Bucket: BUCKET, Key: key });
  return getSignedUrl(s3, command, { expiresIn });
};
