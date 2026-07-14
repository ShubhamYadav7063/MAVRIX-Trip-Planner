import { db } from '../firebase/firestore';
import { collection, query, getDocs, addDoc, serverTimestamp, doc, updateDoc, where, onSnapshot, limit, orderBy } from 'firebase/firestore';

export interface Message {
  id?: string;
  conversationId: string;
  senderId: string;
  content: string;
  attachments?: string[];
  status: 'sent' | 'delivered' | 'read';
  createdAt?: any;
  readAt?: any;
}

export const messagingService = {
  async getConversations(userId: string) {
    const q = query(collection(db, 'conversations'), where('participants', 'array-contains', userId));
    const snapshot = await getDocs(q);
    const convos = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    return convos.sort((a: any, b: any) => (b.lastMessageAt?.toMillis?.() || Date.now()) - (a.lastMessageAt?.toMillis?.() || Date.now()));
  },

  subscribeToConversations(userId: string, callback: (conversations: any[]) => void) {
    const q = query(collection(db, 'conversations'), where('participants', 'array-contains', userId));
    return onSnapshot(q, (snapshot) => {
      const convos = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      convos.sort((a: any, b: any) => (b.lastMessageAt?.toMillis?.() || Date.now()) - (a.lastMessageAt?.toMillis?.() || Date.now()));
      callback(convos);
    }, (error) => console.error("Conversations snapshot error:", error));
  },

  async createConversation(participants: string[], name: string = '', isGroup: boolean = false) {
    const data = {
      participants,
      name,
      isGroup,
      lastMessage: '',
      lastMessageAt: serverTimestamp(),
      createdAt: serverTimestamp()
    };
    const docRef = await addDoc(collection(db, 'conversations'), data);
    return { id: docRef.id, ...data };
  },

  async sendMessage(conversationId: string, senderId: string, content: string, attachments: string[] = []) {
    const messageData: Message = {
      conversationId,
      senderId,
      content,
      attachments,
      status: 'sent',
      createdAt: serverTimestamp()
    };
    const docRef = await addDoc(collection(db, 'messages'), messageData);

    await updateDoc(doc(db, 'conversations', conversationId), {
      lastMessage: content,
      lastMessageAt: serverTimestamp()
    });

    return { id: docRef.id, ...messageData };
  },

  subscribeToMessages(conversationId: string, limitCount: number = 50, callback: (messages: Message[]) => void) {
    let unsubscribeFallback: (() => void) | null = null;
    let isCancelled = false;

    const q = query(
      collection(db, 'messages'),
      where('conversationId', '==', conversationId),
      orderBy('createdAt', 'desc'),
      limit(limitCount)
    );

    const unsubscribePrimary = onSnapshot(q, (snapshot) => {
      if (isCancelled) return;
      const messages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message));
      // Sort ascending (chronological order)
      messages.sort((a: any, b: any) => (a.createdAt?.toMillis?.() || Date.now()) - (b.createdAt?.toMillis?.() || Date.now()));
      callback(messages);
    }, (error) => {
      if (isCancelled) return;
      console.warn("Messages index query failed or requires composite index. Falling back to client-side sorting/limiting:", error);
      
      const fallbackQ = query(
        collection(db, 'messages'),
        where('conversationId', '==', conversationId)
      );
      
      unsubscribeFallback = onSnapshot(fallbackQ, (snapshot) => {
        if (isCancelled) return;
        let messages = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Message));
        // Sort ascending
        messages.sort((a: any, b: any) => (a.createdAt?.toMillis?.() || Date.now()) - (b.createdAt?.toMillis?.() || Date.now()));
        // Slice to get latest `limitCount` messages
        if (messages.length > limitCount) {
          messages = messages.slice(messages.length - limitCount);
        }
        callback(messages);
      }, (err) => {
        console.error("Fallback message subscription failed:", err);
      });
    });

    return () => {
      isCancelled = true;
      unsubscribePrimary();
      if (unsubscribeFallback) {
        unsubscribeFallback();
      }
    };
  },

  async markMessageRead(messageId: string) {
    await updateDoc(doc(db, 'messages', messageId), {
      status: 'read',
      readAt: serverTimestamp()
    });
  }
};
