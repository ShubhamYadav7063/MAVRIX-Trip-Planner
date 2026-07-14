import { db } from '../firebase/firestore';
import { collection, query, where, orderBy, getDocs, addDoc, serverTimestamp, doc, setDoc, getDoc } from 'firebase/firestore';
import { uploadService } from './upload.service';

export interface Story {
  id?: string;
  userId: string;
  content: string; // Cloudinary URL
  createdAt: number;
  viewed?: boolean; // Client-side property
}

export const storyService = {
  async getActiveStories(currentUserId: string): Promise<Story[]> {
    const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
    
    // We fetch stories from all users for simplicity. In a real app, you'd filter by followed users.
    const q = query(
      collection(db, 'stories'), 
      where('createdAt', '>=', twentyFourHoursAgo),
      orderBy('createdAt', 'asc')
    );
    
    const snapshot = await getDocs(q);
    const stories = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Story));

    // Check which ones the current user has viewed
    for (let story of stories) {
      if (!story.id) continue;
      const viewRef = doc(db, `stories/${story.id}/views`, currentUserId);
      const viewSnap = await getDoc(viewRef);
      story.viewed = viewSnap.exists();
    }

    return stories;
  },

  async uploadStory(userId: string, file: File): Promise<Story> {
    const contentUrl = await uploadService.uploadImage(file);
    const storyData = {
      userId,
      content: contentUrl,
      createdAt: Date.now(), // using client Date.now() for easy querying
    };
    const docRef = await addDoc(collection(db, 'stories'), storyData);
    return { id: docRef.id, ...storyData, viewed: true };
  },

  async markAsViewed(storyId: string, userId: string) {
    const viewRef = doc(db, `stories/${storyId}/views`, userId);
    await setDoc(viewRef, {
      viewedAt: serverTimestamp()
    });
  }
};
