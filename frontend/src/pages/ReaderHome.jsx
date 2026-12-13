import React, { useState, useEffect, useCallback } from 'react';
import {
  Sparkles,
  ArrowRight,
  Star,
  Clock,
  Eye,
  Heart,
  BookOpen,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import { api } from '../services/api';
import { BotanicalLeavesCorner, formatDaysAgo } from '../components/BotanicalDecor';

export default function ReaderHome({
  currentUser,
  searchQuery = '',
  onSelectBook,
  onNavigate,
}) {
  const [recommendedBooks, setRecommendedBooks] = useState([]);
  const [recsLoading, setRecsLoading] = useState(true);
  const [recsError, setRecsError] = useState(null);

  const [spotlightBooks, setSpotlightBooks] = useState([]);
  const [allBooks, setAllBooks] = useState([]);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(null);

  const loadRecommendations = useCallback(async () => {
    if (!currentUser?.user_id) {
      setRecommendedBooks([]);
      setRecsLoading(false);
      return;
    }

    setRecsLoading(true);
    setRecsError(null);
    try {
      const recsRes = await api.getPersonalizedRecommendations(currentUser.user_id);
      if (recsRes?.success && Array.isArray(recsRes.data)) {
        setRecommendedBooks(recsRes.data.slice(0, 5));
      } else {
        setRecommendedBooks([]);
        setRecsError(recsRes?.message || 'Failed to load personalized recommendations from ML service.');
      }
    } catch (err) {
      console.error('Error loading personalized recommendations:', err);
      setRecommendedBooks([]);
      setRecsError('Could not connect to recommendation service.');
    } finally {
      setRecsLoading(false);
    }
  }, [currentUser?.user_id, currentUser?.preferred_genre]);

  const loadCatalogAndSpotlight = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const [spotlightRes, booksRes] = await Promise.all([
        api.getFairSpotlight(8),
        api.getBooks({ limit: 50 }),
      ]);

      const fetchedAllBooks = booksRes?.success && Array.isArray(booksRes.data) ? booksRes.data : [];
      setAllBooks(fetchedAllBooks);

      if (spotlightRes?.success) {
        setSpotlightBooks(spotlightRes.data || []);
      }
    } catch (err) {
      console.error('Error loading spotlight & catalog:', err);
      setCatalogError('Could not load stories from MongoDB.');
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRecommendations();
    loadCatalogAndSpotlight();
  }, [loadRecommendations, loadCatalogAndSpotlight]);

  // Refresh recommendations immediately after user views, reads, or likes a book
  useEffect(() => {
    const handleInteractionUpdate = () => {
      loadRecommendations();
      loadCatalogAndSpotlight();
    };
    const handleFocus = () => {
      loadRecommendations();
    };

    window.addEventListener('freshink:interaction-updated', handleInteractionUpdate);
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('freshink:interaction-updated', handleInteractionUpdate);
      window.removeEventListener('focus', handleFocus);
    };
  }, [loadRecommendations, loadCatalogAndSpotlight]);

  const genres = ['All', ...Array.from(new Set(allBooks.map((b) => b.genre).filter(Boolean)))];

  const matchesFilter = (book) => {
    if (selectedGenre !== 'All' && book.genre !== selectedGenre) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        (book.title || '').toLowerCase().includes(q) ||
        (book.author || '').toLowerCase().includes(q) ||
        (book.genre || '').toLowerCase().includes(q)
      );
    }
    return true;
  };

  const displayedSpotlight = (spotlightBooks.length > 0 ? spotlightBooks : allBooks)
    .filter(matchesFilter)
    .slice(0, 4);

  const bookMetaMap = new Map(allBooks.map((b) => [String(b.book_id), b]));

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-8">
      <div className="max-w-7xl mx-auto space-y-8">

        {/* Botanical Hero Banner */}
        <section className="botanical-gradient rounded-3xl border border-[#d4e9e2] p-6 md:p-9 relative overflow-hidden shadow-card">
          <BotanicalLeavesCorner className="absolute bottom-0 right-0 w-60 h-40 opacity-90" />

          <div className="relative z-10 max-w-2xl space-y-3">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/80 border border-[#cce3dc] text-[#0f6b63] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                Tailored for <strong>{currentUser?.user_id}</strong> · {currentUser?.preferred_genre} Affinity
              </span>
            </div>

            <h1 className="text-2xl md:text-4xl font-bold text-[#0f2926] tracking-tight leading-tight">
              Discover Rising Stories Matched to Your Reading Pattern
            </h1>

            <p className="text-xs md:text-sm text-[#3b5753] leading-relaxed">
              Ranked fairly using FreshInk&apos;s time-normalized engagement score and K-Means interaction clustering — giving fresh voices equal visibility alongside established titles.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                onClick={() => onNavigate('explore')}
                className="px-5 py-2.5 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold shadow-sm transition-all inline-flex items-center space-x-2"
              >
                <span>Browse All Stories</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => onNavigate('my-library')}
                className="px-5 py-2.5 rounded-xl bg-white hover:bg-[#f4faf8] text-[#0f6b63] border border-[#cce3dc] text-xs font-semibold transition-all"
              >
                Open My Library
              </button>
            </div>
          </div>
        </section>

        {/* SECTION 1 (TOP): Recommended for You — Top 5 Ranked by recommendation_model.pkl */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-[#e6f4f0] border border-[#cce3dc] text-[#0f6b63] text-[11px] font-semibold mb-1.5">
                <Sparkles className="w-3 h-3" />
                <span>Personalized for {currentUser?.user_id}</span>
              </div>
              <h2 className="text-xl md:text-2xl font-bold text-[#0f2926]">
                Recommended for You
              </h2>
              <p className="text-xs text-[#5b7370] mt-0.5">
                Top 5 unseen books ranked by your interaction clusters
                {currentUser?.preferred_genre ? `, preferred genre (${currentUser.preferred_genre}),` : ''} and model engagement score
              </p>
            </div>

            <div className="flex items-center space-x-3">
              <button
                type="button"
                onClick={loadRecommendations}
                disabled={recsLoading}
                className="text-xs font-semibold text-[#5b7370] hover:text-[#0f6b63] inline-flex items-center space-x-1 disabled:opacity-50"
                title="Refresh recommendations"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${recsLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
              <button
                onClick={() => onNavigate('explore')}
                className="text-xs font-semibold text-[#0f6b63] hover:underline inline-flex items-center space-x-1"
              >
                <span>See all stories</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Loading State */}
          {recsLoading && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {[1, 2, 3, 4, 5].map((n) => (
                <div
                  key={n}
                  className="bg-white rounded-2xl border border-[#dcebe6] p-3 shadow-card animate-pulse space-y-3"
                >
                  <div className="aspect-[3/4] w-full rounded-xl bg-[#e6f4f0]" />
                  <div className="h-3 w-16 bg-[#e6f4f0] rounded" />
                  <div className="h-4 w-3/4 bg-[#eef7f4] rounded" />
                  <div className="h-3 w-1/2 bg-[#eef7f4] rounded" />
                </div>
              ))}
            </div>
          )}

          {/* Error State (No mock data fallback) */}
          {!recsLoading && recsError && (
            <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center space-x-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{recsError}</span>
              </div>
              <button
                onClick={loadRecommendations}
                className="px-4 py-1.5 rounded-xl bg-white border border-rose-200 hover:bg-rose-100 text-rose-700 font-semibold self-start sm:self-auto"
              >
                Retry
              </button>
            </div>
          )}

          {/* Empty State */}
          {!recsLoading && !recsError && recommendedBooks.length === 0 && (
            <div className="p-8 bg-white rounded-2xl border border-dashed border-[#cce3dc] text-center space-y-2">
              <BookOpen className="w-7 h-7 text-[#0f6b63] mx-auto opacity-60" />
              <div className="text-sm font-bold text-[#0f2926]">No new recommendations right now</div>
              <p className="text-xs text-[#5b7370]">
                You have interacted with every story currently in the catalog. Explore the library or check back as new stories are published.
              </p>
              <button
                onClick={() => onNavigate('explore')}
                className="mt-1 px-4 py-2 rounded-xl bg-[#e6f4f0] text-[#0f6b63] text-xs font-semibold hover:bg-[#d7ede7]"
              >
                Browse All Stories
              </button>
            </div>
          )}

          {/* Ranked 1 to 5 Cards */}
          {!recsLoading && !recsError && recommendedBooks.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {recommendedBooks.slice(0, 5).map((book, idx) => {
                const rankNumber = book.rank || idx + 1;
                const enriched = bookMetaMap.get(String(book.book_id)) || book;
                const avgRating = enriched.average_rating || 0;
                const scoreVal = Number(book.engagement_score ?? 0).toFixed(3);

                return (
                  <div
                    key={book.book_id}
                    onClick={() => onSelectBook(book.book_id)}
                    className="group cursor-pointer bg-white rounded-2xl border border-[#dcebe6] hover:border-[#0f6b63]/50 p-3 shadow-card hover:shadow-soft transition-all flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-[3/4] w-full rounded-xl overflow-hidden bg-[#eef7f4] mb-3">
                        <img
                          src={book.cover_image}
                          alt={book.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        {/* Rank Badge 1..5 */}
                        <div className="absolute top-2 left-2 w-7 h-7 rounded-full bg-[#0f6b63] text-white text-xs font-extrabold flex items-center justify-center shadow-md ring-2 ring-white">
                          #{rankNumber}
                        </div>
                        {/* Model Engagement Score */}
                        <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/90 backdrop-blur-sm text-[#0f2926] text-[10px] font-bold shadow-sm">
                          {scoreVal}
                        </div>
                      </div>

                      <div className="flex items-center space-x-1.5 mb-1.5 flex-wrap gap-y-1">
                        <span
                          className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                            book.genre_match
                              ? 'bg-[#0f6b63] text-white'
                              : 'bg-[#eef7f4] text-[#0f6b63]'
                          }`}
                        >
                          {book.genre}
                        </span>
                        {book.genre_match && (
                          <span className="text-[10px] font-semibold text-[#0f6b63]">
                            ★ Preferred
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm font-bold text-[#0f2926] line-clamp-1 group-hover:text-[#0f6b63] transition-colors">
                        {book.title}
                      </h3>
                      <p className="text-[11px] text-[#5b7370] line-clamp-1">by {book.author}</p>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-[#eef5f2] flex items-center justify-between text-[11px]">
                      <span className="flex items-center space-x-1 text-[#0f2926] font-semibold">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        <span>{avgRating > 0 ? `${avgRating}/10` : 'Unrated'}</span>
                      </span>
                      <span className="text-[#5b7370] flex items-center space-x-1">
                        <Heart className="w-3 h-3 text-rose-400" />
                        <span>{enriched.likes_count ?? book.likes_count ?? 0}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>





        {catalogLoading && (
          <div className="p-4 rounded-2xl bg-white border border-[#dcebe6] text-xs text-[#5b7370] flex items-center space-x-2">
            <Sparkles className="w-4 h-4 animate-spin text-[#0f6b63]" />
            <span>Loading Fair Spotlight rankings from MongoDB...</span>
          </div>
        )}

        {catalogError && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
            <span>{catalogError}</span>
            <button onClick={loadCatalogAndSpotlight} className="font-semibold underline">Retry</button>
          </div>
        )}


      </div>
    </div>
  );
}
