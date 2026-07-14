import React, { useState } from 'react';
import { Card, CardContent, CardHeader } from './ui/card';
import { Button } from './ui/button';
import { Avatar, AvatarFallback, AvatarImage } from './ui/avatar';
import { Input } from './ui/input';
import { ScrollArea } from './ui/scroll-area';
import { Heart, MessageCircle, Share2, MoreHorizontal, Image as ImageIcon, Send, Smile, Bell } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { formatDistanceToNow } from 'date-fns';

const MOCK_POSTS = [
  {
    id: 1,
    user: { name: 'Sarah Wilson', avatar: 'SW', handle: '@sarahw' },
    content: 'Just booked my tickets to Bali! 🌴 Anyone else going to be there next month? Would love to meet up and explore the temples together.',
    image: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80',
    likes: 124,
    hasLiked: false,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 2), // 2 hours ago
    comments: [
      {
        id: 1,
        user: { name: 'Mike Chen', avatar: 'MC', handle: '@mikec' },
        content: 'I\'ll be there in the second week! We should definitely coordinate.',
        timestamp: new Date(Date.now() - 1000 * 60 * 60 * 1),
        likes: 5,
        replies: [
          {
            id: 2,
            user: { name: 'Sarah Wilson', avatar: 'SW', handle: '@sarahw' },
            content: 'Awesome! Let\'s plan something.',
            timestamp: new Date(Date.now() - 1000 * 60 * 30),
            likes: 1
          }
        ]
      }
    ]
  },
  {
    id: 2,
    user: { name: 'Alex Johnson', avatar: 'AJ', handle: '@alextravels' },
    content: 'Hiking through the Swiss Alps today. The views are absolutely breathtaking! 🏔️✨',
    image: 'https://images.unsplash.com/photo-1531366936337-77b12fca0c51?auto=format&fit=crop&w=800&q=80',
    likes: 89,
    hasLiked: true,
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 5),
    comments: []
  }
];

