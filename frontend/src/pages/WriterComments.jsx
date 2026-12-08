import React, { useState, useEffect } from 'react';
import { MessageSquare, Star, Sparkles, ArrowRight } from 'lucide-react';
import { api } from '../services/api';

export default function WriterComments({
  currentUser,
  searchQuery = '',
  onSelectBookReader,
}) {
  const [comments, setComments] = useState([]);
  const [books, setBooks] = useState([]);
  const [selectedBookId, setSelectedBookId] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (currentUser?.user_id) {
      loadComments();
    }
  }, [selectedBookId, currentUser?.user_id]);

  const loadComments = async () => {
    setLoading(true);
    try {
      const [commentsRes, booksRes] = await Promise.all([
        api.getWriterComments(selectedBookId, currentUser?.user_id),
        api.getBooks({ limit: 100, author_id: currentUser?.user_id }),
      ]);
      if (commentsRes?.success) setComments(commentsRes.data || []);
      if (booksRes?.success) setBooks(booksRes.data || []);
    } catch (e) {
      console.error('Error loading comments:', e);
    } finally {
      setLoading(false);
    }
  };

  const filtered = comments.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      (c.comment || '').toLowerCase().includes(q) ||
      (c.user_id || '').toLowerCase().includes(q) ||
      (c.book_title || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0f2926]">Reader Comments & Reviews</h1>
            <p className="text-xs text-[#5b7370] mt-0.5">
              Live discussion events persisted in MongoDB (<code className="text-[#0f6b63]">freshink.interactions</code>)
            </p>
          </div>

          <select
            value={selectedBookId}
            onChange={(e) => setSelectedBookId(e.target.value)}
            className="px-4 py-2 rounded-xl bg-white border border-[#dcebe6] text-xs font-semibold text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
          >
            <option value="all">All Stories</option>
            {books.map((b) => (
              <option key={b.book_id} value={b.book_id}>
                {b.title}
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="p-6 bg-white rounded-2xl border border-[#dcebe6] text-xs text-[#5b7370] flex items-center space-x-2">
            <Sparkles className="w-4 h-4 animate-spin text-[#0f6b63]" />
            <span>Loading reader reviews from MongoDB...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 bg-white rounded-2xl border border-[#dcebe6] text-center space-y-2">
            <MessageSquare className="w-8 h-8 text-[#0f6b63] mx-auto opacity-50" />
            <div className="text-sm font-bold text-[#0f2926]">No comments found</div>
            <p className="text-xs text-[#5b7370]">
              Comments posted in Reader Mode will appear here immediately.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start space-x-3.5">
                  <div className="w-10 h-10 rounded-full bg-[#e6f4f0] text-[#0f6b63] flex items-center justify-center text-xs font-bold shrink-0">
                    {(c.user_id || 'U').replace('user_', 'U')}
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#0f2926]">{c.user_id}</span>
                      <span className="text-[11px] text-[#5b7370]">on</span>
                      <span className="px-2 py-0.5 rounded-md bg-[#eef7f4] text-[#0f6b63] text-[11px] font-semibold">
                        {c.book_title}
                      </span>
                      {c.rating && (
                        <span className="inline-flex items-center space-x-0.5 text-xs font-bold text-amber-600">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>{c.rating}/10</span>
                        </span>
                      )}
                    </div>

                    <p className="text-xs md:text-sm text-[#223c38] leading-relaxed">{c.comment}</p>

                    <div className="text-[11px] text-[#5b7370]">
                      {c.created_at ? new Date(c.created_at).toLocaleString() : 'Recent'}
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => onSelectBookReader(c.book_id)}
                  className="px-3.5 py-2 rounded-xl bg-[#f4faf8] hover:bg-[#e6f4f0] text-[#0f6b63] border border-[#dcebe6] text-xs font-semibold shrink-0 inline-flex items-center space-x-1.5 self-start sm:self-center"
                >
                  <span>View Story</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
