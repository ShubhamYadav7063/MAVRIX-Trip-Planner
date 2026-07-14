import { Timestamp } from 'firebase/firestore';

export interface User {
  id: string;
  uid?: string; // Optional for backward compatibility
  username: string;
  name: string;
  email: string;
  avatar: string;
  bio?: string;
  location?: string;
  travelStyle?: string;
  followers?: number;
  following?: number;
  achievements?: string[];
  createdAt?: Timestamp | any;
  updatedAt?: Timestamp | any;
}

export interface Conversation {
  id: string;
  participants: string[];
  name?: string;
  isGroup?: boolean;
  lastMessage?: string;
  lastMessageAt?: Timestamp | any;
  createdAt?: Timestamp | any;
}

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  attachments?: string[];
  status?: 'sent' | 'delivered' | 'read';
  seen?: boolean;
  createdAt?: Timestamp | any;
  readAt?: Timestamp | any;
}

export interface Post {
  id: string;
  authorId: string;
  caption: string;
  media: string | string[];
  location?: string;
  hashtags: string[];
  communityId?: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  savesCount: number;
  createdAt?: Timestamp | any;
  updatedAt?: Timestamp | any;
  userLiked?: boolean; // Hydrated client-side
}

export interface Like {
  id: string;
  userId: string;
  itemId: string; // postId or commentId
  itemType: 'post' | 'comment';
  createdAt?: Timestamp | any;
}

export interface Comment {
  id: string;
  postId: string;
  userId: string;
  content: string;
  likesCount: number;
  createdAt?: Timestamp | any;
}
