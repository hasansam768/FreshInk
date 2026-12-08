import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Eye,
  Heart,
  BookOpen,
  Star,
  MessageSquare,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { api } from '../services/api';

export default function WriterAnalytics({
  currentUser,
  selectedBookId: propBookId = 'all',
  onSelectBook,
}) {
  const { bookId: paramBookId } = useParams();
  const selectedBookId = paramBookId || propBookId || 'all';
  const [analytics, setAnalytics] = useState(null);
  const [books, setBooks] = useState([]);
  const [bookDetail, setBookDetail] = useState(null);
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (currentUser?.user_id) {
      loadData();
    }
  }, [selectedBookId, currentUser?.user_id]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [analyticsRes, booksRes, detailRes] = await Promise.all([
        api.getWriterAnalytics('30d', currentUser?.user_id),
        api.getBooks({ limit: 100, author_id: currentUser?.user_id }),
        selectedBookId && selectedBookId !== 'all' ? api.getBookById(selectedBookId) : Promise.resolve(null),
      ]);
      if (analyticsRes?.success) setAnalytics(analyticsRes);
      if (booksRes?.success) setBooks(booksRes.data || []);
      if (detailRes?.success) {
        setBookDetail(detailRes.data);
      } else {
        setBookDetail(null);
      }
    } catch (e) {
      console.error('Error loading WriterAnalytics:', e);
    } finally {
      setLoading(false);
    }
  };

  // Build SVG chart series strictly from backend trendData or book comparison
  const rawTrend = analytics?.trendData || [];
  const chartPoints = rawTrend.length > 0 ? rawTrend : books.map((b) => ({
    label: b.title,
    views: b.views_count || 0,
    reads: b.reads_count || 0,
    likes: b.likes_count || 0,
  }));

  const maxVal = Math.max(
    1,
    ...chartPoints.flatMap((p) => [p.views || 0, p.reads || 0, p.likes || 0])
  );

  const width = 640;
  const height = 210;
  const padX = 28;
  const padY = 20;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  const getCoord = (idx, value) => {
    const x =
      chartPoints.length <= 1
        ? padX + innerW / 2
        : padX + (idx / (chartPoints.length - 1)) * innerW;
    const y = padY + innerH - (value / maxVal) * innerH;
    return { x, y };
  };

  const buildPath = (key) =>
    chartPoints
      .map((pt, i) => {
        const { x, y } = getCoord(i, pt[key] || 0);
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');

  const summary = bookDetail
    ? {
        title: bookDetail.title,
        subtitle: `${bookDetail.genre} · ${bookDetail.cluster_name || 'Clustered'}`,
        views: bookDetail.views_count || 0,
        reads: bookDetail.reads_count || 0,
        likes: bookDetail.likes_count || 0,
        rating: bookDetail.average_rating > 0 ? `${bookDetail.average_rating}/10` : '—',
        comments: bookDetail.comments?.length || 0,
        score: Number(bookDetail.engagement_score || 0).toFixed(4),
      }
    : {
        title: 'All Platform Stories',
        subtitle: `Aggregated across ${analytics?.metrics?.totalBooks ?? books.length} books in MongoDB`,
        views: analytics?.metrics?.totalViews ?? 0,
        reads: analytics?.metrics?.totalReads ?? 0,
        likes: analytics?.metrics?.totalLikes ?? 0,
        rating: analytics?.metrics?.avgRating > 0 ? `${analytics.metrics.avgRating}/10` : '—',
        comments: analytics?.metrics?.totalComments ?? 0,
        score: Number(analytics?.metrics?.normalizedEngagementScore || 0).toFixed(4),
      };

  const dropOffRates = analytics?.dropOffRates || [];

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header + Story Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0f2926]">Engagement Analytics</h1>
            <p className="text-xs text-[#5b7370] mt-0.5">
              {summary.title} — {summary.subtitle}
            </p>
          </div>

          <select
            value={selectedBookId}
            onChange={(e) => onSelectBook(e.target.value)}
            className="px-4 py-2 rounded-xl bg-white border border-[#dcebe6] text-xs font-semibold text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
          >
            <option value="all">All Catalog Stories</option>
            {books.map((b) => (
              <option key={b.book_id} value={b.book_id}>
                {b.title} ({b.genre})
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="p-6 bg-white rounded-2xl border border-[#dcebe6] text-xs text-[#5b7370] flex items-center space-x-2">
            <Sparkles className="w-4 h-4 animate-spin text-[#0f6b63]" />
            <span>Computing live engagement trends from MongoDB...</span>
          </div>
        ) : (
          <>
            {/* Engagement Summary Strip (Matches Reference UI) */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
              <div className="bg-white rounded-2xl border border-[#dcebe6] p-4 shadow-card">
                <div className="flex items-center space-x-1.5 text-[11px] text-[#5b7370]">
                  <Eye className="w-3.5 h-3.5 text-[#0d9488]" />
                  <span>Views</span>
                </div>
                <div className="text-xl font-bold text-[#0f2926] mt-1">{summary.views}</div>
              </div>

              <div className="bg-white rounded-2xl border border-[#dcebe6] p-4 shadow-card">
                <div className="flex items-center space-x-1.5 text-[11px] text-[#5b7370]">
                  <BookOpen className="w-3.5 h-3.5 text-[#0f6b63]" />
                  <span>Reads</span>
                </div>
                <div className="text-xl font-bold text-[#0f2926] mt-1">{summary.reads}</div>
              </div>

              <div className="bg-white rounded-2xl border border-[#dcebe6] p-4 shadow-card">
                <div className="flex items-center space-x-1.5 text-[11px] text-[#5b7370]">
                  <Heart className="w-3.5 h-3.5 text-rose-500" />
                  <span>Likes</span>
                </div>
                <div className="text-xl font-bold text-[#0f2926] mt-1">{summary.likes}</div>
              </div>

              <div className="bg-white rounded-2xl border border-[#dcebe6] p-4 shadow-card">
                <div className="flex items-center space-x-1.5 text-[11px] text-[#5b7370]">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>Avg Rating</span>
                </div>
                <div className="text-xl font-bold text-[#0f2926] mt-1">{summary.rating}</div>
              </div>

              <div className="bg-[#e6f4f0] rounded-2xl border border-[#b9dfd4] p-4 shadow-card">
                <div className="flex items-center space-x-1.5 text-[11px] font-semibold text-[#0f6b63]">
                  <TrendingUp className="w-3.5 h-3.5" />
                  <span>Fair Score</span>
                </div>
                <div className="text-xl font-bold text-[#0f2926] mt-1">{summary.score}</div>
              </div>
            </div>

            {/* Engagement Trend Chart */}
            <div className="bg-white rounded-3xl border border-[#dcebe6] p-6 shadow-card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#0f2926]">
                    Engagement Trend (Views · Reads · Likes)
                  </h2>
                  <p className="text-xs text-[#5b7370]">
                    Generated from real interaction timestamps and catalog metrics in MongoDB
                  </p>
                </div>

                <div className="flex items-center space-x-4 text-xs font-medium text-[#5b7370]">
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0d9488]" />
                    <span>Views</span>
                  </span>
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#0f6b63]" />
                    <span>Reads</span>
                  </span>
                  <span className="flex items-center space-x-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                    <span>Likes</span>
                  </span>
                </div>
              </div>

              {chartPoints.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#5b7370]">
                  No interaction time-series data available yet.
                </div>
              ) : (
                <div className="relative">
                  <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-56 overflow-visible">
                    {[0.25, 0.5, 0.75, 1].map((frac, i) => {
                      const y = padY + innerH * (1 - frac);
                      return (
                        <g key={i}>
                          <line
                            x1={padX}
                            y1={y}
                            x2={width - padX}
                            y2={y}
                            stroke="#e5f0ec"
                            strokeDasharray="4 4"
                          />
                          <text x={0} y={y + 3} fontSize="10" fill="#7f9692">
                            {Math.round(maxVal * frac)}
                          </text>
                        </g>
                      );
                    })}

                    <path d={buildPath('views')} fill="none" stroke="#0d9488" strokeWidth="2.5" />
                    <path d={buildPath('reads')} fill="none" stroke="#0f6b63" strokeWidth="2.5" />
                    <path d={buildPath('likes')} fill="none" stroke="#f43f5e" strokeWidth="2" />

                    {chartPoints.map((pt, i) => {
                      const pv = getCoord(i, pt.views || 0);
                      const pr = getCoord(i, pt.reads || 0);
                      const pl = getCoord(i, pt.likes || 0);
                      return (
                        <g
                          key={i}
                          onMouseEnter={() => setHoveredIdx(i)}
                          onMouseLeave={() => setHoveredIdx(null)}
                          className="cursor-pointer"
                        >
                          <circle cx={pv.x} cy={pv.y} r={hoveredIdx === i ? 5 : 3.5} fill="#0d9488" />
                          <circle cx={pr.x} cy={pr.y} r={hoveredIdx === i ? 5 : 3.5} fill="#0f6b63" />
                          <circle cx={pl.x} cy={pl.y} r={hoveredIdx === i ? 4.5 : 3} fill="#f43f5e" />
                        </g>
                      );
                    })}
                  </svg>

                  {/* X-Axis Labels */}
                  <div className="flex justify-between text-[10px] text-[#5b7370] px-4 pt-1 overflow-hidden">
                    {chartPoints.map((pt, i) => (
                      <span key={i} className="truncate max-w-[80px] text-center">
                        {pt.label}
                      </span>
                    ))}
                  </div>

                  {hoveredIdx !== null && chartPoints[hoveredIdx] && (
                    <div className="mt-3 p-3 rounded-xl bg-[#f4faf8] border border-[#dcebe6] text-xs flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-[#0f2926]">{chartPoints[hoveredIdx].label}</span>
                      <div className="flex items-center space-x-4">
                        <span className="text-[#0d9488] font-semibold">Views: {chartPoints[hoveredIdx].views}</span>
                        <span className="text-[#0f6b63] font-semibold">Reads: {chartPoints[hoveredIdx].reads}</span>
                        <span className="text-rose-600 font-semibold">Likes: {chartPoints[hoveredIdx].likes}</span>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom 2 Columns: Chapter Coverage & Fair Ranking Comparison */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white rounded-3xl border border-[#dcebe6] p-6 shadow-card space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0f2926]">Chapter Depth Across Catalog</h3>
                  <p className="text-xs text-[#5b7370]">
                    Percentage of MongoDB books containing each chapter number
                  </p>
                </div>

                {dropOffRates.length === 0 ? (
                  <div className="text-xs text-[#5b7370]">No chapter metrics available.</div>
                ) : (
                  <div className="space-y-3">
                    {dropOffRates.map((ch, idx) => (
                      <div key={idx} className="flex items-center space-x-3 text-xs">
                        <span className="w-20 font-medium text-[#5b7370]">{ch.chapter}</span>
                        <div className="flex-1 h-3 rounded-full bg-[#eef7f4] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#0f6b63] to-[#14b8a6]"
                            style={{ width: `${ch.retention}%` }}
                          />
                        </div>
                        <span className="w-20 text-right font-semibold text-[#0f2926]">
                          {ch.retention}% ({ch.booksCount}b)
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-3xl border border-[#dcebe6] p-6 shadow-card space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-[#0f2926]">Time-Normalized Score Comparison</h3>
                  <p className="text-xs text-[#5b7370]">
                    How stories rank once publish age normalizes raw volume
                  </p>
                </div>

                <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                  {[...books]
                    .sort((a, b) => (b.engagement_score || 0) - (a.engagement_score || 0))
                    .map((b) => (
                      <div
                        key={b.book_id}
                        onClick={() => onSelectBook(b.book_id)}
                        className={`p-2.5 rounded-xl border cursor-pointer flex items-center justify-between text-xs transition-all ${
                          selectedBookId === b.book_id
                            ? 'bg-[#e6f4f0] border-[#0f6b63]'
                            : 'bg-[#f8fcfa] border-[#e3f0ec] hover:bg-[#eef7f4]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#0f2926] truncate">{b.title}</div>
                          <div className="text-[11px] text-[#5b7370]">
                            {b.days_since_published} days old · {b.reads_count} reads · {b.likes_count} likes
                          </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#cce3dc] font-bold text-[#0f6b63] shrink-0">
                          {Number(b.engagement_score || 0).toFixed(4)}
                        </span>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
