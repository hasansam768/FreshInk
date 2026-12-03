import React, { useState, useEffect } from 'react';
import { Sparkles, Star, Eye, Heart, BookOpen, ArrowUpDown } from 'lucide-react';
import { api } from '../services/api';
import { formatDaysAgo } from '../components/BotanicalDecor';

export default function ExploreBooks({ searchQuery = '', onSelectBook }) {
  const [books, setBooks] = useState([]);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [sortBy, setSortBy] = useState('score'); // 'score' | 'newest' | 'reads' | 'likes' | 'rating'
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadBooks();
  }, []);

  const loadBooks = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getBooks({ limit: 100 });
      if (res?.success) {
        setBooks(res.data || []);
      } else {
        setError('Could not load stories.');
      }
    } catch (err) {
      setError('Backend unreachable.');
    } finally {
      setLoading(false);
    }
  };

  const genres = ['All', ...Array.from(new Set(books.map((b) => b.genre).filter(Boolean)))];

  const filtered = books
    .filter((b) => {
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
    })
    .sort((a, b) => {
      if (sortBy === 'score') return (b.engagement_score || 0) - (a.engagement_score || 0);
      if (sortBy === 'newest') return new Date(b.publish_date) - new Date(a.publish_date);
      if (sortBy === 'reads') return (b.reads_count || 0) - (a.reads_count || 0);
      if (sortBy === 'likes') return (b.likes_count || 0) - (a.likes_count || 0);
      if (sortBy === 'rating') return (b.average_rating || 0) - (a.average_rating || 0);
      return 0;
    });

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0f2926]">Explore Stories</h1>
            <p className="text-xs text-[#5b7370] mt-0.5">
              Browse all {books.length} stories stored in MongoDB, ranked fairly by engagement velocity
            </p>
          </div>

          <div className="flex items-center space-x-2">
            <ArrowUpDown className="w-4 h-4 text-[#0f6b63]" />
            <span className="text-xs font-medium text-[#5b7370]">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white border border-[#dcebe6] text-xs font-semibold text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
            >
              <option value="score">Fair Engagement Score</option>
              <option value="newest">Newest Published</option>
              <option value="reads">Most Reads</option>
              <option value="likes">Most Likes</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>

        {/* Genre Chips */}
        <div className="flex items-center space-x-2 flex-wrap gap-y-2">
          {genres.map((g) => (
            <button
              key={g}
              onClick={() => setSelectedGenre(g)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                selectedGenre === g
                  ? 'bg-[#0f6b63] text-white shadow-sm'
                  : 'bg-white text-[#5b7370] border border-[#dcebe6] hover:border-[#0f6b63]/40'
              }`}
            >
              {g}
            </button>
          ))}
        </div>

        {loading && (
          <div className="p-6 bg-white rounded-2xl border border-[#dcebe6] flex items-center space-x-2 text-xs text-[#5b7370]">
            <Sparkles className="w-4 h-4 animate-spin text-[#0f6b63]" />
            <span>Loading story catalog from MongoDB...</span>
          </div>
        )}

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 rounded-2xl text-xs">
            {error}
          </div>
        )}

        {/* Books Grid */}
        {!loading && filtered.length === 0 ? (
          <div className="p-10 bg-white rounded-2xl border border-[#dcebe6] text-center text-xs text-[#5b7370]">
            No stories match your search or genre filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {filtered.map((book) => (
              <div
                key={book.book_id}
                onClick={() => onSelectBook(book.book_id)}
                className="group cursor-pointer bg-white rounded-2xl border border-[#dcebe6] hover:border-[#0f6b63]/50 p-4 shadow-card hover:shadow-soft transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[3/4] rounded-xl overflow-hidden bg-[#eef7f4] mb-3.5">
                    <img
                      src={book.cover_image}
                      alt={book.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-white/90 backdrop-blur-sm text-[#0f2926] text-[10px] font-bold">
                      {book.genre}
                    </div>
                    <div className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full bg-[#0f6b63] text-white text-[10px] font-bold">
                      Score {Number(book.engagement_score || 0).toFixed(3)}
                    </div>
                  </div>

                  <h3 className="text-sm font-bold text-[#0f2926] line-clamp-1 group-hover:text-[#0f6b63]">
                    {book.title}
                  </h3>
                  <p className="text-xs text-[#5b7370] mt-0.5">
                    by {book.author} · {formatDaysAgo(book.publish_date, book.days_since_published)}
                  </p>
                  <p className="text-[11px] text-[#5b7370] mt-2 line-clamp-2 leading-relaxed">
                    {book.description}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#eef5f2] flex items-center justify-between text-[11px] text-[#5b7370]">
                  <span className="flex items-center space-x-1 font-semibold text-[#0f2926]">
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    <span>{book.average_rating > 0 ? `${book.average_rating}/10` : 'New'}</span>
                  </span>
                  <div className="flex items-center space-x-2.5">
                    <span className="flex items-center space-x-1">
                      <BookOpen className="w-3 h-3 text-[#0f6b63]" />
                      <span>{book.reads_count ?? 0}</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <Heart className="w-3 h-3 text-rose-500" />
                      <span>{book.likes_count ?? 0}</span>
                    </span>
                    <span className="flex items-center space-x-1">
                      <Eye className="w-3 h-3" />
                      <span>{book.views_count ?? 0}</span>
                    </span>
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
