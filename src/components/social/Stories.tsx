import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useSocial } from './SocialProvider';
import { ScrollArea, ScrollBar } from '../ui/scroll-area';
import { Avatar, AvatarFallback } from '../ui/avatar';
import { Plus, X, ChevronLeft, ChevronRight } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import * as DialogPrimitive from "@radix-ui/react-dialog";

export function Stories() {
  const { stories, currentUser, getUserById, markStoryViewed, addStory } = useSocial();
  
  // Group stories by userId
  const storiesByUser = useMemo(() => {
    const groups: Record<string, typeof stories> = {};
    stories.forEach(story => {
      if (!groups[story.userId]) {
        groups[story.userId] = [];
      }
      groups[story.userId].push(story);
    });
    return groups;
  }, [stories]);

  // List of userIds who have active stories
  const userIdsWithStories = useMemo(() => {
    return Object.keys(storiesByUser);
  }, [storiesByUser]);

  // Active story viewer state
  const [activeUserIndex, setActiveUserIndex] = useState<number | null>(null);
  const [activeStoryIndex, setActiveStoryIndex] = useState<number>(0);
  const [progress, setProgress] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const STORY_DURATION = 5000; // 5 seconds per story
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  // Active user and their stories
  const activeUserId = activeUserIndex !== null ? userIdsWithStories[activeUserIndex] : null;
  const currentStories = activeUserId ? storiesByUser[activeUserId] : [];
  const activeStory = currentStories[activeStoryIndex] || null;

  // Handle auto-advancing stories
  useEffect(() => {
    if (activeUserIndex !== null && !isPaused && activeStory) {
      // Mark as viewed immediately
      if (!activeStory.viewed) {
        markStoryViewed(activeStory.id);
      }

      intervalRef.current = setInterval(() => {
        setProgress(prev => {
          if (prev >= 100) {
            // Check if there is a next story in the current user's group
            if (activeStoryIndex < currentStories.length - 1) {
              setActiveStoryIndex(prevIndex => prevIndex + 1);
              return 0;
            } else {
              // Last story of current user, move to next user
              if (activeUserIndex < userIdsWithStories.length - 1) {
                setActiveUserIndex(prevIndex => prevIndex + 1);
                setActiveStoryIndex(0);
                return 0;
              } else {
                // No more users, close stories
                closeStoryViewer();
                return 0;
              }
            }
          }
          return prev + 2; // increments of 2% every 100ms = 5000ms total
        });
      }, 100);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [activeUserIndex, activeStoryIndex, isPaused, userIdsWithStories.length, currentStories.length, activeStory]);

  const openStoryViewer = (userIndex: number) => {
    // Find the first unviewed story for this user, or default to 0
    const uId = userIdsWithStories[userIndex];
    const userStoryGroup = storiesByUser[uId] || [];
    const firstUnviewed = userStoryGroup.findIndex(s => !s.viewed);
    
    setActiveUserIndex(userIndex);
    setActiveStoryIndex(firstUnviewed !== -1 ? firstUnviewed : 0);
    setProgress(0);
    setIsPaused(false);
  };

  const closeStoryViewer = () => {
    setActiveUserIndex(null);
    setActiveStoryIndex(0);
    setProgress(0);
  };

  const handleNextStory = () => {
    if (activeStoryIndex < currentStories.length - 1) {
      setActiveStoryIndex(prev => prev + 1);
      setProgress(0);
    } else {
      // Move to next user
      if (activeUserIndex !== null && activeUserIndex < userIdsWithStories.length - 1) {
        setActiveUserIndex(prev => prev! + 1);
        setActiveStoryIndex(0);
        setProgress(0);
      } else {
        closeStoryViewer();
      }
    }
  };

  const handlePrevStory = () => {
    if (activeStoryIndex > 0) {
      setActiveStoryIndex(prev => prev - 1);
      setProgress(0);
    } else {
      // Move to previous user
      if (activeUserIndex !== null && activeUserIndex > 0) {
        const prevUserIndex = activeUserIndex - 1;
        const prevUserId = userIdsWithStories[prevUserIndex];
        const prevUserStories = storiesByUser[prevUserId] || [];
        setActiveUserIndex(prevUserIndex);
        setActiveStoryIndex(prevUserStories.length - 1);
        setProgress(0);
      } else {
        // Reset progress of first story if at the absolute start
        setProgress(0);
      }
    }
  };

  const handleTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const width = rect.width;
    
    // Tap left 33%: go back
    if (x < width * 0.33) {
      handlePrevStory();
    } else {
      // Tap right 67%: go forward
      handleNextStory();
    }
  };

  const handleStoryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      await addStory(file);
    } catch (err) {
      console.error('Failed to upload story', err);
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="py-4 border-b bg-background border-slate-100">
      <ScrollArea className="w-full whitespace-nowrap">
        <div className="flex w-max space-x-5 px-5 items-center">
          
          {/* Create Story (Instagram Style: Avatar + Plus Overlay, NO Text) */}
          <div className="flex flex-col items-center cursor-pointer group relative">
            <div className="relative p-0.5 rounded-full bg-slate-50 border border-slate-100 hover:scale-105 transition-transform duration-300">
              <Avatar className="w-16 h-16 border-2 border-background shadow-sm">
                {currentUser.avatar ? (
                  <img src={currentUser.avatar} alt="You" className="w-full h-full object-cover" />
                ) : (
                  <AvatarFallback className="bg-slate-100 text-slate-400 font-semibold">
                    {currentUser.name?.charAt(0) || 'U'}
                  </AvatarFallback>
                )}
              </Avatar>
              <div className="absolute bottom-0 right-0 h-5 w-5 rounded-full bg-blue-600 flex items-center justify-center border-2 border-white shadow-md transition-transform group-hover:scale-110">
                <Plus className="w-3.5 h-3.5 text-white" />
              </div>
            </div>
            <input 
              type="file" 
              accept="image/*" 
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-20" 
              onChange={handleStoryUpload}
              disabled={isUploading}
              aria-label="Upload Story"
            />
          </div>

          {/* Stories List (Grouped by User) */}
          {userIdsWithStories.map((userId, index) => {
            const user = getUserById(userId);
            const userStories = storiesByUser[userId] || [];
            const hasUnviewed = userStories.some(s => !s.viewed);
            
            return (
              <div 
                key={userId} 
                className="flex flex-col items-center space-y-1.5 cursor-pointer group"
                onClick={() => openStoryViewer(index)}
              >
                <div className={`p-[2.5px] rounded-full transition-all duration-300 ${hasUnviewed ? 'bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 group-hover:scale-105 shadow-sm' : 'bg-slate-200 group-hover:opacity-85'}`}>
                  <Avatar className="w-[62px] h-[62px] border-2 border-background">
                    {user.avatar ? (
                      <img src={user.avatar} alt={user.name} className="w-full h-full object-cover" />
                    ) : (
                      <AvatarFallback className="bg-slate-100 font-semibold">{user.name?.charAt(0) || 'U'}</AvatarFallback>
                    )}
                  </Avatar>
                </div>
                <span className={`text-[11px] max-w-[72px] truncate transition-colors ${hasUnviewed ? 'text-slate-800 font-semibold' : 'text-slate-500'}`}>
                  {user.username || user.name}
                </span>
              </div>
            );
          })}
        </div>
        <ScrollBar orientation="horizontal" className="invisible" />
      </ScrollArea>

      {/* Fullscreen Instagram-style Story Viewer */}
      <Dialog open={activeUserIndex !== null} onOpenChange={(open: boolean) => !open && closeStoryViewer()}>
        <DialogContent 
          className="max-w-[420px] h-[100dvh] sm:h-[800px] p-0 border-0 bg-black overflow-hidden shadow-2xl sm:rounded-3xl"
          hideClose
        >
          <DialogTitle className="sr-only">Story Viewer</DialogTitle>
          <DialogDescription className="sr-only">Instagram-style story player</DialogDescription>
          
          {activeStory && (
            <div 
              className="relative w-full h-full flex flex-col bg-black text-white touch-none select-none"
              onPointerDown={() => setIsPaused(true)}
              onPointerUp={() => setIsPaused(false)}
              onPointerLeave={() => setIsPaused(false)}
            >
              {/* Content Image */}
              <img 
                src={activeStory.content} 
                alt="Story content" 
                className="absolute inset-0 w-full h-full object-contain bg-black z-0 pointer-events-none" 
              />
              
              {/* Overlay Gradient for Header readability */}
              <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/70 to-transparent pointer-events-none z-10" />

              {/* Progress Bars (Grouped to current user's stories) */}
              <div className="absolute top-4 left-4 right-4 flex space-x-1.5 z-20">
                {currentStories.map((s, i) => (
                  <div key={s.id} className="h-1 flex-1 bg-white/30 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-white transition-all ease-linear"
                      style={{ 
                        width: i === activeStoryIndex ? `${progress}%` : i < activeStoryIndex ? '100%' : '0%',
                        transitionDuration: i === activeStoryIndex && !isPaused ? '100ms' : '0ms'
                      }}
                    />
                  </div>
                ))}
              </div>

              {/* Header */}
              <div className="absolute top-8 left-4 right-4 flex items-center justify-between z-20">
                <div className="flex items-center space-x-2.5">
                  <Avatar className="w-9 h-9 border border-white/20">
                    {getUserById(activeStory.userId).avatar ? (
                      <img src={getUserById(activeStory.userId).avatar} alt="" className="object-cover w-full h-full" />
                    ) : (
                      <AvatarFallback className="font-semibold">{getUserById(activeStory.userId).name?.charAt(0) || 'U'}</AvatarFallback>
                    )}
                  </Avatar>
                  <div className="flex flex-col">
                    <span className="font-semibold text-sm text-white drop-shadow-md">{getUserById(activeStory.userId).username || getUserById(activeStory.userId).name}</span>
                    <span className="text-[10px] text-white/60 drop-shadow-sm">
                      {activeStory.createdAt ? `${Math.max(1, Math.round((Date.now() - activeStory.createdAt) / 3600000))}h ago` : ''}
                    </span>
                  </div>
                </div>
                <DialogPrimitive.Close className="p-2 hover:bg-white/10 rounded-full transition-colors focus:outline-none">
                  <X className="w-5 h-5 text-white" />
                </DialogPrimitive.Close>
              </div>

              {/* Navigations Buttons (Desktop only overlay) */}
              <button 
                onClick={(e) => { e.stopPropagation(); handlePrevStory(); }}
                className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 items-center justify-center text-white/80 z-20 border border-white/10 transition-all"
                aria-label="Previous story"
              >
                <ChevronLeft size={20} />
              </button>
              <button 
                onClick={(e) => { e.stopPropagation(); handleNextStory(); }}
                className="hidden sm:flex absolute right-4 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/40 hover:bg-black/60 items-center justify-center text-white/80 z-20 border border-white/10 transition-all"
                aria-label="Next story"
              >
                <ChevronRight size={20} />
              </button>

              {/* Transparent Interactive Tap Area Overlay */}
              <div 
                className="absolute inset-0 w-full h-full cursor-pointer z-10" 
                onClick={handleTap} 
              />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
