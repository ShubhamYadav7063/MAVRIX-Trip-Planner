import React, { useState } from 'react';
import { useSocial } from './SocialProvider';
import { Bookmark, Camera, Settings, Grid, Heart, MessageCircle, MapPin, Loader2, Globe, ShieldCheck, MapPinIcon, Users } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { uploadService } from '../../lib/services/upload.service';
import { toast } from 'sonner';

export function SocialProfile() {
  const { collections, posts, currentUser, updateProfile } = useSocial();
  const [activeTab, setActiveTab] = useState<'posts' | 'saved'>('posts');
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  
  // Edit Profile State
  const [editName, setEditName] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editLocation, setEditLocation] = useState('');
  const [editTravelStyle, setEditTravelStyle] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);

  const openEditDialog = () => {
    setEditName(currentUser.name || '');
    setEditBio(currentUser.bio || '');
    setEditLocation(currentUser.location || '');
    setEditTravelStyle(currentUser.travelStyle || '');
    setIsEditDialogOpen(true);
  };

  const handleUpdateProfile = async () => {
    setIsUpdating(true);
    try {
      await updateProfile({
        name: editName,
        bio: editBio,
        location: editLocation,
        travelStyle: editTravelStyle
      });
      toast.success('Profile updated successfully!');
      setIsEditDialogOpen(false);
    } catch (error) {
      toast.error('Failed to update profile');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsUploadingAvatar(true);
    toast.loading('Uploading profile picture...', { id: 'avatar-upload' });
    try {
      const url = await uploadService.uploadImage(file);
      await updateProfile({ avatar: url });
      toast.success('Profile picture updated!', { id: 'avatar-upload' });
    } catch (error) {
      toast.error('Failed to upload picture', { id: 'avatar-upload' });
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    toast.loading('Uploading cover photo...', { id: 'cover-upload' });
    try {
      const url = await uploadService.uploadImage(file);
      await updateProfile({ coverImage: url });
      toast.success('Cover photo updated!', { id: 'cover-upload' });
    } catch (error) {
      toast.error('Failed to upload cover photo', { id: 'cover-upload' });
    }
  };

  // filter posts
  const myPosts = posts.filter(p => (p.authorId || p.userId) === currentUser.id);

  // Dynamic statistics calculations
  const totalLikesReceived = myPosts.reduce((acc, p) => acc + (p.likes || 0), 0);
  const uniqueVisitedPlaces = Array.from(new Set(myPosts.map(p => p.location).filter(Boolean)));

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh', padding: '24px 0' }}>
      <div className="wa-profile-root">
        
        {/* Cover Photo Header */}
        <div className="wa-profile-cover">
          {currentUser.coverImage ? (
            <img src={currentUser.coverImage} alt="Cover" />
          ) : (
            <div style={{ position: 'absolute', inset: 0, opacity: 0.25, backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\\\'30\\\' height=\\\'30\\\' viewBox=\\\'0 0 30 30\\\' xmlns=\\\'http://www.w3.org/2000/svg\\\'%3E%3Cpath d=\\\'M15 0L30 15L15 30L0 15Z\\\' fill=\\\'%23ffffff\\\' fill-opacity=\\\'0.15\\\' fill-rule=\\\'evenodd\\\'/%3E%3C/svg%3E")' }} />
          )}
          <div className="wa-profile-overlay" />
          
          <label className="wa-profile-cover-btn">
            <Camera size={14} /> Edit Cover
            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleCoverUpload} />
          </label>
        </div>

        {/* Profile Details Container */}
        <div className="wa-profile-body">
          
          {/* Avatar placement offset */}
          <label className="wa-profile-avatar-wrap">
            {currentUser?.avatar ? (
              <img src={currentUser.avatar} alt={currentUser.name} className="wa-profile-avatar-img" />
            ) : (
              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 700, color: '#94a3b8', background: '#f1f5f9' }}>
                {currentUser?.name?.charAt(0) || 'U'}
              </div>
            )}
            <div className="wa-profile-avatar-overlay">
              {isUploadingAvatar ? <Loader2 size={24} style={{ animation: 'spin 1s linear infinite' }} /> : <Camera size={24} />}
            </div>
            <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleAvatarUpload} disabled={isUploadingAvatar} />
          </label>

          {/* Info & CTA layout */}
          <div className="wa-profile-info">
            
            <div className="wa-profile-row">
              <div>
                <div className="wa-profile-name-wrap">
                  <h2 className="wa-profile-name">{currentUser.name || 'Traveler'}</h2>
                  <ShieldCheck size={18} style={{ color: '#3b82f6' }} />
                </div>
                <p className="wa-profile-username">@{currentUser.username || 'traveller'}</p>
              </div>
              
              <div className="wa-profile-actions">
                <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                  <DialogTrigger asChild>
                    <button className="wa-community-btn wa-community-btn--secondary" onClick={openEditDialog}>
                      Edit Profile
                    </button>
                  </DialogTrigger>
                  <DialogContent className="upload-dialog">
                    <DialogHeader className="upload-dialog-header">
                      <DialogTitle className="upload-dialog-title">Edit Profile Details</DialogTitle>
                    </DialogHeader>
                    <div className="upload-dialog-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                      <div>
                        <label style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6, display: 'block' }}>Name</label>
                        <input value={editName} onChange={e => setEditName(e.target.value)} placeholder="Your name" style={{ width: '100%', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px', fontSize: 13, outline: 'none' }} />
                      </div>
                      <div>
                        <label style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6, display: 'block' }}>Bio</label>
                        <textarea value={editBio} onChange={e => setEditBio(e.target.value)} placeholder="Tell travellers about yourself" style={{ width: '100%', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px', fontSize: 13, minHeight: 80, resize: 'none', outline: 'none' }} />
                      </div>
                      <div>
                        <label style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6, display: 'block' }}>Location</label>
                        <input value={editLocation} onChange={e => setEditLocation(e.target.value)} placeholder="E.g. Paris, France" style={{ width: '100%', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px', fontSize: 13, outline: 'none' }} />
                      </div>
                      <div>
                        <label style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6, display: 'block' }}>Travel Style</label>
                        <input value={editTravelStyle} onChange={e => setEditTravelStyle(e.target.value)} placeholder="E.g. Backpacker, Luxury, Adventure" style={{ width: '100%', border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px', fontSize: 13, outline: 'none' }} />
                      </div>
                      <button className="upload-footer-submit" style={{ width: '100%', justifyContent: 'center', height: 44, marginTop: 8 }} onClick={handleUpdateProfile} disabled={isUpdating}>
                        {isUpdating ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : 'Save Changes'}
                      </button>
                    </div>
                  </DialogContent>
                </Dialog>
                
                <button className="wa-community-btn wa-community-btn--secondary" style={{ padding: '6px', borderRadius: '50%' }}>
                  <Settings size={18} />
                </button>
              </div>
            </div>

            {/* Bio section details */}
            <div className="wa-profile-bio">
              {currentUser.travelStyle && (
                <span style={{ display: 'inline-block', background: '#eff6ff', color: '#2563eb', fontWeight: 700, padding: '4px 12px', borderRadius: 999, fontSize: 10, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 8 }}>
                  ✈️ {currentUser.travelStyle}
                </span>
              )}
              {currentUser.bio ? (
                <p className="wa-profile-bio-text">{currentUser.bio}</p>
              ) : (
                <p className="wa-profile-bio-text" style={{ fontStyle: 'italic', opacity: 0.7 }}>No bio written yet. Click Edit Profile to tell others about yourself.</p>
              )}
              
              <div className="wa-profile-meta">
                {currentUser.location && (
                  <div className="wa-profile-meta-item"><MapPin size={14} /> {currentUser.location}</div>
                )}
                <div className="wa-profile-meta-item"><Globe size={14} /> English</div>
              </div>
            </div>

            {/* Premium Statistics Row */}
            <div className="wa-profile-stats">
              <div className="wa-profile-stat-box">
                <Grid size={20} style={{ color: '#3b82f6' }} />
                <span className="wa-profile-stat-label">Posts</span>
                <p className="wa-profile-stat-val">{myPosts.length}</p>
              </div>
              <div className="wa-profile-stat-box">
                <Heart size={20} style={{ color: '#3b82f6' }} />
                <span className="wa-profile-stat-label">Likes</span>
                <p className="wa-profile-stat-val">{totalLikesReceived}</p>
              </div>
              <div className="wa-profile-stat-box">
                <Users size={20} style={{ color: '#3b82f6' }} />
                <span className="wa-profile-stat-label">Followers</span>
                <p className="wa-profile-stat-val">{currentUser.followers || 0}</p>
              </div>
              <div className="wa-profile-stat-box">
                <Users size={20} style={{ color: '#3b82f6' }} />
                <span className="wa-profile-stat-label">Following</span>
                <p className="wa-profile-stat-val">{currentUser.following || 0}</p>
              </div>
              <div className="wa-profile-stat-box">
                <MapPinIcon size={20} style={{ color: '#3b82f6' }} />
                <span className="wa-profile-stat-label">Visited</span>
                <p className="wa-profile-stat-val">{uniqueVisitedPlaces.length}</p>
              </div>
            </div>

          </div>
        </div>

        {/* Grid Tabs Selection */}
        <div className="wa-profile-tabs">
          <button 
            className={`wa-profile-tab ${activeTab === 'posts' ? 'wa-profile-tab--active' : ''}`}
            onClick={() => setActiveTab('posts')}
          >
            <Grid size={16} /> Posts ({myPosts.length})
          </button>
          <button 
            className={`wa-profile-tab ${activeTab === 'saved' ? 'wa-profile-tab--active' : ''}`}
            onClick={() => setActiveTab('saved')}
          >
            <Bookmark size={16} /> Saved ({collections.length})
          </button>
        </div>

        {/* Posts Grid Content */}
        <div className="wa-profile-grid">
          {activeTab === 'posts' && (
            myPosts.length > 0 ? myPosts.map(post => (
              <div key={post.id} className="wa-profile-post">
                {post.type === 'image' && post.content ? (
                  <img src={post.content} alt="" />
                ) : (
                  <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, textAlign: 'center', background: 'white' }}>
                    <p style={{ fontSize: 13, fontWeight: 600, color: '#64748b', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{post.caption}</p>
                  </div>
                )}
                <div className="wa-profile-post-overlay">
                  <div className="wa-profile-post-stat"><Heart size={18} style={{ fill: 'currentColor' }} /> {post.likes || 0}</div>
                  <div className="wa-profile-post-stat"><MessageCircle size={18} style={{ fill: 'currentColor' }} /> {post.commentsCount || 0}</div>
                </div>
              </div>
            )) : (
              <div className="wa-profile-empty">
                <div className="wa-profile-empty-icon">
                  <Camera size={32} style={{ color: '#94a3b8' }} />
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: '#1e293b', margin: '0 0 8px' }}>No Posts Yet</h3>
                <p style={{ fontSize: 14, color: '#64748b', maxWidth: 300, margin: '0 0 24px' }}>Share your amazing travel experiences, photos, and itineraries with the world.</p>
                <button className="wa-community-btn wa-community-btn--primary" style={{ padding: '10px 24px' }}>Share a Post</button>
              </div>
            )
          )}

          {activeTab === 'saved' && (
            collections.length > 0 ? collections.map(collection => {
              const previewPosts = posts.filter(p => collection.postIds.includes(p.id)).slice(0, 4);

              return (
                <div key={collection.id} className="wa-profile-post">
                  <div className="wa-profile-collection-imgs">
                    {previewPosts.map((p, i) => (
                      <img key={p.id || i} src={Array.isArray(p.content) ? p.content[0] : p.content} alt="" />
                    ))}
                    {Array.from({ length: Math.max(0, 4 - previewPosts.length) }).map((_, i) => (
                      <div key={i} />
                    ))}
                  </div>
                  <div className="wa-profile-collection-overlay" />
                  <div className="wa-profile-collection-info">
                    <h4>{collection.name}</h4>
                    <p>{collection.postIds.length} items</p>
                  </div>
                </div>
              );
            }) : (
              <div className="wa-profile-empty">
                <div className="wa-profile-empty-icon">
                  <Bookmark size={32} style={{ color: '#94a3b8' }} />
                </div>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: '#1e293b', margin: '0 0 8px' }}>Save Itineraries</h3>
                <p style={{ fontSize: 14, color: '#64748b', maxWidth: 300, margin: 0 }}>Bookmarks allow you to easily save locations, guides, or posts for future reference.</p>
              </div>
            )
          )}
        </div>

      </div>
    </div>
  );
}
