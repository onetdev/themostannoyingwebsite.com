'use client';

import {
  Button,
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
  NoImageAvatar,
} from '@maw/ui-lib';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { RelativeTime } from '@/components/RelativeTime';
import type { Comment } from '../../schemas';

export interface CommentItemProps {
  comment: Comment;
  onReply: (comment: Comment) => void;
  onLike: (comment: Comment) => void;
  /** Expand the first reply level on mount. */
  defaultShowReplies?: boolean;
  /** Nesting level, used by tests and future indentation rules. */
  depth?: number;
}

export function CommentItem({
  comment,
  onReply,
  onLike,
  defaultShowReplies = false,
  depth = 0,
}: CommentItemProps) {
  const t = useTranslations();
  const [showReplies, setShowReplies] = useState(defaultShowReplies);

  const hasReplies = comment.replies && comment.replies.length > 0;

  return (
    <Collapsible
      className="space-y-3"
      open={showReplies}
      onOpenChange={setShowReplies}
    >
      <div
        className="flex flex-col gap-1"
        data-track-section="comments:item"
        data-depth={depth}
      >
        <div className="flex items-center gap-2">
          <NoImageAvatar
            name={comment.name}
            seed={comment.id}
            className="size-7 text-xs"
            aria-hidden="true"
          />
          <span className="text-sm font-medium">{comment.name}</span>
          <span className="text-muted-foreground text-sm">
            <RelativeTime date={comment.time} />
          </span>
        </div>

        <div className="pt-2 px-1">
          <p className="text-sm">{comment.content}</p>

          <div className="mt-1 flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs"
              data-track="comments:like"
              data-track-key={comment.id}
              onClick={() => onLike(comment)}
            >
              👍 {comment.likes}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs"
              data-track="comments:reply"
              data-track-key={comment.id}
              onClick={() => onReply(comment)}
            >
              {t('comments.reply')}
            </Button>
            {hasReplies && (
              <CollapsibleTrigger
                render={
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-primary h-8 px-2 text-xs font-medium"
                    data-track="comments:toggle-replies"
                    data-track-key={comment.id}
                  />
                }
              >
                {showReplies
                  ? t('comments.hideReplies')
                  : t('comments.showReplies', {
                      count: comment.replies?.length ?? 0,
                    })}
              </CollapsibleTrigger>
            )}
          </div>
        </div>
      </div>

      {hasReplies && (
        <CollapsibleContent>
          <div className="border-border ml-4 space-y-3 border-l pl-4 sm:ml-4">
            {comment.replies?.map((reply) => (
              <CommentItem
                key={reply.id}
                comment={reply}
                onReply={onReply}
                onLike={onLike}
                defaultShowReplies={defaultShowReplies}
                depth={depth + 1}
              />
            ))}
          </div>
        </CollapsibleContent>
      )}
    </Collapsible>
  );
}
