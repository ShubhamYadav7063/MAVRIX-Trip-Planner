// Cloudinary Upload Service
// This bypasses the need for Firebase Storage or a backend server for image uploads.

const CLOUD_NAME = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'demo';
const UPLOAD_PRESET = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'unsigned_preset';

export const uploadService = {
  /**
   * Uploads a File object to Cloudinary and returns the secure URL.
   */
  async uploadImage(file: File): Promise<string> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', UPLOAD_PRESET);
    formData.append('folder', 'mavrix_travel'); // Optional: organizes files into a folder

    try {
      const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Failed to upload image to Cloudinary');
      }

      const data = await response.json();
      return data.secure_url; // This is the public URL you will save in Firestore
    } catch (error) {
      console.error('Upload Error:', error);
      throw error;
    }
  }
};