export function SocialFeed() {
  const [posts, setPosts] = useState(MOCK_POSTS);
  const [newPostContent, setNewPostContent] = useState('');
  const [activeCommentPostId, setActiveCommentPostId] = useState<number | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [replyingTo, setReplyingTo] = useState<{postId: number, commentId: number, handle: string} | null>(null);

  const handleLike = (postId: number) => {
    setPosts(posts.map(post => {
      if (post.id === postId) {
        return {
          ...post,
          likes: post.hasLiked ? post.likes - 1 : post.likes + 1,
          hasLiked: !post.hasLiked
        };
      }
      return post;
    }));
  };

  const handlePostSubmit = () => {
    if (!newPostContent.trim()) return;
    const newPost: any = {
      id: Date.now(),
      user: { name: 'John Doe', avatar: 'JD', handle: '@johndoe' },
      content: newPostContent,
      image: undefined,
      likes: 0,
      hasLiked: false,
      timestamp: new Date(),
      comments: []
    };
    setPosts([newPost, ...posts]);
    setNewPostContent('');
  };

  const handleCommentSubmit = (postId: number) => {
    if (!commentInput.trim()) return;
    
    setPosts(posts.map(post => {
      if (post.id === postId) {
        const newComment = {
          id: Date.now(),
          user: { name: 'John Doe', avatar: 'JD', handle: '@johndoe' },
          content: commentInput,
          timestamp: new Date(),
          likes: 0,
          replies: []
        };
        
        if (replyingTo && replyingTo.postId === postId) {
          // Add as reply
          return {
            ...post,
            comments: post.comments.map(c => {
              if (c.id === replyingTo.commentId) {
                return { ...c, replies: [...(c.replies || []), newComment] };
              }
              return c;
            })
          };
        }
        
        // Add as main comment
        return { ...post, comments: [...post.comments, newComment] };
      }
      return post;
    }));
    
    setCommentInput('');
    setReplyingTo(null);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Create Post */}
      <Card className="bg-white shadow-sm border-slate-200">
        <CardContent className="p-4">
          <div className="flex gap-4">
            <Avatar className="w-10 h-10">
              <AvatarFallback className="bg-blue-100 text-blue-700 font-semibold">JD</AvatarFallback>
            </Avatar>
            <div className="flex-1 space-y-3">
              <Input 
                placeholder="Share your travel plans or photos..." 
                value={newPostContent}
                onChange={(e) => setNewPostContent(e.target.value)}
                className="border-none bg-slate-50 focus-visible:ring-1 focus-visible:ring-blue-500 rounded-xl"
              />
              <div className="flex justify-between items-center pt-2">
                <Button variant="ghost" size="sm" className="text-slate-500 hover:text-blue-600 rounded-lg">
                  <ImageIcon className="w-5 h-5 mr-2" />
                  Photo
                </Button>
                <Button onClick={handlePostSubmit} disabled={!newPostContent.trim()} size="sm" className="rounded-full px-6 bg-blue-600 hover:bg-blue-700">
                  Post
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Feed Posts */}
      <div className="space-y-6">
        {posts.map(post => (
          <Card key={post.id} className="bg-white shadow-sm border-slate-200 overflow-hidden">
            <CardHeader className="p-4 pb-0 flex flex-row items-center justify-between">
              <div className="flex items-center gap-3">
                <Avatar className="w-10 h-10 border border-slate-100">
                  <AvatarFallback className="bg-gradient-to-br from-indigo-100 to-purple-100 text-indigo-700 font-medium">
                    {post.user.avatar}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <div className="font-semibold text-[15px]">{post.user.name}</div>
                  <div className="text-xs text-slate-500">{post.user.handle} • Just now</div>
                </div>
              </div>
              <Button variant="ghost" size="icon" className="text-slate-400">
                <MoreHorizontal className="w-5 h-5" />
              </Button>
            </CardHeader>
            
            <CardContent className="p-4 pt-3 space-y-4">
              <p className="text-[15px] text-slate-800 leading-relaxed">{post.content}</p>
              
              {post.image && (
                <div className="rounded-2xl overflow-hidden border border-slate-100">
                  <img src={post.image} alt="Post content" className="w-full h-auto object-cover max-h-[500px]" />
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex items-center gap-6 pt-2">
                <button 
                  onClick={() => handleLike(post.id)}
                  className={`flex items-center gap-2 text-sm font-medium transition-colors ${post.hasLiked ? 'text-red-500' : 'text-slate-500 hover:text-red-500'}`}
                >
                  <Heart className={`w-6 h-6 ${post.hasLiked ? 'fill-current' : ''}`} />
                  {post.likes}
                </button>
                <button 
                  onClick={() => setActiveCommentPostId(activeCommentPostId === post.id ? null : post.id)}
                  className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-blue-500 transition-colors"
                >
                  <MessageCircle className="w-6 h-6" />
                  {post.comments.length + post.comments.reduce((acc, c) => acc + (c.replies?.length || 0), 0)}
                </button>
                <button className="flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-green-500 transition-colors">
                  <Share2 className="w-6 h-6" />
                </button>
              </div>

              {/* Comments Section */}
              {activeCommentPostId === post.id && (
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <ScrollArea className="max-h-[300px] pr-4">
                    <div className="space-y-4">
                      {post.comments.map(comment => (
                        <div key={comment.id} className="space-y-3">
                          <div className="flex gap-3">
                            <Avatar className="w-8 h-8 mt-1">
                              <AvatarFallback className="text-xs">{comment.user.avatar}</AvatarFallback>
                            </Avatar>
                            <div className="flex-1">
                              <div className="bg-slate-50 rounded-2xl p-3 px-4 inline-block">
                                <span className="font-semibold text-[13px] mr-2">{comment.user.name}</span>
                                <span className="text-[14px] text-slate-700">{comment.content}</span>
                              </div>
                              <div className="flex items-center gap-4 mt-1 ml-2 text-xs text-slate-500 font-medium">
                                <button className="hover:text-slate-800">Like</button>
                                <button onClick={() => setReplyingTo({postId: post.id, commentId: comment.id, handle: comment.user.handle})} className="hover:text-slate-800">Reply</button>
                              </div>
                            </div>
                          </div>
                          
                          {/* Nested Replies */}
                          {comment.replies && comment.replies.length > 0 && (
                            <div className="pl-11 space-y-3">
                              {comment.replies.map(reply => (
                                <div key={reply.id} className="flex gap-3">
                                  <Avatar className="w-6 h-6 mt-1">
                                    <AvatarFallback className="text-[10px]">{reply.user.avatar}</AvatarFallback>
                                  </Avatar>
                                  <div className="flex-1">
                                    <div className="bg-slate-50 rounded-2xl p-2 px-3 inline-block">
                                      <span className="font-semibold text-[13px] mr-2">{reply.user.name}</span>
                                      <span className="text-[14px] text-slate-700">{reply.content}</span>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </ScrollArea>
                  
                  {/* Comment Input */}
                  <div className="flex items-end gap-3 pt-2">
                    <Avatar className="w-8 h-8 mb-1">
                      <AvatarFallback>JD</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 relative">
                      {replyingTo && replyingTo.postId === post.id && (
                        <div className="absolute -top-6 text-xs text-blue-600 bg-blue-50 px-2 py-1 rounded-t-lg flex items-center justify-between w-max">
                          Replying to {replyingTo.handle}
                          <button onClick={() => setReplyingTo(null)} className="ml-3 text-slate-400 hover:text-slate-700">&times;</button>
                        </div>
                      )}
                      <div className="relative flex items-center">
                        <Input 
                          placeholder="Write a comment..." 
                          value={commentInput}
                          onChange={(e) => setCommentInput(e.target.value)}
                          onKeyPress={(e) => e.key === 'Enter' && handleCommentSubmit(post.id)}
                          className="pr-10 rounded-full bg-slate-50 border-slate-200"
                        />
                        <button className="absolute right-3 text-slate-400 hover:text-blue-500">
                          <Smile className="w-5 h-5" />
                        </button>
                      </div>
                    </div>
                    <Button onClick={() => handleCommentSubmit(post.id)} disabled={!commentInput.trim()} size="icon" className="rounded-full shrink-0">
                      <Send className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
