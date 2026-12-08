import React, { useState, useEffect } from 'react';
import { Plus, Eye, Heart, BookOpen, Star, BarChart3, Sparkles } from 'lucide-react';
import { api } from '../services/api';
import { formatDaysAgo } from '../components/BotanicalDecor';

export default function WriterBooks({
  currentUser,
  searchQuery = '',
  onSelectBookAnalytics,
  onSelectBookReader,
  onOpenPublishModal,
  refreshKey = 0,
}) {
  const [books, setBooks] = useState([]);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (currentUser?.user_id) {
      loadBooks();
    }
  }, [refreshKey, currentUser?.user_id]);

  const loadBooks = async () => {
    setLoading(true);
    try {
      const res = await api.getBooks({
        limit: 100,
        author_id: currentUser?.user_id,
      });
      if (res?.success) {
        setBooks(res.data || []);
      }
    } catch (e) {
      console.error('Error loading stories:', e);
    } finally {
      setLoading(false);
    }
  };

  const genres = ['All', ...Array.from(new Set(books.map((b) => b.genre).filter(Boolean)))];

  const filtered = books.filter((b) => {
    if (selectedGenre !== 'All' && b.genre !== selectedGenre) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        (b.title || '').toLowerCase().includes(q) ||
        (b.author || '').toLowerCase().includes(q) ||
        (b.genre || '').toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0f2926]">My Stories</h1>
            <p className="text-xs text-[#5b7370] mt-0.5">
              {books.length} {books.length === 1 ? 'story' : 'stories'} published by{' '}
              <strong className="text-[#0f2926]">{currentUser?.user_id}</strong>
            </p>
          </div>

          <button
            onClick={onOpenPublishModal}
            className="px-4 py-2.5 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold inline-flex items-center space-x-2 shadow-sm self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Publish New Story</span>
          </button>
        </div>

        {/* Genre Filters */}
        <div className="flex items-center space-x-2 flex-wrap gap-y-2">
          {genres.map((g) => (
            <button
              key={g}
              onClick={() => setSelectedGenre(g)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                selectedGenre === g
                  ? 'bg-[#0f6b63] text-white'
                  : 'bg-white text-[#5b7370] border border-[#dcebe6] hover:border-[#0f6b63]/40'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-6 bg-white rounded-2xl border border-[#dcebe6] text-xs text-[#5b7370] flex items-center space-x-2">
            <Sparkles className="w-4 h-4 animate-spin text-[#0f6b63]" />
            <span>Loading catalog from MongoDB...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 bg-white rounded-2xl border border-dashed border-[#cce3dc] text-center space-y-3">
            <BookOpen className="w-8 h-8 text-[#0f6b63] mx-auto opacity-60" />
            <div className="text-sm font-bold text-[#0f2926]">
              {books.length === 0
                ? `No published stories yet for ${currentUser?.user_id}`
                : 'No stories match this filter'}
            </div>
            <p className="text-xs text-[#5b7370] max-w-md mx-auto">
              {books.length === 0
                ? 'Publish your first story to track views, reads, likes, and engagement analytics here.'
                : 'Try clearing your search or selecting a different genre.'}
            </p>
            {books.length === 0 && (
              <button
                onClick={onOpenPublishModal}
                className="px-4 py-2 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold inline-flex items-center space-x-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Publish First Story</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filtered.map((book) => (
              <div
                key={book.book_id}
                className="bg-white rounded-2xl border border-[#dcebe6] p-4 shadow-card flex space-x-4 justify-between"
              >
                <div className="flex space-x-4 min-w-0">
                  <img
                    src={book.cover_image}
                    alt={book.title}
                    className="w-20 aspect-[3/4] rounded-xl object-cover bg-[#eef7f4] shrink-0"
                  />
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                      <span className="px-2 py-0.5 rounded-md bg-[#eef7f4] text-[#0f6b63] text-[10px] font-semibold">
                        {book.genre}
                      </span>
                      <span className="text-[10px] text-[#5b7370]">
                        {formatDaysAgo(book.publish_date, book.days_since_published)}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-[#0f2926] truncate">{book.title}</h3>
                    <p className="text-[11px] text-[#5b7370]">
                      by {book.author} · {book.chapters?.length || 1} chapter(s)
                    </p>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#5b7370] pt-1">
                      <span className="flex items-center space-x-1">
                        <Eye className="w-3.5 h-3.5 text-[#0d9488]" />
                        <span>{book.views_count ?? 0}</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <BookOpen className="w-3.5 h-3.5 text-[#0f6b63]" />
                        <span>{book.reads_count ?? 0}</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <Heart className="w-3.5 h-3.5 text-rose-500" />
                        <span>{book.likes_count ?? 0}</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{book.average_rating > 0 ? `${book.average_rating}/10` : '—'}</span>
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col justify-between items-end shrink-0">
                  <span className="px-2.5 py-1 rounded-full bg-[#e6f4f0] text-[#0f6b63] text-[11px] font-bold">
                    Score {Number(book.engagement_score ?? 0).toFixed(3)}
                  </span>

                  <div className="flex flex-col items-end space-y-1.5">
                    <button
                      onClick={() => onSelectBookAnalytics(book.book_id)}
                      className="px-3 py-1.5 rounded-lg bg-[#0f6b63] hover:bg-[#0b524c] text-white text-[11px] font-semibold inline-flex items-center space-x-1"
                    >
                      <BarChart3 className="w-3 h-3" />
                      <span>Analytics</span>
                    </button>
                    <button
                      onClick={() => onSelectBookReader(book.book_id)}
                      className="text-[11px] font-semibold text-[#5b7370] hover:text-[#0f6b63]"
                    >
                      Open Reader →
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
