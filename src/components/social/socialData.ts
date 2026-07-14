export interface UserProfile {
  id: string;
  username: string;
  name: string;
  avatar: string;
  bio: string;
  location: string;
  travelStyle: string;
  followers: number;
  following: number;
  achievements: string[];
}

export interface Post {
  id: string;
  userId: string;
  type: 'image' | 'video' | 'text';
  content: string | string[]; // URL or array of URLs for carousels
  caption: string;
  location: string;
  tags: string[];
  likes: number;
  userLiked?: boolean;
  commentsCount: number;
  createdAt: number;
}

export interface Story {
  id: string;
  userId: string;
  content: string; // Image URL
  createdAt: number;
  expiresAt: number;
  viewed: boolean;
}

export interface Collection {
  id: string;
  name: string;
  coverImage?: string;
  postIds: string[];
}

export interface Community {
  id: string;
  name: string;
  description: string;
  members: number;
  isPrivate: boolean;
  joined: boolean;
}

export interface PostComment {
  id: string;
  postId: string;
  userId: string;
  text: string;
  createdAt: number;
  parentId?: string; // For nested replies
}

export const INITIAL_COMMENTS: PostComment[] = [];

export const INITIAL_COLLECTIONS: Collection[] = [
  { id: 'col1', name: 'Europe 2024', postIds: ['p1'], coverImage: 'https://images.unsplash.com/photo-1523906834658-6e24ef2386f9?auto=format&fit=crop&q=80' },
  { id: 'col2', name: 'Dream Destinations', postIds: ['p2'], coverImage: 'https://images.unsplash.com/photo-1542051812871-75f56cc9a8a2?auto=format&fit=crop&q=80' }
];

export const INITIAL_USER: UserProfile = {
  id: 'u1',
  username: 'mavrix_explorer',
  name: 'Alex Wander',
  avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
  bio: 'Chasing sunsets and new horizons 🌅 | 30 countries and counting',
  location: 'San Francisco, CA',
  travelStyle: 'Adventure Backpacker',
  followers: 1250,
  following: 340,
  achievements: ['First Post', 'Explorer']
};

export const INITIAL_POSTS: Post[] = [];

export const INITIAL_STORIES: Story[] = [
  {
    id: 's1',
    userId: 'u2',
    content: 'https://images.unsplash.com/photo-1506929562872-bb421503ef21?auto=format&fit=crop&q=80',
    createdAt: Date.now() - 3600000,
    expiresAt: Date.now() + 82800000,
    viewed: false
  },
  {
    id: 's2',
    userId: 'u3',
    content: 'https://images.unsplash.com/photo-1499856871958-5b9627545d1a?auto=format&fit=crop&q=80',
    createdAt: Date.now() - 7200000,
    expiresAt: Date.now() + 79200000,
    viewed: false
  },
  {
    id: 's3',
    userId: 'u4',
    content: 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&q=80',
    createdAt: Date.now() - 14400000,
    expiresAt: Date.now() + 72000000,
    viewed: false
  },
  {
    id: 's4',
    userId: 'u1',
    content: 'https://images.unsplash.com/photo-1454391304352-2bf4678b1a7a?auto=format&fit=crop&q=80',
    createdAt: Date.now() - 18000000,
    expiresAt: Date.now() + 68400000,
    viewed: true
  }
];

export const INITIAL_COMMUNITIES: Community[] = [
  {
    id: 'c1',
    name: 'Solo Travelers',
    description: 'A place for solo adventurers to connect, share tips, and plan meetups.',
    members: 45000,
    isPrivate: false,
    joined: false
  },
  {
    id: 'c2',
    name: 'Europe Budget Trips',
    description: 'How to see Europe on a shoestring budget. Hostel reviews, train hacks, and cheap eats.',
    members: 12000,
    isPrivate: false,
    joined: true
  },
  {
    id: 'c3',
    name: 'Digital Nomads',
    description: 'Working from anywhere. Coffee shop recommendations, visa discussions, and coliving.',
    members: 89000,
    isPrivate: false,
    joined: false
  }
];

export const MOCK_USERS = {
  'u1': INITIAL_USER,
  'u2': { id: 'u2', username: 'travel_sarah', name: 'Sarah Wilson', avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=150&q=80' },
  'u3': { id: 'u3', username: 'tokyo_mike', name: 'Mike Chen', avatar: 'https://images.unsplash.com/photo-1599566150163-29194dcaad36?auto=format&fit=crop&w=150&q=80' },
  'u4': { id: 'u4', username: 'hiker_dan', name: 'Dan Walker', avatar: 'https://images.unsplash.com/photo-1527980965255-d3b416303d12?auto=format&fit=crop&w=150&q=80' }
};
