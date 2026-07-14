import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useSocial } from './SocialProvider';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Button } from '../ui/button';
import { toast } from 'sonner';
import {
  Send, Phone, Video, ChevronLeft, MessageSquare,
  MoreHorizontal, Search, CheckCheck, Check, Info,
  Loader2, Smile, Paperclip, X, FileText, Link as LinkIcon
} from 'lucide-react';
import { messagingService } from '../../lib/services/messaging.service';
import { userService } from '../../lib/services/user.service';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase/firestore';

/* ────────────────────────────────────
   Types
   ──────────────────────────────────── */
interface ChatUser {
  id: string;
  name?: string;
  username?: string;
  avatar?: string;
  photoURL?: string;
  status?: 'online' | 'offline';
  bio?: string;
  location?: string;
  travelStyle?: string;
}

interface ConversationData {
  id: string;
  participants: string[];
  isGroup?: boolean;
  name?: string;
  lastMessage?: string;
  lastMessageAt?: { seconds: number; toMillis?: () => number } | null;
  typing?: Record<string, boolean>;
}

interface MessageData {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  text?: string;
  status?: 'sent' | 'delivered' | 'read';
  createdAt?: { seconds: number; toMillis?: () => number } | null;
}

interface RenderItem {
  type: 'date' | 'message';
  id: string;
  dateText?: string;
  message?: MessageData;
  isFirstInGroup?: boolean;
  isLastInGroup?: boolean;
}

/* ────────────────────────────────────
   Helpers
   ──────────────────────────────────── */
