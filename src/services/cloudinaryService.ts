export type CloudinaryUploadFolder = 'products' | 'profiles' | 'consultations' | 'articles';

export interface CloudinaryUploadProgress {
  fileIndex: number;
  totalFiles: number;
  fileName: string;
  percent: number;
}

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'];

function getCloudinaryConfig(): { cloudName: string; uploadPreset: string } {
  const cloudName = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim();
  const uploadPreset = (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '').trim();
  return { cloudName, uploadPreset };
}

export function isCloudinaryConfigured(): boolean {
  const { cloudName, uploadPreset } = getCloudinaryConfig();
  return Boolean(cloudName && uploadPreset);
}

export function formatBytesToMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function validateImageFile(file: File): string | null {
  if (!file) {
    return 'No file selected.';
  }
  if (file.size === 0) {
    return `"${file.name}" is empty (0 bytes). Please choose a valid image file.`;
  }
  const mime = file.type.toLowerCase();
  const lowerName = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_IMAGE_EXTENSIONS.some((ext) => lowerName.endsWith(ext));
  const hasAllowedMime = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(mime);

  if (!hasAllowedMime && !(mime === '' && hasAllowedExt)) {
    return `"${file.name}" is not a supported image format. Please upload a JPG, PNG, or WebP image.`;
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return `"${file.name}" is ${formatBytesToMb(file.size)}, which exceeds the 5 MB limit.`;
  }
  return null;
}

function mapCloudinaryError(status: number, rawMessage?: string): string {
  const msg = (rawMessage || '').trim();
  const lower = msg.toLowerCase();

  if (lower.includes('upload preset') && lower.includes('not found')) {
    return 'Cloudinary upload preset was not found. Verify VITE_CLOUDINARY_UPLOAD_PRESET matches your unsigned preset name in Cloudinary.';
  }
  if (lower.includes('whitelisted') || lower.includes('unsigned')) {
    return 'The configured Cloudinary upload preset is not enabled for unsigned uploads. Set Signing Mode to "Unsigned" in Cloudinary Settings.';
  }
  if (lower.includes('file size too large') || status === 413) {
    return 'Image exceeds the maximum upload file size allowed by Cloudinary (5 MB max).';
  }
  if (lower.includes('invalid image file') || lower.includes('unsupported')) {
    return 'Cloudinary rejected the file format. Please upload a valid JPG, PNG, or WebP image.';
  }
  if (lower.includes('cloud_name') || status === 401 || status === 404) {
    return 'Cloudinary configuration error. Check that VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET are valid.';
  }
  return msg ? `Cloudinary upload failed: ${msg}` : `Cloudinary upload failed (HTTP ${status}).`;
}

export function uploadImageToCloudinary(
  folder: CloudinaryUploadFolder,
  userId: string,
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) {
    return Promise.reject(new Error(validationError));
  }

  const { cloudName, uploadPreset } = getCloudinaryConfig();
  if (!cloudName || !uploadPreset) {
    return Promise.reject(
      new Error(
        'Cloudinary upload is not configured. Add VITE_CLOUDINARY_CLOUD_NAME and VITE_CLOUDINARY_UPLOAD_PRESET to your environment variables.'
      )
    );
  }

  const safeFolderOwner = userId.replace(/[^a-zA-Z0-9_-]/g, '') || 'shared';
  const targetFolder = `mkulima-smart/${folder}/${safeFolderOwner}`;
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`;

  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', uploadPreset);
    formData.append('folder', targetFolder);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint);
    xhr.timeout = 45000;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0 && onProgress) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      let parsed: { secure_url?: string; error?: { message?: string } } | null = null;
      try {
        parsed = JSON.parse(xhr.responseText) as {
          secure_url?: string;
          error?: { message?: string };
        };
      } catch {
        parsed = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && parsed?.secure_url) {
        const url = parsed.secure_url.trim();
        if (!url.startsWith('https://')) {
          reject(new Error('Cloudinary did not return a secure HTTPS image URL.'));
          return;
        }
        if (url.length > 600) {
          reject(new Error('Uploaded image URL exceeds maximum supported length.'));
          return;
        }
        onProgress?.(100);
        resolve(url);
        return;
      }

      reject(new Error(mapCloudinaryError(xhr.status, parsed?.error?.message)));
    };

    xhr.onerror = () => {
      reject(
        new Error(
          'Network error while uploading image to Cloudinary. Check your internet connection and try again.'
        )
      );
    };

    xhr.ontimeout = () => {
      reject(new Error('Image upload timed out. Please try a smaller photo or retry on a stronger connection.'));
    };

    xhr.send(formData);
  });
}

export async function uploadMultipleImagesToCloudinary(
  folder: CloudinaryUploadFolder,
  userId: string,
  files: File[],
  onProgress?: (progress: CloudinaryUploadProgress) => void
): Promise<string[]> {
  if (files.length === 0) return [];

  for (const file of files) {
    const err = validateImageFile(file);
    if (err) throw new Error(err);
  }

  const uploadedUrls: string[] = [];
  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const url = await uploadImageToCloudinary(folder, userId, file, (filePct) => {
      if (onProgress) {
        const overall = Math.round(((i + filePct / 100) / files.length) * 100);
        onProgress({
          fileIndex: i,
          totalFiles: files.length,
          fileName: file.name,
          percent: overall,
        });
      }
    });
    uploadedUrls.push(url);
  }
  return uploadedUrls;
}
