import React, { useState, useEffect } from 'react';
import {
  User,
  BookOpen,
  Heart,
  Star,
  MessageSquare,
  Calendar,
  Sparkles,
  Save,
  CheckCircle2,
  LogOut,
  ArrowRightLeft,
  PenTool,
  Eye,
  TrendingUp,
} from 'lucide-react';
import { api } from '../services/api';
import { BotanicalLeavesCorner, formatCount } from '../components/BotanicalDecor';

export default function ProfilePage({
  currentUser,
  appMode,
  onSwitchMode,
  onUserUpdated,
  onSignOut,
  onSelectBook,
  onNavigate,
}) {
  const [userDetails, setUserDetails] = useState(currentUser);
  const [interactions, setInteractions] = useState([]);
  const [books, setBooks] = useState([]);
  const [writerStats, setWriterStats] = useState(null);
  const [clusterInfo, setClusterInfo] = useState(null);
  const [loading, setLoading] = useState(true);

  // Editable preferences form
  const [age, setAge] = useState(currentUser?.age || 25);
  const [readingFrequency, setReadingFrequency] = useState(currentUser?.reading_frequency || 'daily');
  const [preferredGenre, setPreferredGenre] = useState(currentUser?.preferred_genre || 'Fantasy');
  const [saving, setSaving] = useState(false);
  const [saveNotice, setSaveNotice] = useState(null);

  useEffect(() => {
    if (currentUser?.user_id) {
      loadProfileData();
    }
  }, [currentUser?.user_id, appMode]);

  const loadProfileData = async () => {
    setLoading(true);
    try {
      const [userRes, interRes, booksRes, recsRes, analyticsRes] = await Promise.all([
        api.getUserById(currentUser.user_id),
        api.getUserInteractions(currentUser.user_id),
        api.getBooks(appMode === 'writer' ? { limit: 50, author_id: currentUser.user_id } : { limit: 50 }),
        api.getPersonalizedRecommendations(currentUser.user_id),
        appMode === 'writer' ? api.getWriterAnalytics('30d', currentUser.user_id) : Promise.resolve(null),
      ]);

      if (userRes?.success && userRes.data) {
        setUserDetails(userRes.data);
        setAge(userRes.data.age);
        setReadingFrequency(userRes.data.reading_frequency);
        setPreferredGenre(userRes.data.preferred_genre);
      }
      if (interRes?.success) {
        setInteractions(interRes.data || []);
      }
      if (booksRes?.success) {
        setBooks(booksRes.data || []);
      }
      if (recsRes?.success) {
        const activeCluster = (recsRes.clusters || []).find((c) => c.id === recsRes.activeClusterId);
        setClusterInfo(activeCluster || { id: recsRes.activeClusterId, name: `Cluster ${(recsRes.activeClusterId ?? 0) + 1}` });
      }
      if (analyticsRes?.success) {
        setWriterStats(analyticsRes);
      }
    } catch (err) {
      console.error('Failed to load profile data:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveNotice(null);
    try {
      const res = await api.updateUserProfile(currentUser.user_id, {
        age: Number(age),
        reading_frequency: readingFrequency,
        preferred_genre: preferredGenre,
      });
      if (res?.success && res.user) {
        setUserDetails(res.user);
        onUserUpdated(res.user);
        setSaveNotice({ type: 'success', text: 'Profile preferences saved to MongoDB.' });
        setTimeout(() => setSaveNotice(null), 3500);
      } else {
        setSaveNotice({ type: 'error', text: res?.message || 'Failed to update profile.' });
      }
    } catch (err) {
      setSaveNotice({ type: 'error', text: 'Network error saving preferences.' });
    } finally {
      setSaving(false);
    }
  };

  // Derive reader statistics strictly from MongoDB interactions event log
  const bookMap = new Map(books.map((b) => [b.book_id, b]));
  const perBookMap = new Map();
  for (const evt of interactions) {
    if (!perBookMap.has(evt.book_id)) {
      perBookMap.set(evt.book_id, []);
    }
    perBookMap.get(evt.book_id).push(evt);
  }

  let activeLikesCount = 0;
  let booksReadCount = 0;
  const userRatings = [];
  let commentsCount = 0;

  for (const evt of interactions) {
    if (evt.comment && evt.comment.trim() !== '') commentsCount++;
  }

  for (const evts of perBookMap.values()) {
    const likeEvt = evts.find((e) => e.interaction_type === 'like' || e.interaction_type === 'unlike');
    if (likeEvt && likeEvt.interaction_type === 'like') activeLikesCount++;
    if (evts.some((e) => ['read', 'like', 'rate'].includes(e.interaction_type))) booksReadCount++;
    const ratingEvt = evts.find((e) => e.rating !== null && e.rating !== undefined);
    if (ratingEvt) userRatings.push(Number(ratingEvt.rating));
  }

  const avgUserRating =
    userRatings.length > 0
      ? (userRatings.reduce((s, r) => s + r, 0) / userRatings.length).toFixed(1)
      : '—';

  const genresFromDb = Array.from(
    new Set(['Fantasy', 'Romance', 'Sci-Fi', 'Mystery', 'Non-Fiction', ...books.map((b) => b.genre).filter(Boolean)])
  );

  const initials = currentUser?.user_id ? currentUser.user_id.replace('user_', 'U') : 'U';

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8 space-y-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Profile Banner */}
        <div className="bg-white rounded-3xl border border-[#dcebe6] p-6 md:p-8 shadow-card relative overflow-hidden">
          <BotanicalLeavesCorner className="absolute bottom-0 right-0 w-48 h-32 opacity-75" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center space-x-5">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#0f6b63] to-[#14b8a6] text-white flex items-center justify-center text-2xl font-bold shadow-sm shrink-0">
                {initials}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center space-x-2.5 flex-wrap gap-y-1">
                  <h1 className="text-2xl font-bold text-[#0f2926]">
                    {userDetails?.user_id}
                  </h1>
                  <span className="px-3 py-0.5 rounded-full text-xs font-semibold bg-[#e6f4f0] text-[#0f6b63] border border-[#cce3dc]">
                    {appMode === 'writer' ? 'Writer Studio Profile' : 'Reader Profile'}
                  </span>
                  {clusterInfo && (
                    <span className="px-3 py-0.5 rounded-full text-xs font-medium bg-[#f4faf8] text-[#395551] border border-[#dcebe6]">
                      {clusterInfo.name}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#5b7370]">
                  <span className="flex items-center space-x-1">
                    <User className="w-3.5 h-3.5 text-[#0f6b63]" />
                    <span>Age {userDetails?.age}</span>
                  </span>
                  <span>·</span>
                  <span>
                    Reads <strong className="text-[#0f2926] capitalize">{userDetails?.reading_frequency}</strong>
                  </span>
                  <span>·</span>
                  <span>
                    Favorite Genre: <strong className="text-[#0f6b63]">{userDetails?.preferred_genre}</strong>
                  </span>
                  {userDetails?.created_at && (
                    <>
                      <span>·</span>
                      <span className="flex items-center space-x-1">
                        <Calendar className="w-3.5 h-3.5 text-[#0f6b63]" />
                        <span>Joined {new Date(userDetails.created_at).toLocaleDateString()}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={onSwitchMode}
                className="px-4 py-2.5 rounded-xl bg-[#e6f4f0] hover:bg-[#d7ede7] text-[#0f6b63] text-xs font-semibold border border-[#cce3dc] transition-all flex items-center space-x-2"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Switch to {appMode === 'reader' ? 'Writer' : 'Reader'} Profile</span>
              </button>

              <button
                onClick={onSignOut}
                className="px-4 py-2.5 rounded-xl bg-white hover:bg-rose-50 text-[#5b7370] hover:text-rose-600 text-xs font-semibold border border-[#dcebe6] hover:border-rose-200 transition-all flex items-center space-x-2"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mode-Specific Metrics Row */}
        {loading ? (
          <div className="bg-white rounded-2xl border border-[#dcebe6] p-6 text-xs text-[#5b7370] flex items-center space-x-2">
            <Sparkles className="w-4 h-4 animate-spin text-[#0f6b63]" />
            <span>Loading live profile metrics from MongoDB...</span>
          </div>
        ) : appMode === 'reader' ? (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-medium text-[#5b7370]">
                <BookOpen className="w-4 h-4 text-[#0f6b63]" />
                <span>Stories Read</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">{booksReadCount}</div>
              <p className="text-[11px] text-[#5b7370] mt-0.5">Unique titles explored</p>
            </div>

            <div className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-medium text-[#5b7370]">
                <Heart className="w-4 h-4 text-rose-500" />
                <span>Active Likes</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">{activeLikesCount}</div>
              <p className="text-[11px] text-[#5b7370] mt-0.5">Stories currently liked</p>
            </div>

            <div className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-medium text-[#5b7370]">
                <Star className="w-4 h-4 text-amber-500" />
                <span>Average Rating Given</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">
                {avgUserRating === '—' ? '—' : `${avgUserRating}/10`}
              </div>
              <p className="text-[11px] text-[#5b7370] mt-0.5">{userRatings.length} stories rated</p>
            </div>

            <div className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-medium text-[#5b7370]">
                <MessageSquare className="w-4 h-4 text-[#0d9488]" />
                <span>Reviews & Events</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">{interactions.length}</div>
              <p className="text-[11px] text-[#5b7370] mt-0.5">{commentsCount} comments posted</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-medium text-[#5b7370]">
                <PenTool className="w-4 h-4 text-[#0f6b63]" />
                <span>Catalog Stories</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">
                {writerStats?.metrics?.totalBooks ?? books.length}
              </div>
              <p className="text-[11px] text-[#5b7370] mt-0.5">Active stories in MongoDB</p>
            </div>

            <div className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-medium text-[#5b7370]">
                <Eye className="w-4 h-4 text-[#0d9488]" />
                <span>Platform Views</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">
                {formatCount(writerStats?.metrics?.totalViews ?? 0)}
              </div>
              <p className="text-[11px] text-[#5b7370] mt-0.5">Across all published chapters</p>
            </div>

            <div className="bg-white rounded-2xl border border-[#dcebe6] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-medium text-[#5b7370]">
                <Heart className="w-4 h-4 text-rose-500" />
                <span>Total Reader Likes</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">
                {formatCount(writerStats?.metrics?.totalLikes ?? 0)}
              </div>
              <p className="text-[11px] text-[#5b7370] mt-0.5">
                {writerStats?.metrics?.totalComments ?? 0} total comments
              </p>
            </div>

            <div className="bg-[#e6f4f0] rounded-2xl border border-[#b9dfd4] p-5 shadow-card">
              <div className="flex items-center space-x-2 text-xs font-semibold text-[#0f6b63]">
                <TrendingUp className="w-4 h-4" />
                <span>Avg Fair Score</span>
              </div>
              <div className="text-2xl font-bold text-[#0f2926] mt-2">
                {Number(writerStats?.metrics?.normalizedEngagementScore || 0).toFixed(3)}
              </div>
              <p className="text-[11px] text-[#395551] mt-0.5">Time-normalized ranking</p>
            </div>
          </div>
        )}

        {/* Two-Column Body: Preferences Form + Activity / Writer Highlights */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Editable Profile Preferences */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#dcebe6] p-6 shadow-card space-y-5">
            <div>
              <h2 className="text-base font-bold text-[#0f2926]">
                {appMode === 'writer' ? 'Creator & Reader Settings' : 'Reading Profile & Preferences'}
              </h2>
              <p className="text-xs text-[#5b7370] mt-0.5">
                Stored in MongoDB and used for K-Means story clustering.
              </p>
            </div>

            {saveNotice && (
              <div
                className={`p-3 rounded-xl text-xs flex items-center space-x-2 ${
                  saveNotice.type === 'success'
                    ? 'bg-[#e6f4f0] text-[#0f6b63] border border-[#b9dfd4]'
                    : 'bg-rose-50 text-rose-700 border border-rose-200'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{saveNotice.text}</span>
              </div>
            )}

            <form onSubmit={handleSavePreferences} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0f2926] mb-1.5">User ID</label>
                <input
                  type="text"
                  value={currentUser?.user_id || ''}
                  disabled
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f4faf8] border border-[#dcebe6] text-xs text-[#5b7370] cursor-not-allowed"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#0f2926] mb-1.5">Age</label>
                  <input
                    type="number"
                    min="13"
                    max="100"
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#f9fcfb] border border-[#d5e7e1] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#0f2926] mb-1.5">
                    Reading Frequency
                  </label>
                  <select
                    value={readingFrequency}
                    onChange={(e) => setReadingFrequency(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#f9fcfb] border border-[#d5e7e1] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
                  >
                    <option value="daily">Daily</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#0f2926] mb-1.5">
                  Preferred Genre
                </label>
                <select
                  value={preferredGenre}
                  onChange={(e) => setPreferredGenre(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#f9fcfb] border border-[#d5e7e1] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
                >
                  {genresFromDb.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white font-semibold text-xs transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Preferences'}</span>
              </button>
            </form>
          </div>

          {/* Right: Mode-Specific Activity Feed */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#dcebe6] p-6 shadow-card space-y-4">
            {appMode === 'reader' ? (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-[#0f2926]">Recent Interaction Event Log</h2>
                    <p className="text-xs text-[#5b7370]">
                      Live history of your views, reads, likes, ratings, and comments in MongoDB.
                    </p>
                  </div>
                  <button
                    onClick={() => onNavigate('my-library')}
                    className="text-xs font-semibold text-[#0f6b63] hover:underline"
                  >
                    Open My Library →
                  </button>
                </div>

                {interactions.length === 0 ? (
                  <div className="py-10 text-center text-xs text-[#5b7370] bg-[#f7fbfa] rounded-xl border border-dashed border-[#cce3dc]">
                    No interactions logged yet. Open a story to start reading and rating!
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                    {interactions.slice(0, 15).map((evt, idx) => {
                      const book = bookMap.get(evt.book_id);
                      return (
                        <div
                          key={evt._id || idx}
                          onClick={() => onSelectBook(evt.book_id)}
                          className="p-3 rounded-xl bg-[#f8fcfa] hover:bg-[#eef7f4] border border-[#e3f0ec] cursor-pointer transition-all flex items-center justify-between"
                        >
                          <div className="flex items-center space-x-3 min-w-0">
                            <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase bg-[#e6f4f0] text-[#0f6b63] shrink-0">
                              {evt.interaction_type}
                            </span>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[#0f2926] truncate">
                                {book?.title || evt.book_id}
                              </div>
                              {evt.comment && (
                                <div className="text-[11px] text-[#5b7370] truncate">
                                  “{evt.comment}”
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center space-x-3 shrink-0 ml-3">
                            {evt.rating && (
                              <span className="text-xs font-bold text-amber-600">
                                ★ {evt.rating}/10
                              </span>
                            )}
                            <span className="text-[10px] text-[#5b7370]">
                              {evt.last_interaction_at
                                ? new Date(evt.last_interaction_at).toLocaleDateString()
                                : ''}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-base font-bold text-[#0f2926]">
                      Reader Insights & Top Performing Stories
                    </h2>
                    <p className="text-xs text-[#5b7370]">
                      Live takeaways from your reader activity and story rankings.
                    </p>
                  </div>
                  <button
                    onClick={() => onNavigate('writer-insights')}
                    className="text-xs font-semibold text-[#0f6b63] hover:underline"
                  >
                    Explore Insights →
                  </button>
                </div>

                <div className="space-y-3">
                  {(writerStats?.actionableInsights || []).length === 0 ? (
                    <div className="p-3.5 rounded-xl bg-[#f4faf8] border border-[#dcebe6] text-xs text-[#5b7370]">
                      No insights available yet. Publish a story and gather reader activity to see how readers engage with your work.
                    </div>
                  ) : (
                    (writerStats?.actionableInsights || []).slice(0, 2).map((insight, i) => (
                      <div
                        key={i}
                        className="p-3.5 rounded-xl bg-[#f4faf8] border border-[#dcebe6] text-xs text-[#0f2926]"
                      >
                        {String(insight).replace(/^"|"$/g, '')}
                      </div>
                    ))
                  )}
                </div>

                <div className="pt-2 space-y-2">
                  <div className="text-xs font-semibold text-[#5b7370]">Top Fair-Ranked Stories</div>
                  {[...books]
                    .sort((a, b) => (b.engagement_score || 0) - (a.engagement_score || 0))
                    .slice(0, 3)
                    .map((b) => (
                      <div
                        key={b.book_id}
                        onClick={() => onSelectBook(b.book_id)}
                        className="p-3 rounded-xl bg-[#f8fcfa] hover:bg-[#eef7f4] border border-[#e3f0ec] cursor-pointer flex items-center justify-between"
                      >
                        <div className="flex items-center space-x-3 min-w-0">
                          <img
                            src={b.cover_image}
                            alt={b.title}
                            className="w-9 h-12 rounded-lg object-cover bg-[#e6f4f0] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0f2926] truncate">{b.title}</div>
                            <div className="text-[11px] text-[#5b7370]">
                              {b.genre} · {b.views_count} views · {b.likes_count} likes
                            </div>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#e6f4f0] text-[#0f6b63] shrink-0">
                          Score {Number(b.engagement_score || 0).toFixed(3)}
                        </span>
                      </div>
                    ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