function formatTimestamp(ts: any): string {
  if (!ts) return '';
  try {
    const ms = ts.seconds ? ts.seconds * 1000 : ts.toMillis ? ts.toMillis() : 0;
    if (!ms) return '';
    const d = new Date(ms);
    return isNaN(d.getTime()) ? '' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch { return ''; }
}

function formatConversationTime(ts: any): string {
  if (!ts) return '';
  try {
    const ms = ts.seconds ? ts.seconds * 1000 : ts.toMillis ? ts.toMillis() : 0;
    if (!ms) return '';
    const d = new Date(ms);
    if (isNaN(d.getTime())) return '';
    const today = new Date();
    if (d.toLocaleDateString() === today.toLocaleDateString())
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
    if (d.toLocaleDateString() === yesterday.toLocaleDateString()) return 'Yesterday';
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch { return ''; }
}

function getDateText(sec: number | undefined): string {
  if (!sec) return '';
  const d = new Date(sec * 1000);
  const today = new Date();
  const yesterday = new Date(); yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
}

function displayName(u: ChatUser | null | undefined, loading: boolean): string {
  if (!u) return loading ? 'Loading…' : 'Unknown';
  if (u.name && u.name !== 'Guest User') return u.name;
  return u.username || u.name || 'User';
}

function avatarUrl(u: ChatUser | null | undefined): string {
  if (!u) return 'https://ui-avatars.com/api/?background=25d366&color=fff&name=U';
  return u.avatar || u.photoURL || `https://ui-avatars.com/api/?background=25d366&color=fff&name=${encodeURIComponent(u.name || u.username || 'U')}`;
}

/* ────────────────────────────────────
   Component
   ──────────────────────────────────── */
export function TravelMessaging() {
  const { currentUser } = useSocial();

  // State
  const [conversations, setConversations] = useState<ConversationData[]>([]);
  const [activeChat, setActiveChat] = useState<string | null>(null);
  const [messages, setMessages] = useState<MessageData[]>([]);
  const [messageText, setMessageText] = useState('');
  const [usersMap, setUsersMap] = useState<Record<string, ChatUser>>({});
  const [allUsers, setAllUsers] = useState<ChatUser[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [newChatMode, setNewChatMode] = useState(false);
  const [search, setSearch] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [limit, setLimit] = useState(50);

  const endRef = useRef<HTMLDivElement>(null);
  const msgContainerRef = useRef<HTMLDivElement>(null);
  const typingTimer = useRef<NodeJS.Timeout | null>(null);
  const autoScroll = useRef(true);

  /* ── Fetch users ── */
  useEffect(() => {
    if (!currentUser?.id) return;
    (async () => {
      try {
        const users = await userService.getAllUsers();
        const map: Record<string, ChatUser> = {};
        users.forEach((u: any, i) => {
          map[u.id] = { ...u, status: i % 3 === 0 ? 'online' : 'offline' };
        });
        setUsersMap(map);
        setAllUsers(
          users
            .filter((u: any) => u.id !== currentUser.id)
            .map((u: any, i) => ({ ...u, status: i % 3 === 0 ? 'online' : 'offline' }))
        );
      } catch (e) { console.error(e); }
      finally { setLoadingUsers(false); }
    })();
  }, [currentUser?.id]);

  /* ── Subscribe conversations ── */
  useEffect(() => {
    if (!currentUser?.id) return;
    return messagingService.subscribeToConversations(currentUser.id, setConversations);
  }, [currentUser?.id]);

  /* ── Subscribe messages ── */
  useEffect(() => {
    if (!activeChat) { setMessages([]); return; }
    setLoadingMsgs(true);
    const unsub = messagingService.subscribeToMessages(activeChat, limit, (msgs: any[]) => {
      setMessages(msgs);
      setLoadingMsgs(false);
      msgs.forEach(m => {
        if (m.senderId !== currentUser?.id && m.status !== 'read') messagingService.markMessageRead(m.id);
      });
      if (autoScroll.current) setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    });
    return () => { unsub(); setLoadingMsgs(false); };
  }, [activeChat, currentUser?.id, limit]);

  useEffect(() => { setLimit(50); autoScroll.current = true; }, [activeChat]);

  /* ── Scroll-to-load ── */
  const onScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (el.scrollTop < 15 && messages.length >= limit && !loadingMsgs) {
      autoScroll.current = false;
      const prevH = el.scrollHeight;
      setLimit(n => n + 50);
      setTimeout(() => { el.scrollTop = el.scrollHeight - prevH; }, 150);
    } else {
      autoScroll.current = el.scrollHeight - el.clientHeight - el.scrollTop < 50;
    }
  };

  /* ── Typing ── */
  const setTyping = async (v: boolean) => {
    if (!activeChat || !currentUser?.id) return;
    try {
      await updateDoc(doc(db, 'conversations', activeChat), { [`typing.${currentUser.id}`]: v });
    } catch {}
  };

  const onInput = (v: string) => {
    setMessageText(v);
    if (typingTimer.current) clearTimeout(typingTimer.current);
    setTyping(true);
    typingTimer.current = setTimeout(() => setTyping(false), 2000);
  };

  /* ── Send ── */
  const send = useCallback(async () => {
    if (!messageText.trim() || !activeChat || !currentUser?.id) return;
    const txt = messageText.trim();
    setMessageText('');
    autoScroll.current = true;
    if (typingTimer.current) clearTimeout(typingTimer.current);
    setTyping(false);
    try { await messagingService.sendMessage(activeChat, currentUser.id, txt); }
    catch (e: any) { toast.error(e?.message || 'Send failed'); }
  }, [messageText, activeChat, currentUser?.id]);

  /* ── Start chat ── */
  const startChat = useCallback(async (pid: string) => {
    if (!currentUser?.id) return;
    try {
      const ex = conversations.find(c => !c.isGroup && c.participants.includes(pid) && c.participants.includes(currentUser.id));
      setActiveChat(ex ? ex.id : (await messagingService.createConversation([currentUser.id, pid], '', false)).id);
      setNewChatMode(false); setSearch('');
    } catch { toast.error('Failed to start conversation'); }
  }, [currentUser?.id, conversations]);

  /* ── Helpers ── */
  const partnerId = (c: ConversationData) => c.participants.find(p => p !== currentUser?.id) || null;

  const convoInfo = (c: ConversationData) => {
    const pid = !c.isGroup ? partnerId(c) : null;
    const p = pid ? usersMap[pid] : null;
    if (!p && !c.isGroup) return null;
    return {
      name: c.isGroup ? (c.name || 'Group Chat') : displayName(p, loadingUsers),
      avatarUrl: c.isGroup ? null : avatarUrl(p),
      letter: (c.isGroup ? (c.name || 'G') : displayName(p, loadingUsers)).charAt(0).toUpperCase(),
      time: formatConversationTime(c.lastMessageAt),
      partner: p,
      online: p?.status === 'online',
    };
  };

  /* ── Build render items with grouping + date separators ── */
  const buildItems = (): RenderItem[] => {
    const items: RenderItem[] = [];
    let prevDate = '', prevSender = '', prevSec = 0;
    messages.forEach(msg => {
      const sec = msg.createdAt?.seconds || (Date.now() / 1000);
      const dt = getDateText(sec);
      if (dt !== prevDate) {
        items.push({ type: 'date', id: `d-${msg.id}`, dateText: dt });
        prevDate = dt; prevSender = ''; prevSec = 0;
      }
      const consecutive = msg.senderId === prevSender && Math.abs(sec - prevSec) < 300;
      if (consecutive && items.length) {
        const last = items[items.length - 1];
        if (last.type === 'message') last.isLastInGroup = false;
      }
      items.push({ type: 'message', id: msg.id, message: msg, isFirstInGroup: !consecutive, isLastInGroup: true });
      prevSender = msg.senderId; prevSec = sec;
    });
    return items;
  };

  /* ════════════════════════════════════
     RENDER: Sidebar
     ════════════════════════════════════ */
  const renderSidebar = () => (
    <div className={`wa-sidebar ${activeChat ? 'wa-sidebar--mobile-hidden' : ''}`}>

      {/* Header */}
      <div className="wa-sidebar-header">
        <div className="wa-sidebar-header-left">
          <div className="wa-avatar-40">
            <img src={avatarUrl(currentUser as any)} alt="" />
          </div>
        </div>
        <div className="wa-sidebar-header-actions">
          <button
            className={`wa-header-btn ${newChatMode ? 'wa-header-btn--active' : ''}`}
            onClick={() => { setNewChatMode(!newChatMode); setActiveChat(null); setSearch(''); }}
            title="New chat"
          >
            <MessageSquare size={20} />
          </button>
          <button className="wa-header-btn" title="Menu"><MoreHorizontal size={20} /></button>
        </div>
      </div>

      {/* Search */}
      <div className="wa-sidebar-search">
        <div className="wa-search-wrap">
          <Search className="wa-search-icon" />
          <input
            className="wa-search-input"
            placeholder={newChatMode ? 'Search travelers…' : 'Search or start new chat'}
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* List */}
      <div className="wa-convo-list">
        {loadingUsers ? (
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="wa-skeleton-row">
              <div className="wa-skeleton-circle" />
              <div style={{ flex: 1 }}>
                <div className="wa-skeleton-line wa-skeleton-line--w24" />
                <div className="wa-skeleton-line wa-skeleton-line--w44 wa-skeleton-line--h8" />
              </div>
            </div>
          ))
        ) : newChatMode ? (
          <>
            <div className="wa-newchat-label">New Chat</div>
            {allUsers
              .filter(u => { const q = search.toLowerCase(); return !q || u.name?.toLowerCase().includes(q) || u.username?.toLowerCase().includes(q); })
              .map(u => (
                <div key={u.id} className="wa-newchat-row" onClick={() => startChat(u.id)}>
                  <div className="wa-convo-avatar-wrap">
                    <div className="wa-avatar-48">
                      <img src={avatarUrl(u)} alt="" />
                    </div>
                    {u.status === 'online' && <span className="wa-online-dot" />}
                  </div>
                  <div className="wa-convo-info">
                    <p className="wa-newchat-name">{displayName(u, false)}</p>
                    <p className="wa-newchat-username">@{u.username || 'user'}</p>
                  </div>
                </div>
              ))}
            {allUsers.length === 0 && <div className="wa-sidebar-empty"><p>No travelers found</p></div>}
          </>
        ) : conversations.length === 0 ? (
          <div className="wa-sidebar-empty">
            <MessageSquare className="wa-sidebar-empty-icon" />
            <p>No chats yet</p>
            <button className="wa-start-btn" onClick={() => setNewChatMode(true)}>Start a chat</button>
          </div>
        ) : (
          conversations
            .filter(c => { const q = search.toLowerCase(); return !q || c.name?.toLowerCase().includes(q) || c.lastMessage?.toLowerCase().includes(q); })
            .map(chat => {
              const info = convoInfo(chat);
              if (!info) return null;
              const active = activeChat === chat.id;
              return (
                <React.Fragment key={chat.id}>
                  <div
                    className={`wa-convo-row ${active ? 'wa-convo-row--active' : ''}`}
                    onClick={() => { setActiveChat(chat.id); setNewChatMode(false); }}
                  >
                    <div className="wa-convo-avatar-wrap">
                      <div className="wa-avatar-48">
                        {info.avatarUrl
                          ? <img src={info.avatarUrl} alt="" />
                          : <AvatarFallback style={{ width: 48, height: 48, fontSize: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: '#dfe5e7', color: '#54656f' }}>{info.letter}</AvatarFallback>}
                      </div>
                      {info.online && <span className="wa-online-dot" />}
                    </div>
                    <div className="wa-convo-info">
                      <div className="wa-convo-top-row">
                        <h4 className="wa-convo-name">{info.name}</h4>
                        <span className="wa-convo-time">{info.time}</span>
                      </div>
                      <p className="wa-convo-preview">{chat.lastMessage || 'Start a conversation'}</p>
                    </div>
                  </div>
                  <div className="wa-convo-divider" />
                </React.Fragment>
              );
            })
        )}
      </div>
    </div>
  );

  /* ════════════════════════════════════
     RENDER: Chat Window
     ════════════════════════════════════ */
  const renderChat = () => {
    if (!activeChat) {
      return (
        <div className={`wa-chat wa-chat--mobile-hidden`}>
          <div className="wa-empty-state">
            <div className="wa-empty-icon-wrap"><MessageSquare /></div>
            <h3 className="wa-empty-title">Mavrix Travel Chat</h3>
            <p className="wa-empty-subtitle">
              Send and receive messages without keeping your phone online.
              Use Mavrix on up to 4 linked devices and 1 phone at the same time.
            </p>
            <button className="wa-start-btn" onClick={() => setNewChatMode(true)}>Start a chat</button>
          </div>
        </div>
      );
    }

    const convo = conversations.find(c => c.id === activeChat);
    if (!convo) {
      return (
        <div className="wa-chat" style={{ alignItems: 'center', justifyContent: 'center' }}>
          <Loader2 style={{ width: 24, height: 24, animation: 'spin 1s linear infinite', color: '#00a884' }} />
        </div>
      );
    }

    const pid = !convo.isGroup ? partnerId(convo) : null;
    const partner = pid ? usersMap[pid] : null;
    const name = convo.isGroup ? (convo.name || 'Group Chat') : displayName(partner, loadingUsers);
    const avUrl = convo.isGroup ? null : avatarUrl(partner);
    const letter = name.charAt(0).toUpperCase();
    const online = partner?.status === 'online';
    const othersTyping = convo.typing
      ? Object.keys(convo.typing).some(uid => uid !== currentUser?.id && convo.typing![uid])
      : false;

    const items = buildItems();

    return (
      <div className="wa-chat">

        {/* Header */}
        <div className="wa-chat-header">
          <div className="wa-chat-header-left" onClick={() => setDrawerOpen(!drawerOpen)}>
            <button className="wa-back-btn wa-header-btn" onClick={e => { e.stopPropagation(); setActiveChat(null); }}>
              <ChevronLeft size={22} />
            </button>
            <div className="wa-avatar-40">
              {avUrl
                ? <img src={avUrl} alt="" />
                : <div style={{ width: 40, height: 40, borderRadius: '50%', background: '#dfe5e7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#54656f', fontSize: 16 }}>{letter}</div>}
            </div>
            <div className="wa-chat-header-info">
              <p className="wa-chat-header-name">{name}</p>
              {othersTyping
                ? <p className="wa-chat-header-typing">typing…</p>
                : <p className="wa-chat-header-status">{online ? 'online' : 'click here for contact info'}</p>}
            </div>
          </div>
          <div className="wa-chat-header-actions">
            <button className="wa-header-btn" title="Search"><Search size={18} /></button>
            <button className="wa-header-btn" title="Call"><Phone size={18} /></button>
            <button className="wa-header-btn" title="Video"><Video size={18} /></button>
            <button className={`wa-header-btn ${drawerOpen ? 'wa-header-btn--active' : ''}`} title="Info" onClick={() => setDrawerOpen(!drawerOpen)}><Info size={18} /></button>
            <button className="wa-header-btn" title="More"><MoreHorizontal size={18} /></button>
          </div>
        </div>

        {/* Messages */}
        <div className="wa-messages" ref={msgContainerRef} onScroll={onScroll}>
          {loadingMsgs && messages.length === 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '24px 0' }}>
              {[1, 2, 3].map(i => (
                <div key={i} style={{ alignSelf: i % 2 === 0 ? 'flex-end' : 'flex-start', width: i % 2 === 0 ? 200 : 160, height: 40 }} className="wa-skeleton-bubble" />
              ))}
            </div>
          )}

          {messages.length === 0 && !loadingMsgs && (
            <div className="wa-messages-empty">
              <MessageSquare className="wa-messages-empty-icon" />
              <p className="wa-messages-empty-title">No messages yet</p>
              <p className="wa-messages-empty-subtitle">Say hello to start the conversation! 👋</p>
            </div>
          )}

          {items.map(item => {
            if (item.type === 'date') {
              return (
                <div key={item.id} className="wa-date-sep">
                  <span className="wa-date-pill">{item.dateText}</span>
                </div>
              );
            }

            const msg = item.message!;
            const self = msg.senderId === currentUser?.id;
            const time = formatTimestamp(msg.createdAt);
            const isGrouped = !item.isFirstInGroup;

            return (
              <div
                key={msg.id}
                className={[
                  'wa-msg-row',
                  self ? 'wa-msg-row--sent' : 'wa-msg-row--received',
                  item.isFirstInGroup ? 'wa-msg-row--first' : 'wa-msg-row--grouped',
                ].join(' ')}
              >
                <div
                  className={[
                    'wa-bubble',
                    self
                      ? (isGrouped ? 'wa-bubble--sent-grouped' : 'wa-bubble--sent')
                      : (isGrouped ? 'wa-bubble--received-grouped' : 'wa-bubble--received'),
                  ].join(' ')}
                >
                  {/* Group sender label */}
                  {!self && convo.isGroup && item.isFirstInGroup && (
                    <p className="wa-bubble-sender">{usersMap[msg.senderId]?.name || 'User'}</p>
                  )}

                  <p className="wa-bubble-text">{msg.content || msg.text || ''}</p>

                  <span className="wa-bubble-meta">
                    <span>{time}</span>
                    {self && (
                      <span className="wa-tick">
                        {msg.status === 'read'
                          ? <CheckCheck size={14} className="wa-tick--read" />
                          : msg.status === 'delivered'
                            ? <CheckCheck size={14} className="wa-tick--sent" />
                            : <Check size={14} className="wa-tick--sent" />}
                      </span>
                    )}
                  </span>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <div className="wa-input-bar">
          <button className="wa-input-btn" title="Emoji"><Smile size={24} /></button>
          <button className="wa-input-btn" title="Attach"><Paperclip size={24} /></button>
          <input
            className="wa-input-field"
            value={messageText}
            onChange={e => onInput(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            placeholder="Type a message"
          />
          <button
            className={`wa-send-btn ${messageText.trim() ? 'wa-send-btn--active' : 'wa-send-btn--disabled'}`}
            onClick={send}
            disabled={!messageText.trim()}
            title="Send"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    );
  };

  /* ════════════════════════════════════
     RENDER: Profile Drawer
     ════════════════════════════════════ */
  const renderDrawer = () => {
    if (!activeChat) return null;
    const convo = conversations.find(c => c.id === activeChat);
    if (!convo) return null;

    const pid = !convo.isGroup ? partnerId(convo) : null;
    const partner = pid ? usersMap[pid] : null;
    const name = convo.isGroup ? (convo.name || 'Group Chat') : displayName(partner, loadingUsers);
    const avUrl = convo.isGroup ? null : avatarUrl(partner);
    const letter = name.charAt(0).toUpperCase();

    const media = [
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=150&q=80',
      'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?auto=format&fit=crop&w=150&q=80',
      'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=150&q=80',
    ];

    return (
      <div className={`wa-drawer ${drawerOpen ? 'wa-drawer--open' : ''}`}>
        <div className="wa-drawer-header">
          <button className="wa-drawer-close-btn" onClick={() => setDrawerOpen(false)}><X size={20} /></button>
          <h3 className="wa-drawer-title">Contact info</h3>
        </div>

        <div className="wa-drawer-body">

          {/* Profile */}
          <div className="wa-drawer-profile">
            <div className="wa-avatar-120">
              {avUrl
                ? <img src={avUrl} alt="" />
                : <div style={{ width: 120, height: 120, borderRadius: '50%', background: '#dfe5e7', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#54656f', fontSize: 42 }}>{letter}</div>}
            </div>
            <p className="wa-drawer-profile-name">{name}</p>
            {partner && <p className="wa-drawer-profile-username">@{partner.username || 'user'}</p>}
            {partner && <span className="wa-drawer-profile-badge">{partner.status === 'online' ? 'Online' : 'Offline'}</span>}
          </div>

          {/* About */}
          {partner && (
            <div className="wa-drawer-section">
              <p className="wa-drawer-about">{partner.bio || 'Traveling the world, one city at a time. ✈️'}</p>
              {partner.location && <p className="wa-drawer-detail-row"><span className="wa-drawer-detail-label">Location</span>{partner.location}</p>}
              {partner.travelStyle && <p className="wa-drawer-detail-row"><span className="wa-drawer-detail-label">Style</span>{partner.travelStyle}</p>}
            </div>
          )}

          {/* Media */}
          <div className="wa-drawer-section">
            <div className="wa-drawer-media-header">
              <p className="wa-drawer-section-title" style={{ margin: 0 }}>Media, links and docs</p>
              <button className="wa-drawer-see-all">See all</button>
            </div>
            <div className="wa-drawer-media-grid">
              {media.map((url, i) => (
                <div key={i} className="wa-drawer-media-item"><img src={url} alt="" /></div>
              ))}
            </div>
          </div>

          {/* Files */}
          <div className="wa-drawer-section">
            <div className="wa-drawer-file-row">
              <FileText className="wa-drawer-file-icon" />
              <span>Itinerary_Tokyo_July.pdf</span>
            </div>
            <div className="wa-drawer-file-row">
              <LinkIcon className="wa-drawer-file-icon" />
              <span className="wa-drawer-link">airbnb.com/rooms/103984920</span>
            </div>
          </div>

          {/* Actions */}
          <div className="wa-drawer-actions">
            <button className="wa-drawer-action">View full profile</button>
            <button className="wa-drawer-action wa-drawer-action--danger">Block {name}</button>
            <button className="wa-drawer-action wa-drawer-action--danger">Report {name}</button>
          </div>
        </div>
      </div>
    );
  };

  /* ════════════════════════════════════
     MAIN RENDER
     ════════════════════════════════════ */
  return (
    <div className="wa-root">
      {renderSidebar()}
      {renderChat()}
      {renderDrawer()}
    </div>
  );
}
