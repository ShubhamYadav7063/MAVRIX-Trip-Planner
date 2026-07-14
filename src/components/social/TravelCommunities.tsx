import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSocial } from './SocialProvider';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { toast } from 'sonner';
import {
  Search, Users, Plus, Send, ChevronLeft, MoreHorizontal,
  LogOut, Trash2, MessageSquare, Shield, Pin, Image as ImageIcon, Loader2, X
} from 'lucide-react';
import { groupService, Group, GroupMessage } from '../../lib/services/group.service';
import { uploadService } from '../../lib/services/upload.service';

function formatTime(ts: any): string {
  if (!ts) return '';
  try {
    const ms = ts.seconds ? ts.seconds * 1000 : ts.toMillis ? ts.toMillis() : 0;
    if (!ms) return '';
    const d = new Date(ms);
    if (isNaN(d.getTime())) return '';
    const today = new Date();
    if (d.toLocaleDateString() === today.toLocaleDateString()) {
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch { return ''; }
}

function formatMsgTime(ts: any): string {
  if (!ts) return '';
  try {
    const ms = ts.seconds ? ts.seconds * 1000 : ts.toMillis ? ts.toMillis() : 0;
    if (!ms) return '';
    const d = new Date(ms);
    return isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch { return ''; }
}

function getGroupAvatar(name: string): string {
  return `https://ui-avatars.com/api/?background=6366f1&color=fff&bold=true&name=${encodeURIComponent(name)}`;
}

export function TravelCommunities() {
  const { currentUser, getUserById } = useSocial();
  const [groups, setGroups] = useState<Group[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string | null>(null);
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [messageText, setMessageText] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  
  // Category filter
  const categories = ['All', 'Travel', 'Food', 'Adventure', 'Photography', 'Luxury', 'Backpacking', 'Local Guides'];
  const [selectedCategory, setSelectedCategory] = useState('All');

  // Create Group Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupCategory, setNewGroupCategory] = useState('Travel');
  const [newGroupCover, setNewGroupCover] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Subscribe to groups
  useEffect(() => {
    const unsub = groupService.subscribeToGroups((g) => setGroups(g));
    return () => unsub();
  }, []);

  // Subscribe to messages for active group
  useEffect(() => {
    if (!activeGroupId) { setMessages([]); return; }
    const unsub = groupService.subscribeToGroupMessages(activeGroupId, (msgs) => setMessages(msgs));
    return () => unsub();
  }, [activeGroupId]);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const activeGroup = groups.find(g => g.id === activeGroupId) || null;
  const isMember = activeGroup?.members?.includes(currentUser?.id) || false;
  const isAdmin = activeGroup?.createdBy === currentUser?.id;

  const handleSend = useCallback(async () => {
    if (!messageText.trim() || !activeGroupId || !currentUser?.id) return;
    const text = messageText.trim();
    setMessageText('');
    try {
      const senderName = currentUser?.id || 'User';
      const senderPhoto = currentUser?.avatar || currentUser?.photoURL || '';
      await groupService.sendGroupMessage(activeGroupId, currentUser?.id, senderName, senderPhoto, text);
    } catch (err) {
      console.error('Failed to send group message:', err);
      toast.error('Failed to send message');
    }
  }, [messageText, activeGroupId, currentUser]);

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingCover(true);
    toast.loading('Uploading cover image...', { id: 'cover-upload' });
    try {
      const url = await uploadService.uploadImage(file);
      setNewGroupCover(url);
      toast.success('Cover image uploaded!', { id: 'cover-upload' });
    } catch (err) {
      toast.error('Failed to upload image', { id: 'cover-upload' });
    } finally {
      setIsUploadingCover(false);
    }
  };

  const handleCreateGroup = async () => {
    if (!newGroupName.trim() || newGroupName.trim().length < 3) {
      toast.error('Group name must be at least 3 characters');
      return;
    }
    if (newGroupName.trim().length > 50) {
      toast.error('Group name must be under 50 characters');
      return;
    }
    if (!newGroupDesc.trim()) {
      toast.error('Description is required');
      return;
    }

    setIsCreating(true);
    try {
      const g = await groupService.createGroup(
        newGroupName.trim(), 
        newGroupDesc.trim(), 
        currentUser.id,
        newGroupCategory,
        newGroupCover
      );
      setActiveGroupId(g.id);
      setShowCreateModal(false);
      setNewGroupName('');
      setNewGroupDesc('');
      setNewGroupCover('');
      setNewGroupCategory('Travel');
      toast.success('Group created! 🎉');
    } catch (err) {
      console.error('Failed to create group:', err);
      toast.error('Failed to create group');
    } finally {
      setIsCreating(false);
    }
  };

  const handleJoin = async (groupId: string) => {
    try {
      await groupService.joinGroup(groupId, currentUser.id);
      toast.success('Joined community! 🌍');
    } catch { toast.error('Failed to join'); }
  };

  const handleLeave = async (groupId: string) => {
    try {
      await groupService.leaveGroup(groupId, currentUser.id);
      toast.success('Left community');
      if (activeGroupId === groupId) setActiveGroupId(null);
    } catch { toast.error('Failed to leave'); }
  };

  const handleDelete = async (groupId: string) => {
    if (!window.confirm('Delete this group permanently? 🗑️')) return;
    try {
      await groupService.deleteGroup(groupId);
      toast.success('Group deleted');
      setActiveGroupId(null);
    } catch { toast.error('Failed to delete'); }
  };

  const filteredGroups = groups.filter(g => {
    const q = searchQuery.toLowerCase();
    const matchesQuery = !q || g.name.toLowerCase().includes(q) || g.description?.toLowerCase().includes(q);
    const matchesCategory = selectedCategory === 'All' || g.category === selectedCategory;
    return matchesQuery && matchesCategory;
  });

  return (
    <>
      <div className="wa-root">

        {/* === SIDEBAR === */}
        <div className={`wa-sidebar ${activeGroupId ? 'wa-sidebar--mobile-hidden' : ''}`}>
          
          {/* Header */}
          <div className="wa-sidebar-header">
            <h2 style={{ fontSize: 16, fontWeight: 600, color: '#111b21', margin: 0 }}>Communities</h2>
            <button className="wa-header-btn" onClick={() => setShowCreateModal(true)} title="Create Community">
              <Plus size={20} />
            </button>
          </div>

          {/* Search */}
          <div className="wa-sidebar-search">
            <div className="wa-search-wrap">
              <Search className="wa-search-icon" />
              <input
                className="wa-search-input"
                placeholder="Search groups..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          {/* Categories Filter Tabs */}
          <div className="wa-categories-filter">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`wa-category-btn ${selectedCategory === cat ? 'wa-category-btn--active' : ''}`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Group List */}
          <div className="wa-convo-list">
            {filteredGroups.length === 0 ? (
              <div className="wa-sidebar-empty">
                <Users className="wa-sidebar-empty-icon" />
                <p>{searchQuery ? 'No communities found' : 'No communities yet'}</p>
              </div>
            ) : (
              filteredGroups.map(group => {
                const isActive = activeGroupId === group.id;
                const memberCount = group.members?.length || 0;

                return (
                  <React.Fragment key={group.id}>
                    <div
                      className={`wa-convo-row ${isActive ? 'wa-convo-row--active' : ''}`}
                      onClick={() => setActiveGroupId(group.id)}
                    >
                      <div className="wa-convo-avatar-wrap">
                        <div className="wa-avatar-48" style={{ borderRadius: '8px' }}>
                          <img src={group.imageUrl || getGroupAvatar(group.name)} alt="" />
                        </div>
                      </div>
                      <div className="wa-convo-info">
                        <div className="wa-convo-top-row">
                          <h4 className="wa-convo-name">{group.name}</h4>
                          <span className="wa-convo-time">{formatTime(group.lastMessageTime)}</span>
                        </div>
                        <p className="wa-convo-preview">{group.lastMessage || `${memberCount} member${memberCount !== 1 ? 's' : ''}`}</p>
                      </div>
                    </div>
                    <div className="wa-convo-divider" />
                  </React.Fragment>
                );
              })
            )}
          </div>
        </div>

        {/* === CHAT WINDOW === */}
        <div className={`wa-chat ${!activeGroupId ? 'wa-chat--mobile-hidden' : ''}`}>
          
          {!activeGroup ? (
            <div style={{ flex: 1, overflowY: 'auto', background: '#f0f2f5' }}>
              {/* Hero Banner */}
              <div className="wa-community-hero">
                <span className="wa-community-hero-badge">Discover Spaces</span>
                <h3 className="wa-community-hero-title">Explore Communities</h3>
                <p className="wa-community-hero-desc">
                  Find and join travel groups matching your style. Chat in real-time, share guides, and plan adventures together.
                </p>
                <Users size={120} style={{ position: 'absolute', right: -20, bottom: -20, opacity: 0.1 }} />
              </div>

              {/* Card Grid */}
              <div className="wa-community-grid">
                {filteredGroups.map(group => {
                  const isJoined = group.members?.includes(currentUser.id);
                  const memberCount = group.members?.length || 0;
                  const displayImage = group.imageUrl || 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&q=80&w=500';

                  return (
                    <div key={group.id} className="wa-community-card">
                      <div className="wa-community-card-cover">
                        <img src={displayImage} alt={group.name} />
                        <span className="wa-community-card-badge">{group.category || 'Travel'}</span>
                      </div>
                      <div className="wa-community-card-body">
                        <h4 className="wa-community-card-title">{group.name}</h4>
                        <p className="wa-community-card-desc">{group.description || 'No description provided.'}</p>
                        <div className="wa-community-card-footer">
                          <div className="wa-community-card-members">
                            <span>Members</span>
                            <span>{memberCount}</span>
                          </div>
                          {!isJoined ? (
                            <button className="wa-community-btn wa-community-btn--primary" onClick={(e) => { e.stopPropagation(); handleJoin(group.id); }}>Join</button>
                          ) : (
                            <button className="wa-community-btn wa-community-btn--secondary" onClick={() => setActiveGroupId(group.id)}>Open Chat</button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              {/* Header */}
              <div className="wa-chat-header">
                <div className="wa-chat-header-left">
                  <button className="wa-back-btn wa-header-btn" onClick={() => setActiveGroupId(null)}>
                    <ChevronLeft size={22} />
                  </button>
                  <div className="wa-avatar-40" style={{ borderRadius: '8px' }}>
                    <img src={activeGroup.imageUrl || getGroupAvatar(activeGroup.name)} alt="" />
                  </div>
                  <div className="wa-chat-header-info">
                    <p className="wa-chat-header-name">{activeGroup.name}</p>
                    <p className="wa-chat-header-status">{activeGroup.members?.length || 0} members</p>
                  </div>
                </div>
                <div className="wa-chat-header-actions">
                  <button className={`wa-header-btn ${showMembers ? 'wa-header-btn--active' : ''}`} onClick={() => setShowMembers(!showMembers)} title="Members">
                    <Users size={18} />
                  </button>
                  {isMember && (
                    <button className="wa-header-btn" onClick={() => handleLeave(activeGroup.id)} title="Leave Group">
                      <LogOut size={18} />
                    </button>
                  )}
                  {isAdmin && (
                    <button className="wa-header-btn" onClick={() => handleDelete(activeGroup.id)} title="Delete Group">
                      <Trash2 size={18} />
                    </button>
                  )}
                </div>
              </div>

              {/* Group Description as Pinned Announcement banner */}
              {activeGroup.description && (
                <div className="wa-pinned-desc">
                  <Pin className="wa-pinned-desc-icon" size={14} style={{ transform: 'rotate(45deg)' }} />
                  <p className="wa-pinned-desc-text">
                    <strong>About:</strong> {activeGroup.description}
                  </p>
                </div>
              )}

              {/* Members Sidebar Panel */}
              {showMembers && (
                <div className="wa-members-panel">
                  <p className="wa-members-panel-title">Community Members ({activeGroup.members?.length || 0})</p>
                  <div className="wa-members-list">
                    {activeGroup.members?.map((memberId: string) => {
                      const member = getUserById(memberId);
                      const isOwner = memberId === activeGroup.createdBy;
                      return (
                        <div key={memberId} className="wa-member-pill">
                          <Avatar className="wa-avatar-40" style={{ width: 20, height: 20 }}>
                            {member.avatar ? (
                              <img src={member.avatar} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              <AvatarFallback style={{ fontSize: 10 }}>{member.name?.charAt(0) || 'U'}</AvatarFallback>
                            )}
                          </Avatar>
                          <span>{memberId === currentUser.id ? 'You' : (member.username || member.name)}</span>
                          {isOwner && (
                            <span className="wa-member-admin"><Shield size={10} /> Admin</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Messages viewport */}
              <div className="wa-messages">
                {messages.length === 0 && (
                  <div className="wa-messages-empty">
                    <MessageSquare className="wa-messages-empty-icon" />
                    <p className="wa-messages-empty-title">Welcome to the channel! 👋</p>
                    <p className="wa-messages-empty-subtitle">Send a message to start conversing with the community.</p>
                  </div>
                )}
                
                {messages.map((msg, idx) => {
                  const isSelf = msg.senderId === currentUser.id;
                  const time = formatMsgTime(msg.createdAt);
                  const prevMsg = messages[idx - 1];
                  const isFirstInGroup = !prevMsg || prevMsg.senderId !== msg.senderId;

                  return (
                    <div
                      key={msg.id}
                      className={[
                        'wa-msg-row',
                        isSelf ? 'wa-msg-row--sent' : 'wa-msg-row--received',
                        isFirstInGroup ? 'wa-msg-row--first' : 'wa-msg-row--grouped',
                      ].join(' ')}
                    >
                      <div
                        className={[
                          'wa-bubble',
                          isSelf
                            ? (!isFirstInGroup ? 'wa-bubble--sent-grouped' : 'wa-bubble--sent')
                            : (!isFirstInGroup ? 'wa-bubble--received-grouped' : 'wa-bubble--received'),
                        ].join(' ')}
                      >
                        {!isSelf && isFirstInGroup && (
                          <p className="wa-bubble-sender">{msg.senderName}</p>
                        )}
                        <p className="wa-bubble-text">{msg.text}</p>
                        <span className="wa-bubble-meta"><span>{time}</span></span>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Input toolbar */}
              {isMember ? (
                <div className="wa-input-bar">
                  <input
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
                    placeholder={`Message #${activeGroup.name.toLowerCase().replace(/\s/g, '-')}`}
                    className="wa-input-field"
                  />
                  <button
                    onClick={handleSend}
                    disabled={!messageText.trim()}
                    className={`wa-send-btn ${messageText.trim() ? 'wa-send-btn--active' : 'wa-send-btn--disabled'}`}
                    title="Send"
                  >
                    <Send size={18} />
                  </button>
                </div>
              ) : (
                <div className="wa-input-bar" style={{ justifyContent: 'center' }}>
                  <button onClick={() => handleJoin(activeGroup.id)} className="wa-community-btn wa-community-btn--primary" style={{ padding: '10px 32px' }}>
                    Join Community to Chat
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* === CREATE GROUP MODAL === */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="upload-dialog">
          <DialogHeader className="upload-dialog-header">
            <DialogTitle className="upload-dialog-title">Create a Travel Community</DialogTitle>
            <button className="upload-dialog-close" onClick={() => setShowCreateModal(false)}><X size={18} /></button>
          </DialogHeader>
          <div className="upload-dialog-body" style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <p style={{ fontSize: 13, color: '#6b7280', margin: '-10px 0 10px' }}>
              Form a new digital workspace for guides, travel updates, foodie groups, or photographic discussions.
            </p>
            
            <div>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6, display: 'block' }}>Community Name *</label>
              <Input
                placeholder="e.g. Solo Backpackers Asia"
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                maxLength={50}
                style={{ height: 40, borderRadius: 8, borderColor: '#e5e7eb' }}
              />
            </div>
            
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6, display: 'block' }}>Category</label>
                <Select value={newGroupCategory} onValueChange={setNewGroupCategory}>
                  <SelectTrigger style={{ height: 40, borderRadius: 8, borderColor: '#e5e7eb' }}>
                    <SelectValue placeholder="Select Category" />
                  </SelectTrigger>
                  <SelectContent style={{ background: 'white' }}>
                    {categories.filter(c => c !== 'All').map(c => (
                      <SelectItem key={c} value={c} style={{ fontSize: 13 }}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div style={{ flex: 1 }}>
                <label style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6, display: 'block' }}>Cover Image</label>
                <div style={{ position: 'relative', height: 40 }}>
                  <input 
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    disabled={isUploadingCover}
                    style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', zIndex: 10, width: '100%' }}
                  />
                  <Button variant="outline" style={{ width: '100%', height: '100%', borderRadius: 8, border: '1px dashed #d1d5db', color: '#6b7280', display: 'flex', gap: 6 }}>
                    {isUploadingCover ? <Loader2 size={14} style={{ animation: 'spin 1s linear infinite' }} /> : <ImageIcon size={14} />}
                    <span>{newGroupCover ? 'Change' : 'Upload'}</span>
                  </Button>
                </div>
              </div>
            </div>

            {newGroupCover && (
              <div style={{ height: 100, borderRadius: 8, overflow: 'hidden', border: '1px solid #e5e7eb' }}>
                <img src={newGroupCover} alt="Cover preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              </div>
            )}

            <div>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', marginBottom: 6, display: 'block' }}>Description *</label>
              <textarea
                placeholder="What is this community about?"
                value={newGroupDesc}
                onChange={(e) => setNewGroupDesc(e.target.value)}
                maxLength={200}
                rows={3}
                style={{ width: '100%', border: '1px solid #e5e7eb', borderRadius: 8, padding: 10, fontSize: 13, resize: 'none', outline: 'none' }}
              />
            </div>
            
            <button
              onClick={handleCreateGroup}
              disabled={isCreating || isUploadingCover || newGroupName.trim().length < 3 || !newGroupDesc.trim()}
              className="upload-footer-submit"
              style={{ width: '100%', justifyContent: 'center', height: 44, marginTop: 8 }}
            >
              {isCreating ? <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> : 'Create Community Space'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
