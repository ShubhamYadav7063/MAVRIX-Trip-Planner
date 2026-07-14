import { db } from '../firebase/firestore';
import {
  collection, query, getDocs, addDoc, serverTimestamp,
  doc, updateDoc, deleteDoc, where, onSnapshot,
  arrayUnion, arrayRemove, orderBy, limit
} from 'firebase/firestore';

export interface Group {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  createdBy: string;
  members: string[];
  createdAt?: any;
  lastMessage: string;
  lastMessageTime?: any;
  category?: string;
}

export interface GroupMessage {
  id: string;
  groupId: string;
  senderId: string;
  senderName: string;
  senderPhoto: string;
  text: string;
  createdAt?: any;
}

export const groupService = {
  // Create a new group
  async createGroup(name: string, description: string, createdBy: string, category: string = 'Travel', imageUrl: string = ''): Promise<Group> {
    const data = {
      name,
      description,
      imageUrl,
      createdBy,
      members: [createdBy],
      createdAt: serverTimestamp(),
      lastMessage: '',
      lastMessageTime: serverTimestamp(),
      category
    };
    const docRef = await addDoc(collection(db, 'groups'), data);
    return { id: docRef.id, ...data } as Group;
  },

  // Get all groups (one-time)
  async getGroups(): Promise<Group[]> {
    const snapshot = await getDocs(collection(db, 'groups'));
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Group));
  },

  // Real-time subscription to all groups
  subscribeToGroups(callback: (groups: Group[]) => void) {
    return onSnapshot(collection(db, 'groups'), (snapshot) => {
      const groups = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Group));
      groups.sort((a, b) => {
        const aTime = a.lastMessageTime?.toMillis?.() || 0;
        const bTime = b.lastMessageTime?.toMillis?.() || 0;
        return bTime - aTime;
      });
      callback(groups);
    }, (error) => console.error('Groups snapshot error:', error));
  },

  // Join a group
  async joinGroup(groupId: string, userId: string) {
    await updateDoc(doc(db, 'groups', groupId), {
      members: arrayUnion(userId)
    });
  },

  // Leave a group
  async leaveGroup(groupId: string, userId: string) {
    await updateDoc(doc(db, 'groups', groupId), {
      members: arrayRemove(userId)
    });
  },

  // Delete a group
  async deleteGroup(groupId: string) {
    await deleteDoc(doc(db, 'groups', groupId));
  },

  // Send a message to a group
  async sendGroupMessage(groupId: string, senderId: string, senderName: string, senderPhoto: string, text: string) {
    const msgData = {
      groupId,
      senderId,
      senderName,
      senderPhoto,
      text,
      createdAt: serverTimestamp()
    };
    await addDoc(collection(db, 'groupMessages'), msgData);

    // Update group's last message
    await updateDoc(doc(db, 'groups', groupId), {
      lastMessage: text,
      lastMessageTime: serverTimestamp()
    });
  },

  // Real-time subscription to group messages
  subscribeToGroupMessages(groupId: string, callback: (messages: GroupMessage[]) => void) {
    const q = query(
      collection(db, 'groupMessages'),
      where('groupId', '==', groupId)
    );
    return onSnapshot(q, (snapshot) => {
      const messages = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as GroupMessage));
      messages.sort((a, b) => {
        const aTime = a.createdAt?.toMillis?.() || 0;
        const bTime = b.createdAt?.toMillis?.() || 0;
        return aTime - bTime;
      });
      callback(messages);
    }, (error) => console.error('Group messages snapshot error:', error));
  }
};
