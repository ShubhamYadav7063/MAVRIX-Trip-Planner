import { db } from '../firebase/firestore';
import { collection, query, getDocs, addDoc, serverTimestamp, doc, updateDoc, increment, deleteDoc, where } from 'firebase/firestore';

export interface Community {
  id?: string;
  name: string;
  description: string;
  members: number;
  isPrivate: boolean;
}

export const communityService = {
  async getCommunities() {
    const q = query(collection(db, 'communities'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Community));
  },

  async joinCommunity(communityId: string, userId: string) {
    const memberData = {
      communityId,
      userId,
      joinedAt: serverTimestamp()
    };
    await addDoc(collection(db, 'communityMembers'), memberData);
    
    await updateDoc(doc(db, 'communities', communityId), {
      members: increment(1)
    });
  },

  async leaveCommunity(communityId: string, userId: string) {
    const q = query(collection(db, 'communityMembers'), where('communityId', '==', communityId), where('userId', '==', userId));
    const snapshot = await getDocs(q);
    
    if (!snapshot.empty) {
      await deleteDoc(doc(db, 'communityMembers', snapshot.docs[0].id));
      await updateDoc(doc(db, 'communities', communityId), {
        members: increment(-1)
      });
    }
  },

  async getUserCommunities(userId: string) {
    const q = query(collection(db, 'communityMembers'), where('userId', '==', userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data().communityId);
  }
};
