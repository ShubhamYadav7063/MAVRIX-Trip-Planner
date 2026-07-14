import { db } from '../firebase/firestore';
import { collection, query, orderBy, limit, getDocs, addDoc, serverTimestamp, doc, updateDoc, increment, deleteDoc, where, writeBatch, startAfter, QueryDocumentSnapshot } from 'firebase/firestore';
import { Post, Comment } from '../types/social';

export const feedService = {
  async getPosts(limitCount = 10, lastDoc?: QueryDocumentSnapshot) {
    let q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(limitCount));
    
    if (lastDoc) {
      q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'), startAfter(lastDoc), limit(limitCount));
    }
    
    const snapshot = await getDocs(q);
    const posts = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Post));
    const lastVisible = snapshot.docs[snapshot.docs.length - 1];
    
    return { posts, lastVisible };
  },

  async createPost(data: Omit<Post, 'id' | 'likesCount' | 'commentsCount' | 'sharesCount' | 'savesCount' | 'createdAt' | 'updatedAt' | 'userLiked'>) {
    const postData = {
      ...data,
      likesCount: 0,
      commentsCount: 0,
      sharesCount: 0,
      savesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    const docRef = await addDoc(collection(db, 'posts'), postData);
    return { id: docRef.id, ...postData };
  },

  async deletePost(postId: string) {
    await deleteDoc(doc(db, 'posts', postId));
  },

  async getComments(postId: string) {
    const q = query(collection(db, 'comments'), where('postId', '==', postId), orderBy('createdAt', 'asc'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  },

  async addComment(postId: string, authorId: string, content: string, parentId?: string) {
    const batch = writeBatch(db);
    const commentRef = doc(collection(db, 'comments'));
    
    const commentData = {
      postId,
      authorId,
      content,
      parentId: parentId || null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    
    batch.set(commentRef, commentData);
    
    // Increment post comment count
    const postRef = doc(db, 'posts', postId);
    batch.update(postRef, {
      commentsCount: increment(1)
    });

    await batch.commit();
    return { id: commentRef.id, ...commentData };
  },

  async deleteComment(commentId: string, postId: string) {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'comments', commentId));
    batch.update(doc(db, 'posts', postId), {
      commentsCount: increment(-1)
    });
    await batch.commit();
  }
};
