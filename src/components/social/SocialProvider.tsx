import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { MOCK_USERS } from './socialData';
import { feedService } from '../../lib/services/feed.service';
import { communityService } from '../../lib/services/community.service';
import { likeService } from '../../lib/services/like.service';
import { userService } from '../../lib/services/user.service';
import { followService } from '../../lib/services/follow.service';
import { storyService } from '../../lib/services/story.service';
import { useAuth } from '../../providers/AuthProvider';
import { doc, getDoc, collection, query, orderBy, where, onSnapshot, writeBatch, addDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase/firestore';
import { toast } from 'sonner';

interface SocialContextType {
  currentUser: any;
  posts: any[];
  stories: any[];
  communities: any[];
  comments: any[];
  savedPosts: string[];
  collections: any[];
  notifications: any[];
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  addStory: (file: File) => Promise<void>;
  markStoryViewed: (storyId: string) => void;
  addPost: (post: any) => void;
  deletePost: (postId: string) => void;
  updateProfile: (data: any) => Promise<void>;
  toggleFollow: (userId: string) => void;
  userFollowing: string[];
  addComment: (postId: string, text: string, parentId?: string) => void;
  toggleLike: (postId: string) => void;
  toggleSave: (postId: string) => void;
  saveToCollection: (postId: string, collectionId: string) => void;
  createCollection: (name: string, firstPostId?: string) => void;
  joinCommunity: (communityId: string) => void;
  leaveCommunity: (communityId: string) => void;
  getUserById: (id: string) => any;
}

const SocialContext = createContext<SocialContextType | undefined>(undefined);

export function SocialProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  
  // States backed by Firestore Realtime Listeners
  const [currentUserProfile, setCurrentUserProfile] = useState<any>(null);
  const [postsState, setPostsState] = useState<any[]>([]);
  const [storiesState, setStoriesState] = useState<any[]>([]);
  const [communitiesState, setCommunitiesState] = useState<any[]>([]);
  const [userLikesState, setUserLikesState] = useState<string[]>([]);
  const [userFollowingState, setUserFollowingState] = useState<string[]>([]);
  const [savedPosts, setSavedPosts] = useState<string[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [collections, setCollections] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const pendingLikesRef = useRef<Set<string>>(new Set());

  // Setup current user identity
  const currentUser = currentUserProfile || (user ? {
    id: user.uid,
    username: user.email?.split('@')[0] || 'user',
    name: user.displayName || 'Traveler',
    avatar: user.photoURL || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
    bio: '',
    location: '',
    travelStyle: '',
    followers: 0,
    following: 0,
    achievements: []
  } : MOCK_USERS['u1']);

  // 1. Listen to User Profile
  useEffect(() => {
    if (!user?.uid) {
      setCurrentUserProfile(null);
      return;
    }
    const unsubscribe = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setCurrentUserProfile({
          id: snap.id,
          name: data.name || data.displayName || user.displayName || 'Traveler',
          avatar: data.avatar || data.photoURL || user.photoURL || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80',
          ...data
        });
      }
    });
    return () => unsubscribe();
  }, [user?.uid]);

  // 2. Listen to Posts
  useEffect(() => {
    const q = query(collection(db, 'posts'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setPostsState(fetched);
    }, (error) => {
      console.error("Posts listener error:", error);
    });
    return () => unsubscribe();
  }, []);

  // 3. Listen to User Likes
  useEffect(() => {
    if (!currentUser?.id) {
      setUserLikesState([]);
      return;
    }
    const q = query(collection(db, 'likes'), where('userId', '==', currentUser.id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const likedIds = snapshot.docs.map(doc => doc.data().postId);
      setUserLikesState(likedIds);
    });
    return () => unsubscribe();
  }, [currentUser?.id]);

  // 4. Listen to User Following
  useEffect(() => {
    if (!currentUser?.id) {
      setUserFollowingState([]);
      return;
    }
    const q = query(collection(db, 'follows'), where('followerId', '==', currentUser.id));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const followingIds = snapshot.docs.map(doc => doc.data().targetId);
      setUserFollowingState(followingIds);
    });
    return () => unsubscribe();
  }, [currentUser?.id]);

  // 5. Listen to Communities
  useEffect(() => {
    const q = query(collection(db, 'communities'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setCommunitiesState(fetched);
    });
    return () => unsubscribe();
  }, []);

  // 6. Listen to Active Stories & viewed status
  useEffect(() => {
    if (!currentUser?.id) {
      setStoriesState([]);
      return;
    }
    const twentyFourHoursAgo = Date.now() - 24 * 60 * 60 * 1000;
    const q = query(
      collection(db, 'stories'), 
      where('createdAt', '>=', twentyFourHoursAgo),
      orderBy('createdAt', 'asc')
    );
    
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      const fetchedStories = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as any));
      
      const storiesWithViewStatus = await Promise.all(fetchedStories.map(async (story) => {
        const viewRef = doc(db, `stories/${story.id}/views`, currentUser.id);
        const viewSnap = await getDoc(viewRef);
        return { ...story, viewed: viewSnap.exists() };
      }));
      
      setStoriesState(storiesWithViewStatus);
    });
    
  }, [currentUser?.id]);

  // 7. Listen to Notifications
  useEffect(() => {
    if (!currentUser?.id) {
      setNotifications([]);
      return;
    }
    const q = query(
      collection(db, 'notifications'),
      where('userId', '==', currentUser.id),
      orderBy('createdAt', 'desc')
    );
    const unsubscribe = onSnapshot(q, async (snapshot) => {
      if (snapshot.empty) {
        // Pre-populate with some beautiful mock notifications if empty
        const initialNotifs = [
          { userId: currentUser.id, senderId: 'u2', type: 'like', sourceId: 'p1', content: 'liked your post', isRead: false, createdAt: Date.now() - 120000 },
          { userId: currentUser.id, senderId: 'u3', type: 'comment', sourceId: 'p2', content: 'commented: "Looks amazing! Enjoy your trip."', isRead: false, createdAt: Date.now() - 3600000 },
          { userId: currentUser.id, senderId: 'u4', type: 'follow', sourceId: 'u4', content: 'started following you', isRead: true, createdAt: Date.now() - 10800000 },
          { userId: currentUser.id, senderId: 'u2', type: 'community', sourceId: 'c1', content: 'invited you to join Solo Travelers', isRead: true, createdAt: Date.now() - 86400000 }
        ];
        for (const notif of initialNotifs) {
          try {
            await addDoc(collection(db, 'notifications'), notif);
          } catch (e) {
            console.error("Failed to add initial notification:", e);
          }
        }
        return;
      }
      const fetched = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setNotifications(fetched);
    }, (error) => {
      console.error("Notifications listener error:", error);
    });
    return () => unsubscribe();
  }, [currentUser?.id]);

  // Map likes and liked state to raw posts state dynamically for the UI
  const posts = postsState.map((post: any) => ({
    ...post,
    likes: post.likesCount || 0,
    userLiked: userLikesState.includes(post.id)
  }));

  const stories = storiesState;
  const communities = communitiesState;
  const userFollowing = userFollowingState;

  // Actions
  const addPost = async (postData: any) => {
    try {
      await feedService.createPost({ ...postData, authorId: currentUser.id });
    } catch (err) {
      toast.error("Failed to create post");
    }
  };

  const deletePost = async (postId: string) => {
    try {
      await feedService.deletePost(postId);
      toast.success("Post deleted successfully");
    } catch (err) {
      toast.error("Failed to delete post");
    }
  };

  const updateProfile = async (data: any) => {
    try {
      await userService.updateProfile(currentUser.id, data);
    } catch (err) {
      toast.error("Failed to update profile");
      throw err;
    }
  };

  const toggleLike = async (postId: string) => {
    if (pendingLikesRef.current.has(postId)) {
      return;
    }
    pendingLikesRef.current.add(postId);

    const isCurrentlyLiked = userLikesState.includes(postId);
    
    // Optimistic UI updates
    setUserLikesState(prev => isCurrentlyLiked ? prev.filter(id => id !== postId) : [...prev, postId]);
    setPostsState(prev => prev.map(p => {
      if (p.id === postId) {
        return {
          ...p,
          likesCount: isCurrentlyLiked ? Math.max(0, (p.likesCount || 0) - 1) : (p.likesCount || 0) + 1
        };
      }
      return p;
    }));

    try {
      const isLiked = await likeService.toggleLike(postId, currentUser.id);
      if (isLiked) {
        const targetPost = postsState.find(p => p.id === postId);
        if (targetPost && targetPost.authorId !== currentUser.id) {
          await addDoc(collection(db, 'notifications'), {
            userId: targetPost.authorId,
            senderId: currentUser.id,
            type: 'like',
            sourceId: postId,
            content: 'liked your post',
            isRead: false,
            createdAt: Date.now()
          });
        }
      }
    } catch (err) {
      console.error("Toggle like failed", err);
      // Revert optimistic updates on error
      setUserLikesState(prev => isCurrentlyLiked ? [...prev, postId] : prev.filter(id => id !== postId));
      setPostsState(prev => prev.map(p => {
        if (p.id === postId) {
          return {
            ...p,
            likesCount: isCurrentlyLiked ? (p.likesCount || 0) + 1 : Math.max(0, (p.likesCount || 0) - 1)
          };
        }
        return p;
      }));
      toast.error("Failed to toggle like");
    } finally {
      pendingLikesRef.current.delete(postId);
    }
  };

  const toggleFollow = async (targetId: string) => {
    const isFollowing = userFollowingState.includes(targetId);
    
    // Optimistic UI updates
    setUserFollowingState(prev => isFollowing ? prev.filter(id => id !== targetId) : [...prev, targetId]);
    if (currentUserProfile) {
      setCurrentUserProfile((prev: any) => prev ? {
        ...prev,
        following: isFollowing ? Math.max(0, (prev.following || 0) - 1) : (prev.following || 0) + 1
      } : null);
    }

    try {
      await followService.toggleFollow(currentUser.id, targetId);
    } catch (err) {
      console.error("Toggle follow failed", err);
      // Revert updates on error
      setUserFollowingState(prev => isFollowing ? [...prev, targetId] : prev.filter(id => id !== targetId));
      if (currentUserProfile) {
        setCurrentUserProfile((prev: any) => prev ? {
          ...prev,
          following: isFollowing ? (prev.following || 0) + 1 : Math.max(0, (prev.following || 0) - 1)
        } : null);
      }
      toast.error("Failed to update follow status");
    }
  };

  const addStory = async (file: File) => {
    try {
      await storyService.uploadStory(currentUser.id, file);
      toast.success("Story uploaded successfully!");
    } catch (err) {
      toast.error("Failed to upload story");
      throw err;
    }
  };

  const markStoryViewed = async (storyId: string) => {
    try {
      await storyService.markAsViewed(storyId, currentUser.id);
      // Update local state to viewed
      setStoriesState(prev => prev.map(s => s.id === storyId ? { ...s, viewed: true } : s));
    } catch (err) {
      console.error("Failed to mark story as viewed", err);
    }
  };

  const joinCommunity = async (communityId: string) => {
    try {
      await communityService.joinCommunity(communityId, currentUser.id);
      toast.success("Joined community!");
    } catch (err) {
      toast.error("Failed to join community");
    }
  };

  const leaveCommunity = async (communityId: string) => {
    try {
      await communityService.leaveCommunity(communityId, currentUser.id);
      toast.success("Left community");
    } catch (err) {
      toast.error("Failed to leave community");
    }
  };

  const addComment = async (postId: string, text: string, parentId?: string) => {
    try {
      await feedService.addComment(postId, currentUser.id, text, parentId);
    } catch (err) {
      toast.error("Failed to add comment");
    }
  };

  const toggleSave = (postId: string) => setSavedPosts(prev => prev.includes(postId) ? prev.filter(id => id !== postId) : [...prev, postId]);
  const saveToCollection = (postId: string, collectionId: string) => {};
  const createCollection = (name: string, firstPostId?: string) => {};
  
  const markNotificationAsRead = async (notificationId: string) => {
    try {
      const docRef = doc(db, 'notifications', notificationId);
      await updateDoc(docRef, { isRead: true });
    } catch (err) {
      console.error("Failed to mark notification as read:", err);
    }
  };

  const markAllNotificationsAsRead = async () => {
    try {
      const batch = writeBatch(db);
      notifications.forEach(n => {
        if (!n.isRead) {
          batch.update(doc(db, 'notifications', n.id), { isRead: true });
        }
      });
      await batch.commit();
      toast.success("All notifications marked as read");
    } catch (err) {
      console.error("Failed to mark all as read:", err);
      toast.error("Failed to mark all as read");
    }
  };

  const getUserById = (id: string) => {
    if (id === currentUser?.id) return currentUser;
    return MOCK_USERS[id as keyof typeof MOCK_USERS] || {
      id,
      name: 'Traveler',
      username: 'traveler_' + (id ? id.substring(0, 4) : 'user'),
      avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?auto=format&fit=crop&w=150&q=80'
    };
  };

  return (
    <SocialContext.Provider value={{
      currentUser,
      posts,
      stories,
      addStory,
      markStoryViewed,
      communities,
      comments,
      savedPosts,
      collections,
      notifications,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      addPost,
      deletePost,
      updateProfile,
      toggleFollow,
      userFollowing,
      addComment,
      toggleLike,
      toggleSave,
      saveToCollection,
      createCollection,
      joinCommunity,
      leaveCommunity,
      getUserById
    }}>
      {children}
    </SocialContext.Provider>
  );
}

export function useSocial() {
  const context = useContext(SocialContext);
  if (context === undefined) {
    throw new Error('useSocial must be used within a SocialProvider');
  }
  return context;
}
