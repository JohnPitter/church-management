import * as functions from 'firebase-functions/v1';
import * as admin from 'firebase-admin';
import { loadAccess } from './access';

// Cloud Function to upload stream thumbnails
// This bypasses CORS issues by handling upload server-side
export const uploadStreamThumbnail = functions
  .region('southamerica-east1')
  .https.onCall(async (data: any, context: functions.https.CallableContext) => {
    const access = await loadAccess(context);
    access.requireAction('transmissions', 'create', ['admin', 'secretary'].includes(access.account.role));

    const { fileData, fileName, contentType } = data ?? {};
    const maximumBytes = 8 * 1024 * 1024;
    if (typeof fileData !== 'string' || typeof fileName !== 'string' || !fileName.trim()
      || fileName.length > 160 || !['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(contentType)
      || fileData.length > Math.ceil(maximumBytes / 3) * 4) {
      throw new functions.https.HttpsError('invalid-argument', 'Envie uma imagem suportada de até 8 MB');
    }
    const fileBuffer = Buffer.from(fileData, 'base64');
    if (!fileBuffer.length || fileBuffer.length > maximumBytes) {
      throw new functions.https.HttpsError('invalid-argument', 'Arquivo de imagem inválido');
    }

    try {
      const bucket = admin.storage().bucket();
      const timestamp = Date.now();
      const sanitizedName = fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
      const filename = `streams/thumbnails/${timestamp}_${sanitizedName}`;

      // Upload to Firebase Storage
      const file = bucket.file(filename);
      await file.save(fileBuffer, {
        metadata: {
          contentType,
          metadata: {
            uploadedBy: access.uid,
            uploadedAt: new Date().toISOString()
          }
        },
        public: true // Make file publicly readable
      });

      // Get download URL
      const [url] = await file.getSignedUrl({
        action: 'read',
        expires: '03-01-2500' // Far future expiry
      });

      // Or use public URL
      const publicUrl = `https://storage.googleapis.com/${bucket.name}/${filename}`;

      return {
        success: true,
        url: publicUrl,
        signedUrl: url
      };
    } catch (error: any) {
      console.error('Error uploading thumbnail:', error);
      throw new functions.https.HttpsError(
        'internal',
        `Failed to upload thumbnail: ${error.message}`
      );
    }
  });
