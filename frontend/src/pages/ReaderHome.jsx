import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  ArrowRight,
  Star,
  Clock,
  Eye,
  Heart,
  BookOpen,
} from 'lucide-react';
import { api } from '../services/api';
import { BotanicalLeavesCorner, formatDaysAgo } from '../components/BotanicalDecor';

export default function ReaderHome({
  currentUser,
  searchQuery = '',
  onSelectBook,
  onNavigate,
}) {
  const [personalizedBooks, setPersonalizedBooks] = useState([]);
  const [spotlightBooks, setSpotlightBooks] = useState([]);
  const [allBooks, setAllBooks] = useState([]);
  const [clusters, setClusters] = useState([]);
  const [activeClusterId, setActiveClusterId] = useState(0);
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadData();
  }, [currentUser?.user_id]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const activeUserId = currentUser?.user_id;
      const [recsRes, spotlightRes, booksRes] = await Promise.all([
        api.getPersonalizedRecommendations(activeUserId),
        api.getFairSpotlight(8),
        api.getBooks({ limit: 50 }),
      ]);

      const fetchedAllBooks = booksRes?.success && Array.isArray(booksRes.data) ? booksRes.data : [];
      setAllBooks(fetchedAllBooks);

      if (recsRes?.success) {
        setPersonalizedBooks(recsRes.data || []);
        setClusters(recsRes.clusters || []);
        if (recsRes.activeClusterId !== undefined) {
          setActiveClusterId(recsRes.activeClusterId);
        }
      }

      if (spotlightRes?.success) {
        setSpotlightBooks(spotlightRes.data || []);
      }
    } catch (err) {
      console.error('Error loading ReaderHome:', err);
      setError('Could not load stories from MongoDB.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectCluster = async (clusterId) => {
    setActiveClusterId(clusterId);
    const filtered = allBooks.filter((b) => b.cluster_id === clusterId);
    if (filtered.length > 0) {
      setPersonalizedBooks(filtered);
    } else {
      try {
        const res = await api.getModelRecommendations(clusterId, 6);
        if (res?.success && Array.isArray(res.data)) {
          setPersonalizedBooks(res.data);
        }
      } catch (e) {
        console.warn('Could not load cluster recommendations:', e);
      }
    }
  };

  // Derive genres strictly from DB books
  const genres = ['All', ...Array.from(new Set(allBooks.map((b) => b.genre).filter(Boolean)))];

  // Apply search + genre filters without inventing data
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

  const baseRecommended =
    selectedGenre === 'All' && !searchQuery.trim()
      ? personalizedBooks.length > 0
        ? personalizedBooks
        : allBooks
      : allBooks;

  const displayedRecommended = baseRecommended.filter(matchesFilter).slice(0, 5);
  const displayedSpotlight = (spotlightBooks.length > 0 ? spotlightBooks : allBooks)
    .filter(matchesFilter)
    .slice(0, 4);

  const bookMetaMap = new Map(allBooks.map((b) => [b.book_id, b]));

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Botanical Hero Banner (Matches Uploaded Reference) */}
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

        {/* Genre Chips Row (Dynamically derived from MongoDB books) */}
        {genres.length > 1 && (
          <div className="flex items-center space-x-2 overflow-x-auto pb-1">
            {genres.map((genre) => {
              const active = selectedGenre === genre;
              return (
                <button
                  key={genre}
                  onClick={() => setSelectedGenre(genre)}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-[#0f6b63] text-white shadow-sm'
                      : 'bg-white text-[#5b7370] border border-[#dcebe6] hover:border-[#0f6b63]/40 hover:text-[#0f2926]'
                  }`}
                >
                  {genre}
                </button>
              );
            })}
          </div>
        )}

        {loading && (
          <div className="p-4 rounded-2xl bg-white border border-[#dcebe6] text-xs text-[#5b7370] flex items-center space-x-2">
            <Sparkles className="w-4 h-4 animate-spin text-[#0f6b63]" />
            <span>Loading K-Means cluster recommendations and fair rankings from MongoDB...</span>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadData} className="font-semibold underline">Retry</button>
          </div>
        )}

        {/* SECTION 1: Recommended For You (K-Means Cluster Affinity) */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg md:text-xl font-bold text-[#0f2926]">
                Cluster-Matched Recommendations
              </h2>
              <p className="text-xs text-[#5b7370] mt-0.5">
                Stories grouped by K-Means reader engagement affinity
              </p>
            </div>

            <button
              onClick={() => onNavigate('explore')}
              className="text-xs font-semibold text-[#0f6b63] hover:underline inline-flex items-center space-x-1"
            >
              <span>See all stories</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Cluster Tabs from MongoDB Analytics */}
          {clusters.length > 0 && selectedGenre === 'All' && !searchQuery.trim() && (
            <div className="flex items-center space-x-2 flex-wrap gap-y-2">
              {clusters.map((c) => {
                const isActive = activeClusterId === c.id;
                return (
                  <button
                    key={c.id}
                    onClick={() => handleSelectCluster(c.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-[#e5f4ef] text-[#0f6b63] border border-[#8bcbb9]'
                        : 'bg-white text-[#5b7370] border border-[#dcebe6] hover:text-[#0f2926]'
                    }`}
                  >
                    {c.name} ({c.count})
                  </button>
                );
              })}
            </div>
          )}

          {displayedRecommended.length === 0 && !loading ? (
            <div className="p-8 bg-white rounded-2xl border border-[#dcebe6] text-center text-xs text-[#5b7370]">
              No matching stories found in this cluster or filter.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
              {displayedRecommended.map((book) => {
                const enriched = bookMetaMap.get(book.book_id) || book;
                const avgRating = enriched.average_rating || 0;
                const scoreVal = Number(book.engagement_score ?? enriched.engagement_score ?? 0).toFixed(3);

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
                        <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-[#0f6b63]/90 backdrop-blur-sm text-white text-[10px] font-bold shadow-sm">
                          {scoreVal}
                        </div>
                      </div>

                      <span className="inline-block px-2 py-0.5 rounded-md bg-[#eef7f4] text-[#0f6b63] text-[10px] font-semibold mb-1.5">
                        {book.genre}
                      </span>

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
                        <span>{enriched.likes_count ?? 0}</span>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* SECTION 2: Fair Spotlight: Time-Normalized Ranking */}
        <section className="space-y-4 pt-4 border-t border-[#dcebe6]">
          <div className="flex items-end justify-between">
            <div>
              <h2 className="text-lg md:text-xl font-bold text-[#0f2926]">
                Fair Spotlight: Rising Stories
              </h2>
              <p className="text-xs text-[#5b7370] mt-0.5">
                Normalized by story age so newly published work competes fairly
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {displayedSpotlight.map((book) => {
              const enriched = bookMetaMap.get(book.book_id) || book;
              return (
                <div
                  key={book.book_id}
                  onClick={() => onSelectBook(book.book_id)}
                  className="group cursor-pointer bg-white rounded-2xl border border-[#dcebe6] hover:border-[#0f6b63]/50 p-3.5 shadow-card hover:shadow-soft transition-all flex space-x-3.5"
                >
                  <div className="w-20 aspect-[3/4] rounded-xl overflow-hidden bg-[#eef7f4] shrink-0">
                    <img
                      src={book.cover_image}
                      alt={book.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-[#eef7f4] text-[#0f6b63] text-[10px] font-semibold">
                          <Clock className="w-2.5 h-2.5" />
                          <span>{formatDaysAgo(book.publish_date, book.days_since_published)}</span>
                        </span>
                        <span className="text-[10px] font-semibold text-[#5b7370]">{book.genre}</span>
                      </div>

                      <h3 className="text-xs font-bold text-[#0f2926] line-clamp-1 group-hover:text-[#0f6b63]">
                        {book.title}
                      </h3>
                      <p className="text-[11px] text-[#5b7370] truncate">by {book.author}</p>
                    </div>

                    <div className="pt-2 border-t border-[#eef5f2] flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#0f6b63]">
                        Score {Number(book.engagement_score ?? 0).toFixed(3)}
                      </span>
                      <div className="flex items-center space-x-2 text-[#5b7370]">
                        <span className="flex items-center space-x-0.5">
                          <BookOpen className="w-3 h-3" />
                          <span>{enriched.reads_count ?? 0}</span>
                        </span>
                        <span className="flex items-center space-x-0.5">
                          <Eye className="w-3 h-3" />
                          <span>{enriched.views_count ?? 0}</span>
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
