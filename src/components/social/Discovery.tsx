import React, { useState, useEffect } from 'react';
import { useSocial } from './SocialProvider';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { 
  Search, TrendingUp, Hash, MapPin, Users, Heart, MessageSquare, 
  Compass, Grid, Sparkles, Globe, X
} from 'lucide-react';
import { groupService, Group } from '../../lib/services/group.service';
import { userService } from '../../lib/services/user.service';
import { toast } from 'sonner';

export function Discovery() {
  const { posts, getUserById, toggleFollow, userFollowing, currentUser } = useSocial();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [selectedPost, setSelectedPost] = useState<any | null>(null);

  // Subscribe to groups
  useEffect(() => {
    const unsub = groupService.subscribeToGroups((g) => setGroups(g));
    return () => unsub();
  }, []);

  // Fetch all users
  useEffect(() => {
    userService.getAllUsers().then(setAllUsers);
  }, []);

  // Debounced search
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(handler);
  }, [search]);

  const trendingDestinations = [
    { name: 'Kyoto, Japan', posts: '1.2M', image: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=500&q=60', desc: 'Historic temples, traditional teahouses, and cherry blossoms.' },
    { name: 'Bali, Indonesia', posts: '850K', image: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=500&q=60', desc: 'Tropical beaches, volcanic mountains, and spiritual culture.' },
    { name: 'Tulum, Mexico', posts: '420K', image: 'https://images.unsplash.com/photo-1518182170546-076616fd4487?auto=format&fit=crop&w=500&q=60', desc: 'Mayan ruins, crystal-clear cenotes, and bohemian beach vibes.' },
    { name: 'Amalfi Coast, Italy', posts: '310K', image: 'https://images.unsplash.com/photo-1612437648366-0792374e2a87?auto=format&fit=crop&w=500&q=60', desc: 'Clifftop pastel villages, lemon groves, and stunning Mediterranean views.' }
  ];

  const trendingTags = ['solotravel', 'vanlife', 'digitalnomad', 'budgettravel', 'hiking', 'wanderlust', 'explorekerala', 'japandiary'];

  // Filtered search results
  const searchResults = {
    users: allUsers.filter(u => 
      u.id !== currentUser.id && (
        u.username?.toLowerCase().includes(debouncedSearch.toLowerCase()) || 
        u.name?.toLowerCase().includes(debouncedSearch.toLowerCase())
      )
    ),
    communities: groups.filter(g => 
      g.name.toLowerCase().includes(debouncedSearch.toLowerCase()) || 
      g.description?.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      g.category?.toLowerCase().includes(debouncedSearch.toLowerCase())
    ),
    posts: posts.filter(p => 
      p.caption?.toLowerCase().includes(debouncedSearch.toLowerCase()) || 
      p.location?.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
      p.tags?.some((t: string) => t.toLowerCase().includes(debouncedSearch.toLowerCase()))
    ),
    destinations: trendingDestinations.filter(d => 
      d.name.toLowerCase().includes(debouncedSearch.toLowerCase())
    )
  };

  const hasSearchResults = debouncedSearch.length > 0 && (
    searchResults.users.length > 0 || 
    searchResults.communities.length > 0 || 
    searchResults.posts.length > 0 ||
    searchResults.destinations.length > 0
  );

  const handleGroupJoinToggle = async (group: Group) => {
    const isMember = group.members?.includes(currentUser.id);
    try {
      if (isMember) {
        await groupService.leaveGroup(group.id, currentUser.id);
        toast.success(`Left t/${group.name}`);
      } else {
        await groupService.joinGroup(group.id, currentUser.id);
        toast.success(`Joined t/${group.name}! Welcome 🌍`);
      }
    } catch (e) {
      toast.error('Failed to update group membership');
    }
  };

  const handleTagClick = (tag: string) => {
    setSearch(tag);
    setIsSearchFocused(true);
  };

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh' }}>
      <div className="wa-discover-root">
        
        {/* Sticky Search Bar */}
        <div className="wa-discover-header">
          <h2 className="wa-discover-header-title">
            <Compass size={22} style={{ color: '#2563eb' }} />
            Explore Hub
          </h2>
          <div className="wa-discover-search-wrap">
            <Search className="wa-discover-search-icon" size={18} />
            <input 
              placeholder="Search destinations, users, communities, or tags..." 
              className="wa-discover-search-input"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onFocus={() => setIsSearchFocused(true)}
            />
            {search && (
              <button className="wa-discover-search-clear" onClick={() => { setSearch(''); setDebouncedSearch(''); }}>
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Explore Workspace (Search Results View) */}
        {debouncedSearch.length > 0 ? (
          <div className="wa-discover-body">
            {hasSearchResults ? (
              <>
                {/* Users Results */}
                {searchResults.users.length > 0 && (
                  <div>
                    <h4 className="wa-discover-section-title"><Globe size={14} style={{ marginRight: 6 }} /> People ({searchResults.users.length})</h4>
                    <div className="wa-discover-list">
                      {searchResults.users.slice(0, 4).map(user => {
                        const isFollowing = userFollowing.includes(user.id);
                        return (
                          <div key={user.id} className="wa-discover-user-card">
                            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                              <Avatar className="wa-avatar-40">
                                {user.avatar ? (
                                  <img src={user.avatar} alt={user.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                ) : (
                                  <AvatarFallback style={{ fontSize: 12 }}>{user.name?.charAt(0) || 'U'}</AvatarFallback>
                                )}
                              </Avatar>
                              <div>
                                <p style={{ fontSize: 14, fontWeight: 700, color: '#1e293b', margin: 0 }}>{user.name}</p>
                                <p style={{ fontSize: 12, fontWeight: 500, color: '#64748b', margin: '2px 0 0' }}>@{user.username || user.name.toLowerCase().replace(/\s+/g, '')}</p>
                              </div>
                            </div>
                            <button
                              className={`wa-community-btn ${isFollowing ? 'wa-community-btn--secondary' : 'wa-community-btn--primary'}`}
                              onClick={() => toggleFollow(user.id)}
                            >
                              {isFollowing ? 'Following' : 'Follow'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                
                {/* Communities Results */}
                {searchResults.communities.length > 0 && (
                  <div>
                    <h4 className="wa-discover-section-title"><Users size={14} style={{ marginRight: 6 }} /> Communities ({searchResults.communities.length})</h4>
                    <div className="wa-discover-list">
                      {searchResults.communities.slice(0, 3).map(group => {
                        const isJoined = group.members?.includes(currentUser.id);
                        return (
                          <div key={group.id} className="wa-discover-community-card">
                            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                                <div style={{ width: 48, height: 48, borderRadius: 12, overflow: 'hidden', background: 'linear-gradient(135deg, #3b82f6, #4f46e5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                  {group.imageUrl ? (
                                    <img src={group.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                                  ) : (
                                    <Users size={24} style={{ color: 'white' }} />
                                  )}
                                </div>
                                <div>
                                  <h5 style={{ fontSize: 14, fontWeight: 700, color: '#1e293b', margin: 0 }}>t/{group.name}</h5>
                                  <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 999, fontSize: 10, fontWeight: 700, background: '#f1f5f9', color: '#64748b', marginTop: 4, textTransform: 'capitalize' }}>
                                    {group.category || 'Travel'}
                                  </span>
                                </div>
                              </div>
                              <button
                                className={`wa-community-btn ${isJoined ? 'wa-community-btn--secondary' : 'wa-community-btn--primary'}`}
                                onClick={() => handleGroupJoinToggle(group)}
                              >
                                {isJoined ? 'Joined' : 'Join'}
                              </button>
                            </div>
                            <p style={{ fontSize: 13, color: '#475569', margin: 0, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{group.description}</p>
                            <p style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', margin: 0 }}>{group.members?.length || 1} members</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Destinations Results */}
                {searchResults.destinations.length > 0 && (
                  <div>
                    <h4 className="wa-discover-section-title"><MapPin size={14} style={{ marginRight: 6 }} /> Destinations ({searchResults.destinations.length})</h4>
                    <div className="wa-discover-dest-list">
                      {searchResults.destinations.map(dest => (
                        <div key={dest.name} className="wa-discover-dest-row">
                          <div className="wa-discover-dest-img">
                            <img src={dest.image} alt="" />
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <h5 style={{ fontSize: 14, fontWeight: 700, color: '#1e293b', margin: 0 }}>{dest.name}</h5>
                            <p style={{ fontSize: 12, fontWeight: 600, color: '#94a3b8', margin: '2px 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{dest.desc}</p>
                          </div>
                          <p style={{ fontSize: 12, fontWeight: 700, color: '#2563eb', margin: 0 }}>{dest.posts} posts</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                {/* Posts Results */}
                {searchResults.posts.length > 0 && (
                  <div>
                    <h4 className="wa-discover-section-title"><Grid size={14} style={{ marginRight: 6 }} /> Post Gallery ({searchResults.posts.length})</h4>
                    <div className="wa-discover-post-grid">
                      {searchResults.posts.map(post => {
                        const mediaUrl = Array.isArray(post.content) ? post.content[0] : post.content;
                        if (!mediaUrl) return null;
                        return (
                          <div key={post.id} className="wa-discover-post-item" onClick={() => setSelectedPost(post)}>
                            <img src={mediaUrl} alt="" loading="lazy" />
                            <div className="wa-discover-post-overlay">
                              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><Heart size={16} style={{ fill: 'white' }} /> {post.likesCount || 0}</span>
                              <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}><MessageSquare size={16} style={{ fill: 'white' }} /> {post.commentsCount || 0}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="wa-discover-empty">
                <div style={{ width: 64, height: 64, borderRadius: '50%', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                  <Search size={28} style={{ color: '#94a3b8' }} />
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: '#1e293b', margin: '0 0 8px' }}>No Results Found</h3>
                <p style={{ fontSize: 14, color: '#64748b', margin: 0 }}>We couldn't find anything matching "{debouncedSearch}".</p>
              </div>
            )}
          </div>
        ) : (
          /* Default Dashboard Main Content */
          <div className="wa-discover-body">
            
            {/* Suggested Tags */}
            <div>
              <h3 style={{ fontSize: 12, fontWeight: 700, color: '#1e293b', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
                <TrendingUp size={16} style={{ color: '#3b82f6' }} /> Trending Topics
              </h3>
              <div className="wa-discover-tags">
                {trendingTags.map((tag) => (
                  <button key={tag} className="wa-discover-tag-btn" onClick={() => handleTagClick(`#${tag}`)}>
                    <Hash size={14} /> {tag}
                  </button>
                ))}
              </div>
            </div>

            {/* Popular Destinations */}
            <div>
              <h3 style={{ fontSize: 12, fontWeight: 700, color: '#1e293b', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 12px', display: 'flex', alignItems: 'center', gap: 6 }}>
                <Sparkles size={16} style={{ color: '#f59e0b' }} /> Popular Destinations
              </h3>
              <div className="wa-discover-trending-grid">
                {trendingDestinations.map((dest) => (
                  <div key={dest.name} className="wa-discover-trending-card" onClick={() => handleTagClick(dest.name.split(',')[0])}>
                    <img src={dest.image} alt={dest.name} loading="lazy" />
                    <div className="wa-discover-trending-overlay" />
                    <div className="wa-discover-trending-info">
                      <h5><MapPin size={14} style={{ color: '#60a5fa' }} /> {dest.name.split(',')[0]}</h5>
                      <p>{dest.posts} posts</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
          </div>
        )}

        {/* Instagram style Explore Post Modal Detail */}
        {selectedPost && (() => {
          const author = getUserById(selectedPost.userId);
          return (
            <Dialog open={!!selectedPost} onOpenChange={(open) => { if (!open) setSelectedPost(null); }}>
              <DialogContent className="upload-dialog" style={{ maxWidth: 400 }}>
                <DialogHeader className="upload-dialog-header" style={{ padding: '12px 16px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <Avatar className="wa-avatar-40" style={{ width: 32, height: 32 }}>
                      {author.avatar ? (
                        <img src={author.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <AvatarFallback style={{ fontSize: 12 }}>{author.name?.charAt(0) || 'U'}</AvatarFallback>
                      )}
                    </Avatar>
                    <div>
                      <DialogTitle style={{ fontSize: 13, fontWeight: 700, margin: 0, color: '#1e293b' }}>@{author.username || author.name}</DialogTitle>
                      {selectedPost.location && (
                        <DialogDescription style={{ fontSize: 11, fontWeight: 600, color: '#64748b', margin: 0, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <MapPin size={12} style={{ color: '#3b82f6' }} /> {selectedPost.location}
                        </DialogDescription>
                      )}
                    </div>
                  </div>
                  <button className="upload-dialog-close" onClick={() => setSelectedPost(null)}><X size={18} /></button>
                </DialogHeader>
                
                <div style={{ maxHeight: '70vh', overflowY: 'auto' }}>
                  <div style={{ width: '100%', aspectRatio: '1/1', background: '#f1f5f9' }}>
                    <img src={Array.isArray(selectedPost.content) ? selectedPost.content[0] : selectedPost.content} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  </div>
                  <div style={{ padding: 16 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                      <Heart size={20} style={{ color: selectedPost.userLiked ? '#ef4444' : '#475569', fill: selectedPost.userLiked ? '#ef4444' : 'transparent' }} />
                      <span style={{ fontSize: 13, fontWeight: 700, color: '#1e293b' }}>{selectedPost.likesCount || 0} likes</span>
                    </div>
                    <p style={{ fontSize: 13, fontWeight: 500, color: '#334155', margin: 0, lineHeight: 1.5 }}>
                      <span style={{ fontWeight: 700, color: '#1e293b', marginRight: 8 }}>{author.username || author.name}</span>
                      {selectedPost.caption}
                    </p>
                    <p style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '12px 0 0' }}>
                      {selectedPost.createdAt ? new Date(selectedPost.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Just now'}
                    </p>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          );
        })()}

      </div>
    </div>
  );
}
