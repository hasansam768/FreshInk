import React, { useState, useEffect, useRef } from 'react';
import { useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Heart,
  Star,
  Eye,
  MessageSquare,
  Info,
  BookOpen,
  Sparkles,
  CheckCircle2,
  Clock,
  Minus,
  Plus,
  ChevronLeft,
  ChevronRight,
  List,
} from 'lucide-react';
import { api } from '../services/api';
import { formatDaysAgo } from '../components/BotanicalDecor';

export default function BookReader({
  bookId: propBookId = 'b2',
  currentUser,
  onSelectBook,
  onBack,
}) {
  const { bookId: paramBookId } = useParams();
  const bookId = paramBookId || propBookId || 'b2';
  const [book, setBook] = useState(null);
  const [clusterPeers, setClusterPeers] = useState([]);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [userRating, setUserRating] = useState(null);
  const [hoverRating, setHoverRating] = useState(null);
  const [ratingNotice, setRatingNotice] = useState(null);
  const [readingNotice, setReadingNotice] = useState(false);
  const [activeChapterIdx, setActiveChapterIdx] = useState(0);
  const [fontSize, setFontSize] = useState(18);
  const [commentInput, setCommentInput] = useState('');
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const commentInputRef = useRef(null);

  useEffect(() => {
    setActiveChapterIdx(0);
    loadBookDetails();
  }, [bookId, currentUser?.user_id]);

  const loadBookDetails = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getBookById(bookId);
      if (res?.success && res.data) {
        setBook(res.data);
        setLikeCount(res.data.likes_count || 0);
        setComments(res.data.comments || []);
      } else {
        setError('Story not found in MongoDB.');
      }

      if (currentUser?.user_id) {
        const interactionRes = await api.getUserBookInteraction(currentUser.user_id, bookId);
        if (interactionRes?.success && interactionRes.data) {
          const interaction = interactionRes.data;
          setUserRating(interaction.rating || null);
          setLiked(interaction.liked === true || interaction.interaction_type === 'like');
        } else {
          setUserRating(null);
          setLiked(false);
        }

        // Record a view interaction event automatically
        api.recordInteraction({
          user_id: currentUser.user_id,
          book_id: bookId,
          interaction_type: 'view',
        }).catch(() => {});
      }

      const peersRes = await api.getClusterPeers(bookId);
      if (peersRes?.success && Array.isArray(peersRes.data)) {
        setClusterPeers(peersRes.data);
      } else {
        setClusterPeers([]);
      }
    } catch (err) {
      console.error('Error loading book details:', err);
      setError('Could not connect to backend to load story details.');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (msg) => {
    setRatingNotice(msg);
    setTimeout(() => setRatingNotice(null), 3200);
  };

  // 1. RATE ACTION (Inserts new 'rate' event document in MongoDB)
  const handleRate = async (newRating) => {
    if (!currentUser?.user_id) return;

    setUserRating(newRating);
    showToast(`Saved rating ${newRating}/10 to MongoDB!`);

    try {
      await api.recordInteraction({
        user_id: currentUser.user_id,
        book_id: book?.book_id || bookId,
        interaction_type: 'rate',
        rating: newRating,
      });
    } catch (e) {
      console.error('Failed to persist rating:', e);
      showToast('Failed to save rating.');
    }
  };

  // 2. LIKE / UNLIKE TOGGLE (Inserts new 'like' or 'unlike' event document in MongoDB)
  const handleLike = async () => {
    if (!currentUser?.user_id) return;

    const nextState = !liked;
    setLiked(nextState);
    setLikeCount((prev) => (nextState ? prev + 1 : Math.max(0, prev - 1)));

    try {
      await api.recordInteraction({
        user_id: currentUser.user_id,
        book_id: book?.book_id || bookId,
        interaction_type: nextState ? 'like' : 'unlike',
      });
    } catch (e) {
      console.error('Failed to persist like toggle:', e);
    }
  };

  // 3. READ NOW ACTION (Inserts new 'read' event document in MongoDB)
  const handleReadNow = async () => {
    setReadingNotice(true);
    setTimeout(() => setReadingNotice(false), 2500);

    const el = document.getElementById('chapter-reader-section');
    if (el) el.scrollIntoView({ behavior: 'smooth' });

    if (currentUser?.user_id) {
      try {
        await api.recordInteraction({
          user_id: currentUser.user_id,
          book_id: book?.book_id || bookId,
          interaction_type: 'read',
        });
      } catch (e) {
        console.error('Failed to record read event:', e);
      }
    }
  };

  // 4. ADD COMMENT ACTION (Inserts new 'comment' event document in MongoDB)
  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentInput.trim() || !currentUser?.user_id) return;

    const text = commentInput.trim();
    const optimistic = {
      id: Date.now(),
      user_id: currentUser.user_id,
      author: currentUser.user_id,
      avatar: currentUser.user_id.replace('user_', 'U'),
      text,
      time: 'Just now',
      rating: userRating,
    };

    setComments([optimistic, ...comments]);
    setCommentInput('');

    try {
      await api.recordInteraction({
        user_id: currentUser.user_id,
        book_id: book?.book_id || bookId,
        interaction_type: 'comment',
        comment: text,
      });
    } catch (e) {
      console.error('Failed to post comment:', e);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-xs text-[#5b7370]">
        <div className="text-center space-y-2">
          <Sparkles className="w-6 h-6 text-[#0f6b63] animate-spin mx-auto" />
          <p>Loading story chapters and saved interactions from MongoDB...</p>
        </div>
      </div>
    );
  }

  if (error || !book) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="bg-white border border-[#dcebe6] rounded-2xl p-6 max-w-md w-full text-center space-y-3 shadow-card">
          <h2 className="text-base font-bold text-[#0f2926]">Story Unavailable</h2>
          <p className="text-xs text-[#5b7370]">{error || 'Could not locate this book.'}</p>
          <button
            onClick={onBack}
            className="px-4 py-2 rounded-xl bg-[#0f6b63] text-white text-xs font-semibold"
          >
            Back to Stories
          </button>
        </div>
      </div>
    );
  }

  const chapters =
    Array.isArray(book.chapters) && book.chapters.length > 0
      ? book.chapters
      : [{ chapter_number: 1, title: book.chapter_title || 'Chapter 1', content: book.chapter_content || book.description }];
  const currentChapter = chapters[activeChapterIdx] || chapters[0];

  return (
    <div className="flex-1 overflow-y-auto p-6 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {ratingNotice && (
          <div className="fixed top-20 right-6 z-40 bg-[#0f6b63] text-white px-4 py-2.5 rounded-xl text-xs font-semibold shadow-soft flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{ratingNotice}</span>
          </div>
        )}

        {/* Back Navigation */}
        <button
          onClick={onBack}
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#5b7370] hover:text-[#0f6b63] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        {/* Hero Book Detail Card (Matches Uploaded Reference) */}
        <div className="bg-white rounded-3xl border border-[#dcebe6] p-6 md:p-8 shadow-card space-y-6">
          <div className="flex flex-col md:flex-row gap-6 md:gap-8">
            {/* Cover */}
            <div className="w-40 md:w-48 aspect-[3/4] rounded-2xl overflow-hidden bg-[#eef7f4] border border-[#dcebe6] shadow-sm shrink-0">
              <img src={book.cover_image} alt={book.title} className="w-full h-full object-cover" />
            </div>

            {/* Info & Metrics */}
            <div className="flex-1 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center space-x-2 flex-wrap gap-y-1 mb-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#e6f4f0] text-[#0f6b63] text-[11px] font-semibold">
                      {book.genre}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#f4faf8] text-[#5b7370] border border-[#dcebe6] text-[11px] font-medium">
                      {book.cluster_name || `Cluster ${(book.cluster_id ?? 0) + 1}`}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#eef7f4] text-[#0f6b63] border border-[#cce3dc] text-[11px] font-semibold">
                      {chapters.length} {chapters.length === 1 ? 'Chapter' : 'Chapters'}
                    </span>
                  </div>
                  <h1 className="text-2xl md:text-3xl font-serif font-bold text-[#0f2926]">
                    {book.title}
                  </h1>
                  <p className="text-xs text-[#5b7370] mt-1">
                    by <strong className="text-[#0f2926]">{book.author}</strong> · Published{' '}
                    {book.publish_date ? new Date(book.publish_date).toLocaleDateString() : 'Recent'}
                  </p>
                </div>

                {/* Fair Engagement Score Box */}
                <div
                  className="px-4 py-2.5 rounded-2xl bg-[#f2faf7] border border-[#cce3dc] text-right"
                  title="Score = (1.0 × Reads + 2.0 × Likes + 0.2 × Views) / days since published"
                >
                  <div className="text-[10px] font-semibold uppercase tracking-wide text-[#0f6b63] flex items-center justify-end space-x-1">
                    <span>Fair Engagement Score</span>
                    <Info className="w-3 h-3" />
                  </div>
                  <div className="text-xl font-extrabold text-[#0f2926] mt-0.5">
                    {Number(book.engagement_score ?? 0).toFixed(4)}
                  </div>
                </div>
              </div>

              <p className="text-xs md:text-sm text-[#395551] leading-relaxed">
                {book.description}
              </p>

              {/* 4 Live DB Stats Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                <div className="p-2.5 rounded-xl bg-[#f7fbfa] border border-[#e3f0ec] flex items-center space-x-2.5">
                  <BookOpen className="w-4 h-4 text-[#0f6b63]" />
                  <div>
                    <div className="text-xs font-bold text-[#0f2926]">{book.reads_count ?? 0}</div>
                    <div className="text-[10px] text-[#5b7370]">Reads</div>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#f7fbfa] border border-[#e3f0ec] flex items-center space-x-2.5">
                  <Heart className="w-4 h-4 text-rose-500" />
                  <div>
                    <div className="text-xs font-bold text-[#0f2926]">{likeCount}</div>
                    <div className="text-[10px] text-[#5b7370]">Distinct Likes</div>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#f7fbfa] border border-[#e3f0ec] flex items-center space-x-2.5">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  <div>
                    <div className="text-xs font-bold text-[#0f2926]">
                      {book.average_rating > 0 ? `${book.average_rating}/10` : 'Unrated'}
                    </div>
                    <div className="text-[10px] text-[#5b7370]">{book.ratings_count || 0} ratings</div>
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#f7fbfa] border border-[#e3f0ec] flex items-center space-x-2.5">
                  <Clock className="w-4 h-4 text-[#0d9488]" />
                  <div>
                    <div className="text-xs font-bold text-[#0f2926]">
                      {formatDaysAgo(book.publish_date, book.days_since_published)}
                    </div>
                    <div className="text-[10px] text-[#5b7370]">{book.views_count ?? 0} views</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Actions Bar */}
          <div className="pt-5 border-t border-[#e8f2ef] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={handleReadNow}
                className="px-5 py-2.5 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold shadow-sm transition-all flex items-center space-x-2"
              >
                <BookOpen className="w-4 h-4" />
                <span>{readingNotice ? 'Reading Chapter...' : 'Read Now'}</span>
              </button>

              <button
                onClick={handleLike}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold border transition-all flex items-center space-x-2 ${
                  liked
                    ? 'bg-rose-50 border-rose-200 text-rose-600'
                    : 'bg-white border-[#dcebe6] text-[#395551] hover:border-[#0f6b63]'
                }`}
              >
                <Heart className={`w-4 h-4 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
                <span>{liked ? 'Liked' : 'Like'} ({likeCount})</span>
              </button>

              <button
                onClick={() => commentInputRef.current?.focus()}
                className="px-4 py-2.5 rounded-xl bg-white border border-[#dcebe6] hover:border-[#0f6b63] text-[#395551] text-xs font-semibold transition-all flex items-center space-x-2"
              >
                <MessageSquare className="w-4 h-4 text-[#0f6b63]" />
                <span>Comment ({comments.length})</span>
              </button>
            </div>

            {/* 1-10 Star Rating Bar */}
            <div className="flex items-center space-x-2.5 bg-[#f7fbfa] px-4 py-2 rounded-xl border border-[#dcebe6]">
              <span className="text-xs font-semibold text-[#5b7370]">Rate:</span>
              <div className="flex items-center space-x-0.5">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((starVal) => {
                  const activeVal = hoverRating !== null ? hoverRating : userRating;
                  const isFilled = activeVal !== null && starVal <= activeVal;
                  return (
                    <Star
                      key={starVal}
                      onMouseEnter={() => setHoverRating(starVal)}
                      onMouseLeave={() => setHoverRating(null)}
                      onClick={() => handleRate(starVal)}
                      className={`w-4 h-4 cursor-pointer transition-transform hover:scale-125 ${
                        isFilled ? 'fill-amber-400 text-amber-400' : 'text-[#cbd9d5]'
                      }`}
                      title={`Rate ${starVal} / 10`}
                    />
                  );
                })}
              </div>
              <span className="text-xs font-bold text-[#0f2926] min-w-[38px] text-right">
                {userRating ? `${userRating}/10` : '—/10'}
              </span>
            </div>
          </div>
        </div>

        {/* Main Content: Reader (2 cols) + Cluster Recommendations Sidebar (1 col) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* Chapter Content Card */}
            <article
              id="chapter-reader-section"
              className="bg-white rounded-3xl border border-[#dcebe6] p-6 md:p-8 shadow-card space-y-5"
            >
              {/* Chapter-by-Chapter Selector & Font Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#e8f2ef]">
                <div className="flex items-center space-x-2.5 flex-wrap gap-y-2">
                  <div className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl bg-[#f4faf8] border border-[#dcebe6]">
                    <List className="w-3.5 h-3.5 text-[#0f6b63] shrink-0" />
                    <select
                      value={activeChapterIdx}
                      onChange={(e) => {
                        const nextIdx = Number(e.target.value);
                        setActiveChapterIdx(nextIdx);
                        if (currentUser?.user_id) {
                          api.recordInteraction({
                            user_id: currentUser.user_id,
                            book_id: book?.book_id || bookId,
                            interaction_type: 'read',
                          }).catch(() => {});
                        }
                      }}
                      className="bg-transparent text-xs font-semibold text-[#0f2926] focus:outline-none max-w-[230px] sm:max-w-xs"
                    >
                      {chapters.map((ch, idx) => (
                        <option key={ch.chapter_number || idx} value={idx}>
                          {ch.title || `Chapter ${ch.chapter_number || idx + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <span className="text-[11px] font-semibold text-[#5b7370]">
                    Chapter {activeChapterIdx + 1} of {chapters.length}
                  </span>
                </div>

                {/* Font Size Controls */}
                <div className="flex items-center space-x-2 text-xs text-[#5b7370]">
                  <span className="font-serif font-bold text-[#0f2926]">Aa</span>
                  <button
                    onClick={() => setFontSize((s) => Math.max(14, s - 2))}
                    className="p-1.5 rounded-lg bg-[#f4faf8] hover:bg-[#e6f4f0] text-[#0f6b63]"
                    title="Decrease font size"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setFontSize((s) => Math.min(24, s + 2))}
                    className="p-1.5 rounded-lg bg-[#f4faf8] hover:bg-[#e6f4f0] text-[#0f6b63]"
                    title="Increase font size"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <h2 className="text-xl md:text-2xl font-serif font-bold text-[#0f2926]">
                {currentChapter.title}
              </h2>

              <div
                className="font-serif text-[#223c38] leading-relaxed whitespace-pre-line"
                style={{ fontSize: `${fontSize}px` }}
              >
                {currentChapter.content}
              </div>

              {/* Bottom Chapter-by-Chapter Navigation */}
              {chapters.length > 1 && (
                <div className="pt-6 mt-6 border-t border-[#e8f2ef] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    disabled={activeChapterIdx === 0}
                    onClick={() => {
                      const prevIdx = Math.max(0, activeChapterIdx - 1);
                      setActiveChapterIdx(prevIdx);
                      const el = document.getElementById('chapter-reader-section');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#f4faf8] hover:bg-[#e6f4f0] disabled:opacity-40 disabled:pointer-events-none text-[#0f6b63] border border-[#dcebe6] text-xs font-semibold inline-flex items-center space-x-1.5 transition-all"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous Chapter</span>
                  </button>

                  <span className="text-xs font-semibold text-[#5b7370]">
                    {activeChapterIdx + 1} / {chapters.length}
                  </span>

                  <button
                    type="button"
                    disabled={activeChapterIdx >= chapters.length - 1}
                    onClick={() => {
                      const nextIdx = Math.min(chapters.length - 1, activeChapterIdx + 1);
                      setActiveChapterIdx(nextIdx);
                      const el = document.getElementById('chapter-reader-section');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                      if (currentUser?.user_id) {
                        api.recordInteraction({
                          user_id: currentUser.user_id,
                          book_id: book?.book_id || bookId,
                          interaction_type: 'read',
                        }).catch(() => {});
                      }
                    }}
                    className="px-4 py-2.5 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] disabled:opacity-40 disabled:pointer-events-none text-white text-xs font-semibold inline-flex items-center space-x-1.5 shadow-sm transition-all"
                  >
                    <span>Next Chapter</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </article>

            {/* Comments & Reader Discussion */}
            <div className="bg-white rounded-3xl border border-[#dcebe6] p-6 shadow-card space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0f2926] flex items-center space-x-2">
                  <MessageSquare className="w-4 h-4 text-[#0f6b63]" />
                  <span>Reader Reviews & Discussion ({comments.length})</span>
                </h3>
              </div>

              <form onSubmit={handleAddComment} className="flex space-x-2.5">
                <input
                  ref={commentInputRef}
                  type="text"
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder={`Share your thoughts as ${currentUser?.user_id}...`}
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] placeholder-[#7f9692] focus:outline-none focus:border-[#0f6b63]"
                />
                <button
                  type="submit"
                  disabled={!commentInput.trim()}
                  className="px-5 py-2.5 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold disabled:opacity-45 transition-all"
                >
                  Post
                </button>
              </form>

              {comments.length === 0 ? (
                <div className="p-6 rounded-2xl bg-[#f7fbfa] border border-dashed border-[#cce3dc] text-center text-xs text-[#5b7370]">
                  No reader comments yet. Be the first to leave a review!
                </div>
              ) : (
                <div className="space-y-3">
                  {comments.map((c) => (
                    <div
                      key={c.id || `${c.user_id}-${c.time}`}
                      className="p-3.5 rounded-2xl bg-[#f8fcfa] border border-[#e3f0ec] flex items-start space-x-3"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#e6f4f0] text-[#0f6b63] flex items-center justify-center text-xs font-bold shrink-0">
                        {(c.user_id || c.author || 'U').replace('user_', 'U')}
                      </div>
                      <div className="flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#0f2926]">{c.author || c.user_id}</span>
                          <div className="flex items-center space-x-2 text-[11px]">
                            {c.rating && (
                              <span className="font-bold text-amber-600">★ {c.rating}/10</span>
                            )}
                            <span className="text-[#5b7370]">{c.time}</span>
                          </div>
                        </div>
                        <p className="text-xs text-[#395551] leading-relaxed">{c.text || c.comment}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Sidebar: Cluster Recommendations */}
          <div className="space-y-4">
            <div className="bg-white rounded-3xl border border-[#dcebe6] p-5 shadow-card space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#0f2926]">Readers Also Enjoyed</h3>
                <p className="text-[11px] text-[#5b7370] mt-0.5">
                  Matched from the same K-Means affinity cluster
                </p>
              </div>

              {clusterPeers.length === 0 ? (
                <div className="text-xs text-[#5b7370] py-4 text-center">
                  No peer stories found in this cluster.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {clusterPeers.map((peer) => (
                    <div
                      key={peer.book_id}
                      onClick={() => onSelectBook(peer.book_id)}
                      className="group cursor-pointer p-2.5 rounded-2xl bg-[#f8fcfa] hover:bg-[#eaf5f1] border border-[#e3f0ec] transition-all flex items-center space-x-3"
                    >
                      <div className="w-12 aspect-[3/4] rounded-xl overflow-hidden bg-[#e6f4f0] shrink-0">
                        <img
                          src={peer.cover_image}
                          alt={peer.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <h4 className="text-xs font-bold text-[#0f2926] truncate group-hover:text-[#0f6b63]">
                          {peer.title}
                        </h4>
                        <p className="text-[11px] text-[#5b7370] truncate">{peer.author}</p>
                        <div className="flex items-center space-x-3 text-[10px] text-[#5b7370] pt-0.5">
                          <span className="font-semibold text-[#0f6b63]">
                            Score {Number(peer.engagement_score ?? 0).toFixed(3)}
                          </span>
                          <span className="flex items-center space-x-0.5">
                            <Eye className="w-3 h-3" />
                            <span>{peer.views_count ?? 0}</span>
                          </span>
                          <span className="flex items-center space-x-0.5">
                            <Heart className="w-3 h-3 text-rose-500" />
                            <span>{peer.likes_count ?? 0}</span>
                          </span>
                        </div>
                      </div>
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
