import React from 'react';
import { Button } from '../ui/button';
import { useSocial } from './SocialProvider';
import { UserPlus, Check } from 'lucide-react';

interface FollowButtonProps {
  targetUserId: string;
  className?: string;
  variant?: 'default' | 'outline' | 'ghost' | 'secondary';
  size?: 'default' | 'sm' | 'lg' | 'icon';
}

export function FollowButton({ targetUserId, className, variant = 'default', size = 'default' }: FollowButtonProps) {
  const { currentUser, userFollowing, toggleFollow } = useSocial();

  if (targetUserId === currentUser?.id) {
    return null; // Don't show follow button for self
  }

  const isFollowing = userFollowing.includes(targetUserId);

  return (
    <Button
      variant={isFollowing ? 'secondary' : variant}
      size={size}
      className={className}
      onClick={() => toggleFollow(targetUserId)}
    >
      {isFollowing ? (
        <>
          <Check className="w-4 h-4 mr-2" />
          Following
        </>
      ) : (
        <>
          <UserPlus className="w-4 h-4 mr-2" />
          Follow
        </>
      )}
    </Button>
  );
}
