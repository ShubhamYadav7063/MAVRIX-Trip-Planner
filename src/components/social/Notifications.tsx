import React, { useState } from 'react';
import { useSocial } from './SocialProvider';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Heart, MessageCircle, UserPlus, Users, Check, Bell, MessageSquare } from 'lucide-react';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { toast } from 'sonner';

export function Notifications() {
  const { notifications, getUserById, markNotificationAsRead, markAllNotificationsAsRead } = useSocial();
  const [activeFilter, setActiveFilter] = useState<'all' | 'like' | 'comment' | 'follow' | 'message'>('all');

  const getIcon = (type: string) => {
    switch (type) {
      case 'like': return <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500" />;
      case 'comment': return <MessageCircle className="w-3.5 h-3.5 text-blue-500 fill-blue-500" />;
      case 'follow': return <UserPlus className="w-3.5 h-3.5 text-green-500" />;
      case 'message': return <MessageSquare className="w-3.5 h-3.5 text-indigo-500" />;
      case 'community': return <Users className="w-3.5 h-3.5 text-purple-500" />;
      default: return null;
    }
  };

  const formatRelativeTime = (timestamp: any, mockTime?: string) => {
    if (mockTime) return mockTime;
    if (!timestamp) return 'Just now';
    
    const timeMs = typeof timestamp === 'number' 
      ? timestamp 
      : (timestamp?.toMillis ? timestamp.toMillis() : Date.now());
      
    const diff = Date.now() - timeMs;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(minutes / 60);
    const days = Math.floor(hours / 24);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m`;
    if (hours < 24) return `${hours}h`;
    return `${days}d`;
  };

  const getMessage = (n: any, sender: any) => {
    const senderName = sender.username || sender.name || 'Someone';
    
    if (n.type === 'like') {
      return (
        <span>
          <span className="font-bold text-slate-800">@{senderName}</span> liked your post.
        </span>
      );
    }
    if (n.type === 'comment') {
      return (
        <span>
          <span className="font-bold text-slate-800">@{senderName}</span> commented:{" "}
          <span className="text-slate-600 font-medium italic">"{n.content || n.text}"</span>
        </span>
      );
    }
    if (n.type === 'follow') {
      return (
        <span>
          <span className="font-bold text-slate-800">@{senderName}</span> started following you.
        </span>
      );
    }
    if (n.type === 'message') {
      return (
        <span>
          <span className="font-bold text-slate-800">@{senderName}</span> sent a message:{" "}
          <span className="text-slate-600 font-medium">"{n.content || n.text}"</span>
        </span>
      );
    }
    if (n.type === 'community') {
      return (
        <span>
          <span className="font-bold text-slate-800">@{senderName}</span> {n.content || n.text || 'invited you to join'}{" "}
          <span className="font-bold text-slate-800">{n.target || 'a community'}</span>.
        </span>
      );
    }
    return (
      <span>
        <span className="font-bold text-slate-800">@{senderName}</span>: {n.content || n.text}
      </span>
    );
  };

  const getNotificationGroup = (n: any) => {
    if (n.group) return n.group; // mock compatibility
    const timeMs = typeof n.createdAt === 'number' 
      ? n.createdAt 
      : (n.createdAt?.toMillis ? n.createdAt.toMillis() : Date.now());
    const diff = Date.now() - timeMs;
    const oneDay = 24 * 60 * 60 * 1000;
    return diff < oneDay ? 'Today' : 'Earlier';
  };

  // Safe checks for unread/read
  const isNotificationUnread = (n: any) => {
    return n.isRead === false || n.read === false;
  };

  // Filter and process
  const filteredNotifications = notifications.filter(n => {
    if (activeFilter === 'all') return true;
    return n.type === activeFilter;
  });

  // Calculate unread counts
  const unreadCounts = {
    all: notifications.filter(isNotificationUnread).length,
    like: notifications.filter(n => n.type === 'like' && isNotificationUnread(n)).length,
    comment: notifications.filter(n => n.type === 'comment' && isNotificationUnread(n)).length,
    follow: notifications.filter(n => n.type === 'follow' && isNotificationUnread(n)).length,
    message: notifications.filter(n => n.type === 'message' && isNotificationUnread(n)).length,
  };

  // Group notifications
  const groupedNotifications = filteredNotifications.reduce((acc: any, curr) => {
    const groupName = getNotificationGroup(curr);
    if (!acc[groupName]) acc[groupName] = [];
    acc[groupName].push(curr);
    return acc;
  }, {});

  const handleNotificationClick = (n: any) => {
    if (isNotificationUnread(n)) {
      markNotificationAsRead(n.id);
    }
  };

  const filterTabs: { id: typeof activeFilter; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'like', label: 'Likes' },
    { id: 'comment', label: 'Comments' },
    { id: 'follow', label: 'Follows' },
    { id: 'message', label: 'Messages' }
  ];

  return (
    <div className="flex flex-col max-w-2xl mx-auto p-4 pb-20 space-y-5 bg-background min-h-screen">
      {/* Header */}
      <div className="flex justify-between items-center mb-1">
        <div className="flex items-center space-x-2">
          <Bell className="w-5 h-5 text-slate-800 stroke-[2]" />
          <h3 className="font-bold text-lg text-slate-800">Notifications</h3>
          {unreadCounts.all > 0 && (
            <Badge className="bg-red-500 hover:bg-red-600 text-white rounded-full px-2 py-0.5 text-[10px] font-bold">
              {unreadCounts.all} new
            </Badge>
          )}
        </div>
        {unreadCounts.all > 0 && (
          <Button 
            variant="ghost" 
            size="sm" 
            className="text-slate-500 hover:text-blue-600 hover:bg-blue-50/50 text-xs font-semibold rounded-full h-8"
            onClick={markAllNotificationsAsRead}
          >
            <Check className="w-3.5 h-3.5 mr-1" /> Mark all read
          </Button>
        )}
      </div>

      {/* Category Filters */}
      <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-100">
        {filterTabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveFilter(tab.id)}
            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1.5 border ${
              activeFilter === tab.id
                ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                : 'bg-white text-slate-600 border-slate-100 hover:bg-slate-50'
            }`}
          >
            <span>{tab.label}</span>
            {unreadCounts[tab.id] > 0 && (
              <span className={`text-[9px] rounded-full px-1.5 py-0.5 ${
                activeFilter === tab.id ? 'bg-white text-blue-600' : 'bg-red-100 text-red-600'
              } font-bold`}>
                {unreadCounts[tab.id]}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* List */}
      <div className="space-y-6">
        {filteredNotifications.length === 0 ? (
          <div className="text-center py-20 flex flex-col items-center justify-center bg-white rounded-3xl border border-slate-100 p-8 shadow-sm">
            <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mb-4 border border-slate-100">
              <Bell className="w-8 h-8 text-slate-400 stroke-[1.5] animate-pulse" />
            </div>
            <h3 className="text-base font-semibold text-slate-800 mb-1">No Notifications</h3>
            <p className="text-xs text-slate-500 max-w-xs">
              {activeFilter === 'all' 
                ? "You don't have any notifications at the moment."
                : `You don't have any ${activeFilter} notifications.`}
            </p>
          </div>
        ) : (
          Object.entries(groupedNotifications).map(([group, notifs]: [string, any]) => (
            <div key={group} className="space-y-2">
              <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider pl-1">{group}</h4>
              <div className="space-y-2">
                {notifs.map((n: any) => {
                  const sender = getUserById(n.senderId || n.userId);
                  const isUnread = isNotificationUnread(n);
                  
                  return (
                    <div 
                      key={n.id} 
                      className={`flex items-start space-x-3.5 p-3 rounded-2xl transition duration-200 cursor-pointer border ${
                        isUnread 
                          ? 'bg-blue-50/40 hover:bg-blue-50/70 border-blue-100/50 shadow-sm' 
                          : 'bg-white hover:bg-slate-50/80 border-slate-100/60'
                      }`}
                      onClick={() => handleNotificationClick(n)}
                    >
                      <div className="relative shrink-0">
                        <Avatar className="w-10 h-10 border border-slate-100 shadow-sm">
                          {sender.avatar ? (
                            <img src={sender.avatar} alt={sender.name} className="w-full h-full object-cover" />
                          ) : (
                            <AvatarFallback className="font-semibold text-xs bg-slate-100 text-slate-400">
                              {sender.name?.charAt(0) || 'U'}
                            </AvatarFallback>
                          )}
                        </Avatar>
                        <div className="absolute -bottom-1 -right-1 bg-white p-0.5 rounded-full shadow-md border border-slate-50">
                          {getIcon(n.type)}
                        </div>
                      </div>
                      
                      <div className="flex-1 text-xs pt-0.5 leading-relaxed">
                        <p className={isUnread ? 'text-slate-800 font-semibold' : 'text-slate-600'}>
                          {getMessage(n, sender)}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-1 font-semibold">
                          {formatRelativeTime(n.createdAt, n.time)}
                        </p>
                      </div>
                      
                      {isUnread && (
                        <div className="w-2 h-2 bg-blue-600 rounded-full mt-3.5 shrink-0 shadow-sm shadow-blue-300" />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
