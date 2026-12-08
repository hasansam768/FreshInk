import React, { useState, useEffect } from 'react';
import { X, Feather, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../services/api';

export default function PublishStoryModal({
  isOpen,
  onClose,
  currentUser,
  availableGenres = ['Fantasy', 'Romance', 'Sci-Fi', 'Mystery', 'Non-Fiction'],
  onPublished,
}) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState(currentUser?.user_id || '');
  const [genre, setGenre] = useState(currentUser?.preferred_genre || 'Fantasy');
  const [description, setDescription] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [chapterTitle, setChapterTitle] = useState('Chapter 1');
  const [chapterContent, setChapterContent] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (currentUser?.user_id) {
      setAuthor(currentUser.user_id);
      if (currentUser.preferred_genre) setGenre(currentUser.preferred_genre);
    }
  }, [currentUser?.user_id]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !chapterContent.trim()) {
      setStatus({ type: 'error', text: 'Story title and Chapter 1 content are required.' });
      return;
    }

    setSubmitting(true);
    setStatus(null);
    try {
      const res = await api.createBook({
        title: title.trim(),
        author: (author || currentUser?.user_id || 'FreshInk Author').trim(),
        author_id: currentUser?.user_id || (author || '').trim(),
        genre,
        description: description.trim() || chapterContent.trim().slice(0, 160),
        cover_image:
          coverImage.trim() ||
          'https://images.unsplash.com/photo-1519681393784-d120267933ba?w=400&auto=format&fit=crop&q=80',
        chapters: [
          {
            chapter_number: 1,
            title: chapterTitle.trim() || 'Chapter 1',
            content: chapterContent.trim(),
          },
        ],
      });

      if (res?.success) {
        setStatus({ type: 'success', text: 'Story published to MongoDB!' });
        setTitle('');
        setDescription('');
        setChapterContent('');
        if (onPublished) onPublished(res.data);
        setTimeout(() => {
          setStatus(null);
          onClose();
        }, 900);
      } else {
        setStatus({ type: 'error', text: res?.message || 'Failed to publish story.' });
      }
    } catch (err) {
      setStatus({ type: 'error', text: 'Could not connect to backend.' });
    } finally {
      setSubmitting(false);
    }
  };

  const genreOptions = Array.from(
    new Set(['Fantasy', 'Romance', 'Sci-Fi', 'Mystery', 'Non-Fiction', ...availableGenres])
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f2926]/40 backdrop-blur-sm">
      <div className="bg-white border border-[#dcebe6] w-full max-w-xl rounded-3xl shadow-soft flex flex-col max-h-[90vh] overflow-hidden">
        <div className="p-5 border-b border-[#e8f2ef] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#e6f4f0] border border-[#cce3dc] flex items-center justify-center">
              <Feather className="w-5 h-5 text-[#0f6b63]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0f2926]">Publish a New Story</h2>
              <p className="text-xs text-[#5b7370]">Saved directly into MongoDB books collection</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5b7370] hover:text-[#0f2926] hover:bg-[#f4faf8]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {status && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center space-x-2 ${
                status.type === 'success'
                  ? 'bg-[#e6f4f0] text-[#0f6b63] border border-[#b9dfd4]'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {status.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{status.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0f2926] mb-1">Story Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Echoes of Dawn"
                className="w-full px-3.5 py-2 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0f2926] mb-1">Author Name</label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder={currentUser?.user_id || 'Author'}
                className="w-full px-3.5 py-2 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#0f2926] mb-1">Genre</label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
              >
                {genreOptions.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0f2926] mb-1">
                Cover Image URL (Optional)
              </label>
              <input
                type="url"
                value={coverImage}
                onChange={(e) => setCoverImage(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0f2926] mb-1">Synopsis</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief story summary..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63] resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0f2926] mb-1">Chapter 1 Title</label>
            <input
              type="text"
              value={chapterTitle}
              onChange={(e) => setChapterTitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#0f2926] mb-1">Chapter 1 Content</label>
            <textarea
              rows={5}
              required
              value={chapterContent}
              onChange={(e) => setChapterContent(e.target.value)}
              placeholder="Write your opening chapter..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
            />
          </div>

          <div className="pt-2 flex justify-end space-x-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5b7370] hover:bg-[#f4faf8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish Story'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
