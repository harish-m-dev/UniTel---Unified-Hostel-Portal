import { useState } from 'react';
import { X } from 'lucide-react';
import type { Circular, CircularTag } from '../../types/unitel';

interface PostCircularModalProps {
  open: boolean;
  issuerLabel: string;
  onClose: () => void;
  onPublish: (
    payload: Omit<Circular, 'id' | 'date' | 'authorUid' | 'authorName' | 'authorRole'>,
  ) => Promise<Circular>;
  onPublished: (circular: Circular) => void;
}

export function PostCircularModal({
  open,
  issuerLabel,
  onClose,
  onPublish,
  onPublished,
}: PostCircularModalProps) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [body, setBody] = useState('');
  const [tag, setTag] = useState<CircularTag>('New');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleClose = () => {
    setError(null);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError('Please enter both a title and message.');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const icon: Circular['icon'] =
        tag === 'Outage'
          ? 'alert'
          : tag === 'Fixed'
            ? 'utensils'
            : tag === 'Pinned'
              ? 'doc'
              : tag === 'New'
                ? 'users'
                : 'clock';
      const created = await onPublish({
        title: title.trim(),
        subtitle: subtitle.trim() || `Posted by ${issuerLabel}`,
        body: body.trim(),
        tag,
        icon,
        isOutage: tag === 'Outage',
        outageWindow:
          tag === 'Outage' ? subtitle.trim() || 'Scheduled today' : undefined,
      });
      setTitle('');
      setSubtitle('');
      setBody('');
      setTag('New');
      onPublished(created);
      onClose();
    } catch {
      setError('Could not publish circular. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 dark:bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="post-circular-title"
      onClick={handleClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[440px] space-y-4 rounded-[20px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3
              id="post-circular-title"
              className="text-[18px] font-bold text-[#0F172A] dark:text-slate-100"
            >
              Issue circular / alert
            </h3>
            <p className="mt-0.5 text-[12px] text-slate-500 dark:text-slate-400">
              Published directly to all students as {issuerLabel}.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <label className="block space-y-1">
          <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Title</span>
          <input
            type="text"
            required
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., A2 water interruption"
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
          />
        </label>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Type / Tag</span>
            <select
              value={tag}
              onChange={(e) => setTag(e.target.value as CircularTag)}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
            >
              <option value="New">New alert</option>
              <option value="Outage">Active outage</option>
              <option value="Pinned">Pinned circular</option>
              <option value="Fixed">Update / Fixed</option>
              <option value="Info">General info</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">
              {tag === 'Outage' ? 'Outage window' : 'Timing / subtext'}
            </span>
            <input
              type="text"
              maxLength={80}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder={tag === 'Outage' ? 'e.g., Tomorrow 7–10 am' : 'e.g., Floor 2 common room'}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
            />
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[12px] font-semibold text-[#0F172A] dark:text-slate-200">Message</span>
          <textarea
            rows={3}
            required
            maxLength={600}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share instructions or details for residents..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/80 px-3 py-2.5 text-[13px] text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 outline-none focus:border-[#3730A3] dark:focus:border-indigo-400"
          />
        </label>

        {error && (
          <p className="rounded-xl bg-rose-50 dark:bg-rose-950/50 dark:border dark:border-rose-900/60 px-3 py-2 text-[12px] font-medium text-[#BE123C] dark:text-rose-300">
            {error}
          </p>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={handleClose}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2 text-[13px] font-semibold text-[#0F172A] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700/70 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="rounded-xl bg-[#0F172A] dark:bg-indigo-600 px-4 py-2 text-[13px] font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-60 cursor-pointer"
          >
            {submitting ? 'Publishing...' : tag === 'Outage' ? 'Publish outage' : 'Publish'}
          </button>
        </div>
      </form>
    </div>
  );
}
