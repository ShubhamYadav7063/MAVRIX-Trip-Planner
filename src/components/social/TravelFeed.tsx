import React, { useState, useEffect, useRef } from 'react';
import { useSocial } from './SocialProvider';
import { Stories } from './Stories';
import { PostCreator } from './PostCreator';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { FollowButton } from './FollowButton';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Heart, MessageCircle, Send, Bookmark, MoreHorizontal, MapPin, Loader2, Trash2, Camera, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { feedService } from '../../lib/services/feed.service';
import { db } from '../../lib/firebase/firestore';
import { collection, query, where, orderBy, onSnapshot, doc, getDoc } from 'firebase/firestore';

const MOOD_EMOJIS: Record<string, string> = {
  relaxed: '😌 Relaxed',
  adventure: '🏄‍♂️ Adventure',
  cultural: '🏛️ Cultural',
  roadtrip: '🚗 Road Trip',
  foodie: '🍕 Foodie',
  explore: '🌍 Explorer'
};

export function TravelFeed() {
  const { posts, getUserById, toggleLike, toggleSave, savedPosts, currentUser, deletePost } = useSocial();
  const [displayedPosts, setDisplayedPosts] = useState<any[]>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState<Record<string, number>>({});
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | null>(null);
  const [realtimeComments, setRealtimeComments] = useState<any[]>([]);
  const [sharedPostId, setSharedPostId] = useState<string | null>(null);
  const [sharedPost, setSharedPost] = useState<any | null>(null);
  const [likedHearts, setLikedHearts] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const postParam = params.get('post');
    if (postParam) {
      setSharedPostId(postParam);
    }
  }, []);

  useEffect(() => {
    if (!sharedPostId) {
      setSharedPost(null);
      return;
    }
    const localPost = posts.find(p => p.id === sharedPostId);
    if (localPost) {
      setSharedPost(localPost);
      return;
    }

    const fetchPost = async () => {
      try {
        const docRef = doc(db, 'posts', sharedPostId);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          setSharedPost({ id: docSnap.id, ...docSnap.data() });
        } else {
          toast.error("Post not found");
          setSharedPostId(null);
        }
      } catch (err) {
        console.error("Error fetching shared post:", err);
        toast.error("Failed to load shared post");
        setSharedPostId(null);
      }
    };
    fetchPost();
  }, [sharedPostId, posts]);

  const handleShare = async (postId: string) => {
    const shareUrl = `${window.location.origin}?post=${postId}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Link copied to clipboard! 🔗');
    } catch (err) {
      toast.error('Failed to copy link');
    }
  };

  const [newCommentText, setNewCommentText] = useState('');
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const POSTS_PER_PAGE = 3;
  
  const observerTarget = useRef(null);

  // Realtime comments listener
  useEffect(() => {
    if (!activeCommentPostId) {
      setRealtimeComments([]);
      return;
    }
    
    const q = query(
      collection(db, 'comments'),
      where('postId', '==', activeCommentPostId),
      orderBy('createdAt', 'asc')
    );
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const fetchedComments = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      setRealtimeComments(fetchedComments);
    }, (error) => {
      console.error("Firestore comments error:", error);
      const fallbackQ = query(collection(db, 'comments'), where('postId', '==', activeCommentPostId));
      onSnapshot(fallbackQ, (snap) => {
        const fallbackComments = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setRealtimeComments(fallbackComments.sort((a: any, b: any) => a.createdAt - b.createdAt));
      });
    });
    
    return () => unsubscribe();
  }, [activeCommentPostId]);

  // Initial load
  useEffect(() => {
    setDisplayedPosts(posts.slice(0, page * POSTS_PER_PAGE));
  }, [posts, page]);

  // Infinite Scroll simulation
  useEffect(() => {
    const observer = new IntersectionObserver(
      entries => {
        if (entries[0].isIntersecting && displayedPosts.length < posts.length && !loading) {
          loadMorePosts();
        }
      },
      { threshold: 0.1 }
    );

    if (observerTarget.current) {
      observer.observe(observerTarget.current);
    }

    return () => {
      if (observerTarget.current) observer.unobserve(observerTarget.current);
    };
  }, [displayedPosts, posts, loading]);

  const loadMorePosts = () => {
    setLoading(true);
    setTimeout(() => {
      const nextPosts = posts.slice(0, (page + 1) * POSTS_PER_PAGE);
      setDisplayedPosts(nextPosts);
      setPage(p => p + 1);
      setLoading(false);
    }, 850);
  };

  const handleDoubleTap = (e: React.MouseEvent, postId: string) => {
    if (e.detail === 2) {
      // Optimistic double tap heart overlay animation
      setLikedHearts(prev => ({ ...prev, [postId]: true }));
      toggleLike(postId);
      
      setTimeout(() => {
        setLikedHearts(prev => ({ ...prev, [postId]: false }));
      }, 700);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCommentText.trim() || !activeCommentPostId) return;
    
    setIsSubmittingComment(true);
    try {
      await feedService.addComment(activeCommentPostId, currentUser.id, newCommentText, replyToId || undefined);
      setNewCommentText('');
      setReplyToId(null);
    } catch (error) {
      toast.error('Failed to post comment');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (!activeCommentPostId) return;
    try {
      await feedService.deleteComment(commentId, activeCommentPostId);
      toast.success('Comment deleted');
    } catch (error) {
      toast.error('Failed to delete comment');
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (window.confirm("Are you sure you want to delete this post? 🗑️")) {
      try {
        await deletePost(postId);
      } catch (error) {
        toast.error('Failed to delete post');
      }
    }
  };

  const rootComments = realtimeComments.filter(c => !c.parentId);
  const emojis = ["❤️", "👍", "😂", "😮", "😢", "🔥", "✈️"];

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh', paddingTop: '16px' }}>
      <div className="wa-feed-root">
        {/* stories section */}
        <Stories />
        
        {/* post composer header shortcut */}
        <div style={{ margin: '20px 0' }}>
          <PostCreator />
        </div>
        
        {/* posts lists */}
        <div>
          {posts.length === 0 ? (
            <div className="wa-feed-empty">
              <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                <Camera size={32} style={{ color: '#94a3b8' }} />
              </div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: '#1e293b', margin: '0 0 8px' }}>No Posts Yet</h3>
              <p style={{ fontSize: 13, color: '#64748b', maxWidth: 300, margin: 0 }}>Be the first to share your travel adventures and stories with the community!</p>
            </div>
          ) : (
            displayedPosts.map(post => {
              const author = getUserById(post.userId);
              
              return (
                <div key={post.id} className="wa-feed-post-card">
                  <div className="wa-feed-post-header">
                    <Avatar className="wa-avatar-40" style={{ marginRight: 12 }}>
                      {author.avatar ? (
                        <img src={author.avatar} alt={author.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <AvatarFallback style={{ fontSize: 13 }}>{author.name?.charAt(0) || 'U'}</AvatarFallback>
                      )}
                    </Avatar>
                    <div style={{ flex: 1, marginRight: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <h4 style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', margin: 0 }}>{author?.username || author?.name || 'Unknown'}</h4>
                        {post.mood && (
                          <span style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', background: '#e0e7ff', color: '#4f46e5', padding: '2px 8px', borderRadius: 999 }}>
                            {MOOD_EMOJIS[post.mood] || `✈️ ${post.mood}`}
                          </span>
                        )}
                      </div>
                      {post.location && (
                        <p style={{ fontSize: 11, fontWeight: 600, color: '#64748b', margin: '2px 0 0', display: 'flex', alignItems: 'center', gap: 4 }}>
                          <MapPin size={12} style={{ color: '#3b82f6' }} /> {post.location}
                        </p>
                      )}
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <FollowButton targetUserId={post.authorId || post.userId} size="sm" variant="ghost" className="wa-community-btn wa-community-btn--primary" style={{ padding: '4px 12px', fontSize: 11 }} />
                      
                      {(post.authorId || post.userId) === currentUser.id && (
                        <button style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#94a3b8' }} onClick={() => handleDeletePost(post.id)}>
                          <Trash2 size={16} />
                        </button>
                      )}
                      <button style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#94a3b8' }}>
                        <MoreHorizontal size={16} />
                      </button>
                    </div>
                  </div>
                  
                  {post.type === 'image' && post.content && (
                    <div 
                      className="wa-feed-post-media"
                      onClick={(e) => handleDoubleTap(e, post.id)}
                    >
                      {Array.isArray(post.content) ? (
                        <>
                          <img src={post.content[currentImageIndex[post.id] || 0]} alt={post.caption} loading="lazy" />
                          {post.content.length > 1 && (
                            <div style={{ position: 'absolute', bottom: 16, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 6, zIndex: 10 }}>
                              {post.content.map((_: any, i: number) => (
                                <div key={i} style={{ height: 6, borderRadius: 999, transition: 'all 0.3s', width: i === (currentImageIndex[post.id] || 0) ? 16 : 6, background: i === (currentImageIndex[post.id] || 0) ? '#2563eb' : 'rgba(255,255,255,0.6)' }} />
                              ))}
                            </div>
                          )}
                          {post.content.length > 1 && (
                            <>
                              <div style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: '33%', zIndex: 10 }} onClick={(e) => { e.stopPropagation(); setCurrentImageIndex(p => ({...p, [post.id]: Math.max(0, (p[post.id] || 0) - 1)}))}} />
                              <div style={{ position: 'absolute', top: 0, bottom: 0, right: 0, width: '33%', zIndex: 10 }} onClick={(e) => { e.stopPropagation(); setCurrentImageIndex(p => ({...p, [post.id]: Math.min(post.content.length - 1, (p[post.id] || 0) + 1)}))}} />
                            </>
                          )}
                        </>
                      ) : (
                        <img src={post.content} alt={post.caption} loading="lazy" />
                      )}

                      {/* Like heart scale overlay */}
                      {likedHearts[post.id] && (
                        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.1)', zIndex: 20, pointerEvents: 'none' }}>
                          <Heart size={80} style={{ fill: 'white', color: 'white', filter: 'drop-shadow(0 10px 15px rgba(0,0,0,0.2))', animation: 'pulse 0.5s cubic-bezier(0.4, 0, 0.6, 1)' }} />
                        </div>
                      )}
                    </div>
                  )}
                  
                  <div className="wa-feed-post-content">
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                        <button onClick={() => toggleLike(post.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: post.userLiked ? '#ef4444' : '#475569', transition: 'all 0.2s' }}>
                          <Heart size={24} style={{ fill: post.userLiked ? '#ef4444' : 'transparent', transition: 'all 0.2s', transform: post.userLiked ? 'scale(1.1)' : 'scale(1)' }} />
                        </button>
                        <button onClick={() => setActiveCommentPostId(post.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#475569', transition: 'all 0.2s' }}>
                          <MessageCircle size={24} />
                        </button>
                        <button onClick={() => handleShare(post.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#475569', transition: 'all 0.2s' }}>
                          <Share2 size={22} />
                        </button>
                      </div>
                      <button onClick={() => toggleSave(post.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#475569', transition: 'all 0.2s' }}>
                        <Bookmark size={24} style={{ fill: savedPosts.includes(post.id) ? '#2563eb' : 'transparent', color: savedPosts.includes(post.id) ? '#2563eb' : '#475569' }} />
                      </button>
                    </div>
                    
                    <div>
                      {post.likes > 0 && (
                        <p style={{ fontSize: 13, fontWeight: 700, color: '#1e293b', margin: '0 0 4px' }}>{post.likes} likes</p>
                      )}
                      
                      <p style={{ fontSize: 13, fontWeight: 500, color: '#334155', margin: 0, lineHeight: 1.5 }}>
                        <span style={{ fontWeight: 700, color: '#1e293b', marginRight: 8 }}>{author.username || author.name}</span>
                        {post.caption}
                      </p>
                      
                      {post.commentsCount > 0 && (
                        <button onClick={() => setActiveCommentPostId(post.id)} style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 12, fontWeight: 600, color: '#94a3b8', marginTop: 4 }}>
                          View all {post.commentsCount} comments
                        </button>
                      )}
                    </div>
                    
                    <p style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
                      {post.createdAt?.seconds ? new Date(post.createdAt.seconds * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : (post.createdAt ? new Date(post.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Just now')}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          
          {/* Skeleton loading states */}
          {loading && (
            <div>
              {[1, 2].map(i => (
                <div key={i} className="wa-feed-skeleton">
                  <div className="wa-feed-skeleton-header">
                    <div className="wa-feed-skeleton-avatar" />
                    <div className="wa-feed-skeleton-text">
                      <div className="wa-feed-skeleton-line" style={{ width: '40%' }} />
                      <div className="wa-feed-skeleton-line" style={{ width: '20%' }} />
                    </div>
                  </div>
                  <div className="wa-feed-skeleton-image" />
                  <div className="wa-feed-skeleton-text">
                    <div className="wa-feed-skeleton-line" style={{ width: '80%' }} />
                    <div className="wa-feed-skeleton-line" style={{ width: '60%' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          
          <div ref={observerTarget} style={{ height: 16 }} />
        </div>

        {/* Instagram-style Comments Drawer Dialog */}
        <Dialog open={!!activeCommentPostId} onOpenChange={(open: boolean) => {
          if (!open) {
            setActiveCommentPostId(null);
            setReplyToId(null);
          }
        }}>
          <DialogContent className="upload-dialog" style={{ padding: 0, overflow: 'hidden' }}>
            <div className="wa-feed-comment-drawer">
              <DialogHeader className="upload-dialog-header">
                <DialogTitle className="upload-dialog-title" style={{ textAlign: 'center', width: '100%' }}>Comments</DialogTitle>
                <DialogDescription style={{ display: 'none' }}>View and add comments to this post</DialogDescription>
              </DialogHeader>
              
              <div className="wa-feed-comment-scroll">
                {rootComments.length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '48px 0' }}>
                    <MessageCircle size={40} style={{ color: '#cbd5e1', margin: '0 auto 12px' }} />
                    <p style={{ fontSize: 14, fontWeight: 700, color: '#475569', margin: '0 0 4px' }}>No comments yet</p>
                    <p style={{ fontSize: 12, color: '#94a3b8', margin: 0 }}>Start the conversation by sharing your thoughts!</p>
                  </div>
                ) : (
                  rootComments.map(comment => {
                    const commentAuthor = getUserById(comment.authorId || comment.userId);
                    const replies = realtimeComments.filter(c => c.parentId === comment.id);
                    return (
                      <div key={comment.id} className="wa-feed-comment-card">
                        <div style={{ display: 'flex', gap: 12 }}>
                          <Avatar className="wa-avatar-40" style={{ width: 32, height: 32 }}>
                            {commentAuthor.avatar ? (
                              <img src={commentAuthor.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              <AvatarFallback style={{ fontSize: 11 }}>{commentAuthor.name?.charAt(0) || 'U'}</AvatarFallback>
                            )}
                          </Avatar>
                          <div style={{ flex: 1 }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                              <p style={{ fontSize: 13, color: '#334155', margin: 0, lineHeight: 1.4 }}>
                                <span style={{ fontWeight: 700, color: '#1e293b', marginRight: 8 }}>{commentAuthor.username || commentAuthor.name}</span>
                                {comment.content || comment.text}
                              </p>
                              {comment.authorId === currentUser.id && (
                                <button onClick={() => handleDeleteComment(comment.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#94a3b8' }}>
                                  <Trash2 size={14} />
                                </button>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 6, fontSize: 11, fontWeight: 600, color: '#94a3b8' }}>
                              <span>{comment.createdAt?.toMillis ? new Date(comment.createdAt.toMillis()).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Just now'}</span>
                              <button onClick={() => setReplyToId(comment.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#64748b', fontWeight: 600 }}>Reply</button>
                            </div>
                          </div>
                        </div>
                        
                        {/* Nested Replies */}
                        {replies.length > 0 && (
                          <div style={{ paddingLeft: 24, marginTop: 8 }}>
                            {replies.map(reply => {
                              const replyAuthor = getUserById(reply.authorId || reply.userId);
                              return (
                                <div key={reply.id} className="wa-feed-reply-card">
                                  <Avatar className="wa-avatar-40" style={{ width: 24, height: 24 }}>
                                    {replyAuthor.avatar ? (
                                      <img src={replyAuthor.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                    ) : (
                                      <AvatarFallback style={{ fontSize: 9 }}>{replyAuthor.name?.charAt(0) || 'U'}</AvatarFallback>
                                    )}
                                  </Avatar>
                                  <div style={{ flex: 1 }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                      <p style={{ fontSize: 12, color: '#334155', margin: 0, lineHeight: 1.4 }}>
                                        <span style={{ fontWeight: 700, color: '#1e293b', marginRight: 6 }}>{replyAuthor.username || replyAuthor.name}</span>
                                        {reply.content || reply.text}
                                      </p>
                                      {reply.authorId === currentUser.id && (
                                        <button onClick={() => handleDeleteComment(reply.id)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#94a3b8' }}>
                                          <Trash2 size={12} />
                                        </button>
                                      )}
                                    </div>
                                    <p style={{ fontSize: 10, fontWeight: 600, color: '#94a3b8', margin: '4px 0 0' }}>
                                      {reply.createdAt?.toMillis ? new Date(reply.createdAt.toMillis()).toLocaleDateString() : 'Just now'}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
              
              <div style={{ padding: 16, background: 'white', borderTop: '1px solid #f1f5f9' }}>
                <div style={{ display: 'flex', justifyContent: 'space-around', overflowX: 'auto', paddingBottom: 8, marginBottom: 8 }}>
                  {emojis.map(emoji => (
                    <button key={emoji} type="button" onClick={() => setNewCommentText(prev => prev + emoji)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', padding: 4, transition: 'transform 0.2s' }}>
                      {emoji}
                    </button>
                  ))}
                </div>

                {replyToId && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, color: '#64748b', background: '#f8fafc', padding: '6px 12px', borderRadius: 8, marginBottom: 8 }}>
                    <span>Replying to {getUserById(realtimeComments.find(c => c.id === replyToId)?.authorId).username || 'comment'}...</span>
                    <button onClick={() => setReplyToId(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontWeight: 600, color: '#475569' }}>Cancel</button>
                  </div>
                )}

                <form onSubmit={handleCommentSubmit} style={{ display: 'flex', gap: 8 }}>
                  <input 
                    placeholder="Add a comment..." 
                    value={newCommentText}
                    onChange={e => setNewCommentText(e.target.value)}
                    style={{ flex: 1, height: 40, borderRadius: 999, border: '1px solid #e2e8f0', padding: '0 16px', fontSize: 13, background: '#f8fafc', outline: 'none' }}
                  />
                  <button type="submit" disabled={!newCommentText.trim() || isSubmittingComment} style={{ width: 40, height: 40, borderRadius: '50%', background: '#2563eb', color: 'white', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', opacity: (!newCommentText.trim() || isSubmittingComment) ? 0.5 : 1 }}>
                    {isSubmittingComment ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : <Send size={16} />}
                  </button>
                </form>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Deep Linked Post Dialog */}
        <Dialog open={!!sharedPostId} onOpenChange={(open) => { if (!open) { setSharedPostId(null); window.history.replaceState({}, document.title, "/"); } }}>
          <DialogContent className="upload-dialog" style={{ padding: 0, overflow: 'hidden' }}>
            {sharedPost ? (() => {
              const author = getUserById(sharedPost.authorId || sharedPost.userId);
              return (
                <div style={{ display: 'flex', flexDirection: 'column', maxHeight: '85vh' }}>
                  <div className="upload-dialog-header" style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      <Avatar className="wa-avatar-40" style={{ width: 32, height: 32 }}>
                        {author?.avatar ? (
                          <img src={author.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        ) : (
                          <AvatarFallback style={{ fontSize: 12 }}>{author?.name?.charAt(0) || 'U'}</AvatarFallback>
                        )}
                      </Avatar>
                      <h4 style={{ fontSize: 13, fontWeight: 700, margin: 0, color: '#1e293b' }}>{author?.username || author?.name || 'Unknown'}</h4>
                    </div>
                  </div>
                  <div style={{ flex: 1, overflowY: 'auto', background: '#f8fafc' }}>
                    {sharedPost.type === 'image' && sharedPost.content && (
                      <div style={{ width: '100%', aspectRatio: '1/1', background: '#e2e8f0' }}>
                        <img src={Array.isArray(sharedPost.content) ? sharedPost.content[0] : sharedPost.content} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      </div>
                    )}
                    <div style={{ padding: 16 }}>
                      <p style={{ fontSize: 14, color: '#334155', margin: 0, lineHeight: 1.5 }}>
                        <span style={{ fontWeight: 700, color: '#1e293b', marginRight: 8 }}>{author?.username || author?.name}</span>
                        {sharedPost.caption}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })() : (
              <div style={{ padding: 32, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 200, color: '#94a3b8' }}>
                <Loader2 size={24} style={{ animation: 'spin 1s linear infinite', marginBottom: 8, color: '#3b82f6' }} />
                <span style={{ fontSize: 13, fontWeight: 500 }}>Loading post details...</span>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}
