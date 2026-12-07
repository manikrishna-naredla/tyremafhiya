/**
 * Cloudinary URL transformation & upload helpers.
 * Automatically injects f_auto,q_auto,w_{width} into Cloudinary URLs
 * while cleanly passing through local /extracted-assets/*.jpg paths.
 */

export function getOptimizedImageUrl(url: string | undefined, width = 800): string {
  if (!url) return '/extracted-assets/hero-car.jpg';
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    return url.replace('/upload/', `/upload/f_auto,q_auto,w_${width}/`);
  }
  return url;
}

export function getImageSrcSet(url: string | undefined, widths: number[] = [400, 800, 1200]): string | undefined {
  if (!url || !url.includes('res.cloudinary.com') || !url.includes('/upload/')) {
    return undefined;
  }
  return widths
    .map((w) => `${url.replace('/upload/', `/upload/f_auto,q_auto,w_${w}/`)} ${w}w`)
    .join(', ');
}

export async function uploadImageToCloudinaryOrDataUrl(file: File): Promise<string> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME;
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET;

  if (
    cloudName &&
    uploadPreset &&
    cloudName !== 'your-cloudinary-cloud-name' &&
    uploadPreset !== 'your-unsigned-upload-preset'
  ) {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', uploadPreset);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: formData,
    });
    if (res.ok) {
      const data = (await res.json()) as {secure_url?: string};
      if (data.secure_url) {
        return data.secure_url;
      }
    }
  }

  // Fallback to compressed base64 data URL so uploads work immediately in preview
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Failed to read image file'));
    reader.readAsDataURL(file);
  });
}
