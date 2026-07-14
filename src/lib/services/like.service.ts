import { db } from '../firebase/firestore';
import { collection, query, getDocs, addDoc, serverTimestamp, doc, updateDoc, increment, deleteDoc, where, writeBatch } from 'firebase/firestore';

export const likeService = {
  async toggleLike(postId: string, userId: string) {
    const q = query(collection(db, 'likes'), where('postId', '==', postId), where('userId', '==', userId));
    const snapshot = await getDocs(q);

    const batch = writeBatch(db);
    const postRef = doc(db, 'posts', postId);

    if (snapshot.empty) {
      // Like
      const newLikeRef = doc(collection(db, 'likes'));
      batch.set(newLikeRef, {
        postId,
        userId,
        createdAt: serverTimestamp()
      });
      batch.update(postRef, {
        likesCount: increment(1)
      });
      await batch.commit();
      return true;
    } else {
      // Unlike
      const likeDoc = snapshot.docs[0];
      batch.delete(doc(db, 'likes', likeDoc.id));
      batch.update(postRef, {
        likesCount: increment(-1)
      });
      await batch.commit();
      return false;
    }
  },

  async getUserLikes(userId: string) {
    const q = query(collection(db, 'likes'), where('userId', '==', userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data().postId);
  }
};
