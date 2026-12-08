import React, { useState, useEffect } from 'react';
import {
  Eye,
  Heart,
  Star,
  MessageSquare,
  TrendingUp,
  BookOpen,
  Sparkles,
  Plus,
  ArrowRight,
  Lightbulb,
} from 'lucide-react';
import { api } from '../services/api';
import { BotanicalLeavesCorner, formatCount, formatDaysAgo } from '../components/BotanicalDecor';

export default function WriterDashboard({
  currentUser,
  searchQuery = '',
  onNavigate,
  onSelectBookAnalytics,
  onSelectBookReader,
  onOpenPublishModal,
  refreshKey = 0,
}) {
  const [analytics, setAnalytics] = useState(null);
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (currentUser?.user_id) {
      loadDashboardData();
    }
  }, [refreshKey, currentUser?.user_id]);

  const loadDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsRes, booksRes] = await Promise.all([
        api.getWriterAnalytics('30d', currentUser?.user_id),
        api.getBooks({ limit: 50, author_id: currentUser?.user_id }),
      ]);

      if (analyticsRes?.success) {
        setAnalytics(analyticsRes);
      } else {
        setError(analyticsRes?.message || 'Failed to load analytics.');
      }

      if (booksRes?.success) {
        setBooks(booksRes.data || []);
      }
    } catch (err) {
      setError('Could not connect to backend analytics service.');
    } finally {
      setLoading(false);
    }
  };

  const metrics = analytics?.metrics;
  const behaviorPatterns = analytics?.behaviorPatterns || [];
  const actionableInsights = analytics?.actionableInsights || [];

  const filteredBooks = books
    .filter((b) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        (b.title || '').toLowerCase().includes(q) ||
        (b.genre || '').toLowerCase().includes(q) ||
        (b.author || '').toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (b.engagement_score || 0) - (a.engagement_score || 0));

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Top Welcome + Publish CTA */}
        <div className="botanical-gradient rounded-3xl border border-[#d4e9e2] p-6 md:p-7 relative overflow-hidden shadow-card flex flex-col md:flex-row md:items-center justify-between gap-4">
          <BotanicalLeavesCorner className="absolute bottom-0 right-0 w-52 h-32 opacity-75" />

          <div className="relative z-10 space-y-1.5">
            <div className="inline-flex items-center space-x-1.5 px-3 py-0.5 rounded-full bg-white/80 border border-[#cce3dc] text-[#0f6b63] text-[11px] font-semibold">
              <Sparkles className="w-3 h-3" />
              <span>
                {analytics?.modelSource === 'apriori_association_rules.pkl'
                  ? 'Apriori Association Model Active'
                  : 'MongoDB Analytics Active'}
              </span>
            </div>
            <h1 className="text-2xl md:text-3xl font-bold text-[#0f2926]">
              Writer Studio, {currentUser?.user_id}
            </h1>
            <p className="text-xs md:text-sm text-[#3b5753]">
              Monitor story performance, fair time-normalized scores, and reader patterns mined from MongoDB.
            </p>
          </div>

          <div className="relative z-10 flex items-center space-x-3">
            <button
              onClick={onOpenPublishModal}
              className="px-5 py-2.5 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold shadow-sm transition-all inline-flex items-center space-x-2"
            >
              <Plus className="w-4 h-4" />
              <span>Publish New Story</span>
            </button>
          </div>
        </div>

        {loading && (
          <div className="p-4 rounded-2xl bg-white border border-[#dcebe6] text-xs text-[#5b7370] flex items-center space-x-2">
            <Sparkles className="w-4 h-4 animate-spin text-[#0f6b63]" />
            <span>Loading live writer metrics and Apriori rules from database...</span>
          </div>
        )}

        {error && (
          <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center justify-between">
            <span>{error}</span>
            <button onClick={loadDashboardData} className="font-semibold underline">Retry</button>
          </div>
        )}

        {/* 4 KPI Summary Cards (Strictly from MongoDB / Analytics) */}
        {metrics && (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-medium text-[#5b7370]">
                <Eye className="w-4 h-4 text-[#0d9488]" />
                <span>Total Views</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">
                {formatCount(metrics.totalViews)}
              </div>
              <p className="text-[11px] text-[#5b7370] mt-0.5">
                {metrics.totalReads} total reads logged
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-medium text-[#5b7370]">
                <Heart className="w-4 h-4 text-rose-500" />
                <span>Total Likes</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">
                {formatCount(metrics.totalLikes)}
              </div>
              <p className="text-[11px] text-[#5b7370] mt-0.5">
                Across {metrics.totalBooks ?? books.length} catalog stories
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-medium text-[#5b7370]">
                <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                <span>Avg Reader Rating</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">
                {metrics.avgRating > 0 ? `${metrics.avgRating}/10` : '—'}
              </div>
              <p className="text-[11px] text-[#5b7370] mt-0.5">
                {metrics.totalComments ?? 0} reviews posted
              </p>
            </div>

            <div className="bg-[#e6f4f0] rounded-2xl border border-[#b9dfd4] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-semibold text-[#0f6b63]">
                <TrendingUp className="w-4 h-4" />
                <span>Normalized Score</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">
                {Number(metrics.normalizedEngagementScore || 0).toFixed(4)}
              </div>
              <p className="text-[11px] text-[#395551] mt-0.5">
                Time-normalized fairness index
              </p>
            </div>
          </div>
        )}

        {/* Main 2-Column Body: Stories Performance + Apriori Insights Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Stories Catalog Performance */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-[#dcebe6] p-6 shadow-card space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0f2926]">Stories Performance</h2>
                <p className="text-xs text-[#5b7370]">Click any story to view detailed engagement trends</p>
              </div>
              <button
                onClick={() => onNavigate('writer-books')}
                className="text-xs font-semibold text-[#0f6b63] hover:underline inline-flex items-center space-x-1"
              >
                <span>See all</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {filteredBooks.length === 0 && !loading ? (
              <div className="p-8 text-center text-xs text-[#5b7370] bg-[#f7fbfa] rounded-2xl border border-dashed border-[#cce3dc]">
                No stories found matching your filter.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredBooks.slice(0, 5).map((book) => (
                  <div
                    key={book.book_id}
                    onClick={() => onSelectBookAnalytics(book.book_id)}
                    className="group cursor-pointer p-3.5 rounded-2xl bg-[#f8fcfa] hover:bg-[#eef7f4] border border-[#e3f0ec] transition-all flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center space-x-3.5 min-w-0">
                      <img
                        src={book.cover_image}
                        alt={book.title}
                        className="w-12 h-16 rounded-xl object-cover bg-[#e6f4f0] shrink-0"
                      />
                      <div className="min-w-0 space-y-1">
                        <h3 className="text-sm font-bold text-[#0f2926] truncate group-hover:text-[#0f6b63]">
                          {book.title}
                        </h3>
                        <p className="text-[11px] text-[#5b7370]">
                          {book.genre} · Published {formatDaysAgo(book.publish_date, book.days_since_published)}
                        </p>
                        <div className="flex items-center space-x-3 text-[11px] text-[#5b7370]">
                          <span className="flex items-center space-x-1">
                            <Eye className="w-3 h-3 text-[#0d9488]" />
                            <span>{book.views_count ?? 0}</span>
                          </span>
                          <span className="flex items-center space-x-1">
                            <BookOpen className="w-3 h-3 text-[#0f6b63]" />
                            <span>{book.reads_count ?? 0}</span>
                          </span>
                          <span className="flex items-center space-x-1">
                            <Heart className="w-3 h-3 text-rose-500" />
                            <span>{book.likes_count ?? 0}</span>
                          </span>
                          <span className="flex items-center space-x-1">
                            <MessageSquare className="w-3 h-3" />
                            <span>{book.comments_count ?? 0}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      <div className="px-2.5 py-1 rounded-full bg-[#e6f4f0] text-[#0f6b63] text-[11px] font-bold">
                        Score {Number(book.engagement_score ?? 0).toFixed(3)}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectBookReader(book.book_id);
                        }}
                        className="block ml-auto text-[10px] font-semibold text-[#5b7370] hover:text-[#0f6b63] underline"
                      >
                        Preview Reader
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Right: Apriori Behavior Patterns & Quick Insights */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-3xl border border-[#dcebe6] p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0f2926]">Reader Behavior Patterns</h2>
                <button
                  onClick={() => onNavigate('writer-analytics')}
                  className="text-xs font-semibold text-[#0f6b63] hover:underline"
                >
                  Full Analytics →
                </button>
              </div>

              {behaviorPatterns.length === 0 ? (
                <div className="text-xs text-[#5b7370] py-4">
                  No behavior patterns computed yet.
                </div>
              ) : (
                <div className="space-y-4">
                  {behaviorPatterns.map((pat) => (
                    <div key={pat.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#0f2926] pr-2">{pat.description}</span>
                        <span className="font-bold text-[#0f6b63] shrink-0">{pat.percentage}%</span>
                      </div>
                      <div className="w-full h-2.5 rounded-full bg-[#eef7f4] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#0f6b63] to-[#14b8a6] transition-all duration-700"
                          style={{ width: `${Math.min(100, pat.percentage)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-[#dcebe6] p-6 shadow-card space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-[#0f2926] flex items-center space-x-2">
                  <Lightbulb className="w-4 h-4 text-[#0f6b63]" />
                  <span>Actionable Insights</span>
                </h2>
                <button
                  onClick={() => onNavigate('writer-insights')}
                  className="text-xs font-semibold text-[#0f6b63] hover:underline"
                >
                  All Rules →
                </button>
              </div>

              {actionableInsights.length === 0 ? (
                <div className="text-xs text-[#5b7370]">No Apriori insights available.</div>
              ) : (
                <div className="space-y-2.5">
                  {actionableInsights.slice(0, 3).map((ins, i) => (
                    <div
                      key={i}
                      className="p-3.5 rounded-2xl bg-[#f4faf8] border border-[#dcebe6] text-xs text-[#0f2926] leading-relaxed"
                    >
                      {String(ins).replace(/^"|"$/g, '')}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
