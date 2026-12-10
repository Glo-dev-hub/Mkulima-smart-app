import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '../firebase/config';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function uploadImageToStorage(
  folder: 'products' | 'profiles' | 'consultations',
  userId: string,
  file: File
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Only image files (JPG, PNG, WebP) are allowed.');
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error('Image exceeds the 5 MB file size limit.');
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storagePath = `${folder}/${userId}/${Date.now()}_${safeName}`;
  const storageRef = ref(storage, storagePath);

  try {
    const snapshot = await uploadBytes(storageRef, file, {
      contentType: file.type,
    });
    return await getDownloadURL(snapshot.ref);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('storage/unauthorized') || message.includes('CORS')) {
      throw new Error(
        'Firebase Storage upload was blocked. Ensure Firebase Storage is enabled and storage.rules are deployed in the Firebase Console for project mkulima-smart-3a960.'
      );
    }
    throw new Error(`Image upload failed: ${message}`);
  }
}
