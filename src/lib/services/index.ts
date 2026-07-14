import { db } from '../firebase/firestore';
import { collection, query, getDocs, addDoc, serverTimestamp, doc, updateDoc, increment, deleteDoc, where } from 'firebase/firestore';

export const followService = {
  async toggleFollow(followerId: string, followingId: string) {
    const q = query(collection(db, 'follows'), where('followerId', '==', followerId), where('followingId', '==', followingId));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      // Follow
      await addDoc(collection(db, 'follows'), {
        followerId,
        followingId,
        createdAt: serverTimestamp()
      });
      return true;
    } else {
      // Unfollow
      const followDoc = snapshot.docs[0];
      await deleteDoc(doc(db, 'follows', followDoc.id));
      return false;
    }
  }
};

export interface Itinerary {
  id?: string;
  ownerId: string;
  title: string;
  description: string;
  days: any[];
  budget: string;
  country: string;
  city: string;
  visibility: 'private' | 'friends' | 'public' | 'community';
  createdAt?: any;
  updatedAt?: any;
}

export const itineraryService = {
  async getPublicItineraries() {
    const q = query(collection(db, 'itineraries'), where('visibility', '==', 'public'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Itinerary));
  },

  async getUserItineraries(userId: string) {
    const q = query(collection(db, 'itineraries'), where('ownerId', '==', userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Itinerary));
  },

  async createItinerary(data: Omit<Itinerary, 'id' | 'createdAt' | 'updatedAt'>) {
    const docData = {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    const docRef = await addDoc(collection(db, 'itineraries'), docData);
    return { id: docRef.id, ...docData };
  },

  async duplicateItinerary(itineraryId: string, newOwnerId: string) {
    // Fetch original
    const docSnap = await getDocs(query(collection(db, 'itineraries'), where('__name__', '==', itineraryId)));
    if (docSnap.empty) throw new Error("Itinerary not found");
    
    const original = docSnap.docs[0].data() as Itinerary;
    return await this.createItinerary({
      ...original,
      ownerId: newOwnerId,
      title: `${original.title} (Copy)`,
      visibility: 'private'
    });
  }
};

export const notificationService = {
  async getNotifications(userId: string) {
    const q = query(collection(db, 'notifications'), where('userId', '==', userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  },

  async createNotification(data: { userId: string, type: string, sourceId: string, content: string }) {
    await addDoc(collection(db, 'notifications'), {
      ...data,
      isRead: false,
      createdAt: serverTimestamp()
    });
  },

  async markAsRead(notificationId: string) {
    await updateDoc(doc(db, 'notifications', notificationId), {
      isRead: true
    });
  }
};
