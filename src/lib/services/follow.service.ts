import { collection, doc, writeBatch, increment, getDoc, query, where, getDocs } from 'firebase/firestore';
import { db } from '../firebase/firestore';

export const followService = {
  /**
   * Toggle follow status between follower and target
   */
  async toggleFollow(followerId: string, targetId: string) {
    if (followerId === targetId) throw new Error("Cannot follow yourself");

    const batch = writeBatch(db);
    const followId = `${followerId}_${targetId}`;
    const followRef = doc(db, 'follows', followId);
    const followerUserRef = doc(db, 'users', followerId);
    const targetUserRef = doc(db, 'users', targetId);

    const followSnap = await getDoc(followRef);
    const isFollowing = followSnap.exists();

    if (isFollowing) {
      // Unfollow
      batch.delete(followRef);
      batch.update(followerUserRef, { following: increment(-1) });
      batch.update(targetUserRef, { followers: increment(-1) });
    } else {
      // Follow
      batch.set(followRef, {
        followerId,
        targetId,
        createdAt: Date.now()
      });
      batch.update(followerUserRef, { following: increment(1) });
      batch.update(targetUserRef, { followers: increment(1) });
    }

    await batch.commit();
    return !isFollowing; // returns new follow status
  },

  /**
   * Check if a specific user is following a target user
   */
  async isFollowing(followerId: string, targetId: string) {
    const followId = `${followerId}_${targetId}`;
    const followRef = doc(db, 'follows', followId);
    const snap = await getDoc(followRef);
    return snap.exists();
  },

  /**
   * Get an array of IDs that the user is following
   */
  async getFollowingIds(userId: string) {
    const q = query(collection(db, 'follows'), where('followerId', '==', userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => doc.data().targetId);
  }
};
