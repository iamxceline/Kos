"use client";

import Link from "next/link";
import { useId, useRef, useState, useTransition } from "react";
import { Avatar, FormMessage } from "@/components/ui";
import { friendlyDate } from "@/lib/format";
import type { RecipeComment } from "@/lib/recipe";
import { addComment, deleteComment } from "../social-actions";

type Props = {
  recipeId: string;
  comments: RecipeComment[];
  viewerId: string;
  viewerName: string;
  viewerAvatar: string | null;
  /** The recipe's author can tidy up any comment on their own recipe. */
  isAuthor: boolean;
};

export function Comments({ recipeId, comments, viewerId, viewerName, viewerAvatar, isAuthor }: Props) {
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  return (
    <>
      {comments.length === 0 ? (
        <p className="mt-2 text-ink-soft">No questions yet. Ask how it’s done, or say thank you.</p>
      ) : (
        <ul className="mt-6 space-y-7">
          {comments.map((c) => (
            <CommentItem
              key={c.id}
              comment={c}
              canDelete={isAuthor || c.author.id === viewerId}
              onReply={() => setReplyingTo(replyingTo === c.id ? null : c.id)}
            >
              {(c.replies.length > 0 || replyingTo === c.id) && (
                <ul className="mt-4 space-y-5 border-l-2 border-line pl-4">
                  {c.replies.map((r) => (
                    <CommentItem key={r.id} comment={r} canDelete={isAuthor || r.author.id === viewerId} />
                  ))}
                  {replyingTo === c.id && (
                    <li>
                      <CommentForm
                        recipeId={recipeId}
                        parentId={c.id}
                        label={`Reply to ${c.author.display_name}`}
                        placeholder={`Reply to ${c.author.display_name}…`}
                        avatar={{ name: viewerName, path: viewerAvatar }}
                        autoFocus
                        onDone={() => setReplyingTo(null)}
                      />
                    </li>
                  )}
                </ul>
              )}
            </CommentItem>
          ))}
        </ul>
      )}

      <div className="mt-8">
        <CommentForm
          recipeId={recipeId}
          label="Add a comment"
          placeholder="Ask a question or share a memory…"
          avatar={{ name: viewerName, path: viewerAvatar }}
        />
      </div>
    </>
  );
}

function CommentItem({
  comment,
  canDelete,
  onReply,
  children,
}: {
  comment: RecipeComment;
  canDelete: boolean;
  onReply?: () => void;
  children?: React.ReactNode;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const small = "min-h-11 text-sm font-semibold text-ink-soft hover:text-paprika";

  return (
    <li id={`c-${comment.id}`} className="flex scroll-mt-24 gap-3">
      <Avatar name={comment.author.display_name} path={comment.author.avatar_path} size={36} />
      <div className="min-w-0 flex-1">
        <p className="text-[0.95rem]">
          <Link href={`/people/${comment.author.username}`} className="font-semibold hover:text-paprika">
            {comment.author.display_name}
          </Link>{" "}
          <span className="text-sm text-ink-soft">· {friendlyDate(comment.created_at)}</span>
        </p>
        <p className="mt-0.5 break-words whitespace-pre-line">{comment.body}</p>

        <div className="-mt-1 flex items-center gap-4">
          {onReply && (
            <button type="button" className={small} onClick={onReply}>
              Reply
            </button>
          )}
          {canDelete && !confirming && (
            <button type="button" className={small} onClick={() => setConfirming(true)}>
              Delete
            </button>
          )}
          {confirming && (
            <span className="flex items-center gap-3 text-sm" role="group" aria-label="Delete this comment?">
              <span className="text-ink">Delete{comment.replies.length ? " it and its replies" : ""}?</span>
              <button
                type="button"
                className="min-h-11 font-semibold text-paprika"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const r = await deleteComment(comment.id);
                    if (r.error) setError(r.error);
                    setConfirming(false);
                  })
                }
              >
                {pending ? "Deleting…" : "Yes, delete"}
              </button>
              <button type="button" className="min-h-11 text-ink-soft" autoFocus onClick={() => setConfirming(false)}>
                Keep
              </button>
            </span>
          )}
        </div>
        {error && <FormMessage>{error}</FormMessage>}
        {children}
      </div>
    </li>
  );
}

function CommentForm({
  recipeId,
  parentId,
  label,
  placeholder,
  avatar,
  autoFocus,
  onDone,
}: {
  recipeId: string;
  parentId?: string;
  label: string;
  placeholder: string;
  avatar: { name: string; path: string | null };
  autoFocus?: boolean;
  onDone?: () => void;
}) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [text, setText] = useState("");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!text.trim() || pending) return;
    start(async () => {
      setError(undefined);
      const r = await addComment(recipeId, text, parentId);
      if (r.error) {
        setError(r.error);
        return;
      }
      setText("");
      onDone?.();
    });
  }

  return (
    <form ref={form} onSubmit={submit} className="flex gap-3">
      <Avatar name={avatar.name} path={avatar.path} size={36} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
        <textarea
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) form.current?.requestSubmit();
          }}
          placeholder={placeholder}
          rows={text.includes("\n") || text.length > 60 ? 4 : 2}
          maxLength={4000}
          autoFocus={autoFocus}
          className="rounded-soft border border-line bg-paper px-4 py-3 text-[1.02rem] leading-relaxed text-ink placeholder:text-ink-soft/70 focus:border-ink/50 focus:outline-none focus-visible:outline-2 focus-visible:outline-paprika"
        />
        {error && <FormMessage>{error}</FormMessage>}
        <div className="flex justify-end gap-2">
          {onDone && (
            <button type="button" onClick={onDone} className="min-h-11 rounded-full px-4 text-[0.95rem] text-ink-soft hover:text-ink">
              Cancel
            </button>
          )}
          <button
            type="submit"
            disabled={pending || !text.trim()}
            className="min-h-11 rounded-full bg-paprika px-5 text-[0.95rem] font-semibold text-paper hover:bg-paprika-deep disabled:opacity-50"
          >
            {pending ? "Posting…" : parentId ? "Reply" : "Post"}
          </button>
        </div>
      </div>
    </form>
  );
}
