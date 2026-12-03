import React, { useState, useEffect } from 'react';
import { BookOpen, Heart, Star, Clock, Sparkles, Plus, MessageSquare } from 'lucide-react';
import { api } from '../services/api';
import { BotanicalLeavesCorner } from '../components/BotanicalDecor';

export default function MyLibrary({ currentUser, onSelectBook, onNavigate }) {
  const [activeTab, setActiveTab] = useState('all'); // 'all' | 'liked' | 'rated' | 'history'
  const [books, setBooks] = useState([]);
  const [interactions, setInteractions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (currentUser?.user_id) {
      loadLibrary();
    }
  }, [currentUser?.user_id]);

  const loadLibrary = async () => {
    setLoading(true);
    try {
      const [booksRes, interRes] = await Promise.all([
        api.getBooks({ limit: 100 }),
        api.getUserInteractions(currentUser.user_id),
      ]);
      setBooks(booksRes?.success ? booksRes.data || [] : []);
      setInteractions(interRes?.success ? interRes.data || [] : []);
    } catch (err) {
      console.error('Error loading MyLibrary:', err);
    } finally {
      setLoading(false);
    }
  };

  const bookMap = new Map(books.map((b) => [b.book_id, b]));

  // Aggregate event log per book (interactions come sorted newest first)
  const bookActivityMap = new Map();
  for (const evt of interactions) {
    if (!bookActivityMap.has(evt.book_id)) {
      bookActivityMap.set(evt.book_id, {
        book_id: evt.book_id,
        events: [],
      });
    }
    bookActivityMap.get(evt.book_id).events.push(evt);
  }

  const libraryItems = Array.from(bookActivityMap.values())
    .map(({ book_id, events }) => {
      const book = bookMap.get(book_id);
      if (!book) return null;

      const likeEvt = events.find((e) => e.interaction_type === 'like' || e.interaction_type === 'unlike');
      const liked = likeEvt ? likeEvt.interaction_type === 'like' : false;

      const ratingEvt = events.find((e) => e.rating !== null && e.rating !== undefined);
      const userRating = ratingEvt ? Number(ratingEvt.rating) : null;

      const hasRead = events.some((e) => ['read', 'like', 'rate'].includes(e.interaction_type));
      const latestEvt = events[0];

      return {
        ...book,
        liked,
        userRating,
        hasRead,
        interactionCount: events.length,
        lastInteractionAt: latestEvt?.last_interaction_at || latestEvt?.createdAt,
        lastType: latestEvt?.interaction_type,
      };
    })
    .filter(Boolean);

  const filteredItems = libraryItems.filter((item) => {
    if (activeTab === 'liked') return item.liked;
    if (activeTab === 'rated') return item.userRating !== null;
    if (activeTab === 'history') return item.hasRead;
    return true;
  });

  const ratedItems = libraryItems.filter((i) => i.userRating !== null);
  const avgRatingGiven =
    ratedItems.length > 0
      ? (ratedItems.reduce((s, i) => s + i.userRating, 0) / ratedItems.length).toFixed(1)
      : '—';
  const likedCount = libraryItems.filter((i) => i.liked).length;
  const readCount = libraryItems.filter((i) => i.hasRead).length;

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0f2926]">My Library</h1>
            <p className="text-xs text-[#5b7370] mt-0.5">
              Personal shelves compiled live from {currentUser?.user_id}&apos;s MongoDB event log
            </p>
          </div>

          <button
            onClick={() => onNavigate('explore')}
            className="px-4 py-2 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold inline-flex items-center space-x-1.5 shadow-sm self-start"
          >
            <Plus className="w-4 h-4" />
            <span>Discover More Stories</span>
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center space-x-6 border-b border-[#dcebe6] text-xs font-semibold">
          {[
            { id: 'all', label: `All Activity (${libraryItems.length})` },
            { id: 'liked', label: `Liked (${likedCount})` },
            { id: 'rated', label: `Rated (${ratedItems.length})` },
            { id: 'history', label: `Read Stories (${readCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`pb-3 border-b-2 transition-all ${
                activeTab === tab.id
                  ? 'border-[#0f6b63] text-[#0f6b63]'
                  : 'border-transparent text-[#5b7370] hover:text-[#0f2926]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-6 bg-white rounded-2xl border border-[#dcebe6] flex items-center space-x-2 text-xs text-[#5b7370]">
            <Sparkles className="w-4 h-4 animate-spin text-[#0f6b63]" />
            <span>Loading your library activity...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white rounded-2xl border border-dashed border-[#cce3dc] p-10 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-[#0f6b63] mx-auto opacity-60" />
            <div className="text-sm font-bold text-[#0f2926]">Nothing on this shelf yet</div>
            <p className="text-xs text-[#5b7370] max-w-md mx-auto">
              Read, like, rate, or review stories from the catalog to populate your personal shelves in MongoDB.
            </p>
            <button
              onClick={() => onNavigate('explore')}
              className="px-4 py-2 rounded-xl bg-[#e6f4f0] text-[#0f6b63] text-xs font-semibold hover:bg-[#d7ede7]"
            >
              Browse Stories
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item) => (
              <div
                key={item.book_id}
                onClick={() => onSelectBook(item.book_id)}
                className="group cursor-pointer bg-white rounded-2xl border border-[#dcebe6] hover:border-[#0f6b63]/50 p-4 shadow-card hover:shadow-soft transition-all flex space-x-4"
              >
                <div className="w-20 aspect-[3/4] rounded-xl overflow-hidden bg-[#eef7f4] shrink-0">
                  <img
                    src={item.cover_image}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                </div>

                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded-md bg-[#eef7f4] text-[#0f6b63] text-[10px] font-semibold">
                        {item.genre}
                      </span>
                      {item.liked && <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500 shrink-0" />}
                    </div>

                    <h3 className="text-sm font-bold text-[#0f2926] mt-1.5 line-clamp-1 group-hover:text-[#0f6b63]">
                      {item.title}
                    </h3>
                    <p className="text-[11px] text-[#5b7370]">by {item.author}</p>
                  </div>

                  <div className="pt-2.5 mt-2 border-t border-[#eef5f2] flex items-center justify-between text-[11px]">
                    <div className="flex items-center space-x-2">
                      {item.userRating !== null ? (
                        <span className="inline-flex items-center space-x-1 font-bold text-amber-600">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                          <span>{item.userRating}/10</span>
                        </span>
                      ) : (
                        <span className="text-[#5b7370]">{item.interactionCount} events</span>
                      )}
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#e6f4f0] text-[#0f6b63] font-semibold text-[10px]">
                      Continue Reading
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Bottom Reading Insights Strip (Matches Reference UI) */}
        <div className="bg-white rounded-2xl border border-[#dcebe6] p-6 shadow-card relative overflow-hidden">
          <BotanicalLeavesCorner className="absolute bottom-0 right-0 w-44 h-28 opacity-65" />

          <div className="relative z-10 space-y-4">
            <h2 className="text-sm font-bold text-[#0f2926]">Your Reading Insights</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-3.5 rounded-xl bg-[#f4faf8] border border-[#e3f0ec]">
                <div className="flex items-center space-x-1.5 text-[11px] text-[#5b7370]">
                  <BookOpen className="w-3.5 h-3.5 text-[#0f6b63]" />
                  <span>Stories Read</span>
                </div>
                <div className="text-xl font-bold text-[#0f2926] mt-1">{readCount}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#f4faf8] border border-[#e3f0ec]">
                <div className="flex items-center space-x-1.5 text-[11px] text-[#5b7370]">
                  <Heart className="w-3.5 h-3.5 text-rose-500" />
                  <span>Liked Stories</span>
                </div>
                <div className="text-xl font-bold text-[#0f2926] mt-1">{likedCount}</div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#f4faf8] border border-[#e3f0ec]">
                <div className="flex items-center space-x-1.5 text-[11px] text-[#5b7370]">
                  <Star className="w-3.5 h-3.5 text-amber-500" />
                  <span>Avg Rating Given</span>
                </div>
                <div className="text-xl font-bold text-[#0f2926] mt-1">
                  {avgRatingGiven === '—' ? '—' : `${avgRatingGiven}/10`}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#f4faf8] border border-[#e3f0ec]">
                <div className="flex items-center space-x-1.5 text-[11px] text-[#5b7370]">
                  <Clock className="w-3.5 h-3.5 text-[#0f6b63]" />
                  <span>Total Events Logged</span>
                </div>
                <div className="text-xl font-bold text-[#0f2926] mt-1">{interactions.length}</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
