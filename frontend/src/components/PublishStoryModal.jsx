import React, { useState, useEffect } from 'react';
import {
  X,
  Feather,
  CheckCircle2,
  AlertCircle,
  Upload,
  FileText,
  Image as ImageIcon,
  Link2,
  Sparkles,
  Plus,
  Trash2,
  BookOpen,
} from 'lucide-react';
import { api } from '../services/api';

export default function PublishStoryModal({
  isOpen,
  onClose,
  currentUser,
  availableGenres = ['Fantasy', 'Romance', 'Sci-Fi', 'Mystery', 'Non-Fiction'],
  onPublished,
}) {
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState(currentUser?.user_id || '');
  const [genre, setGenre] = useState(currentUser?.preferred_genre || 'Fantasy');
  const [description, setDescription] = useState('');

  // Cover Image state: 'url' | 'file'
  const [coverMode, setCoverMode] = useState('url');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState('');

  // Story Source state: 'document' (.pdf/.doc/.docx) | 'manual'
  const [storyMode, setStoryMode] = useState('document');
  const [storyFile, setStoryFile] = useState(null);
  const [parsingDoc, setParsingDoc] = useState(false);
  const [detectedChapters, setDetectedChapters] = useState([]);
  const [docSummary, setDocSummary] = useState(null);

  // Manual multi-chapter fallback state
  const [manualChapters, setManualChapters] = useState([
    { chapter_number: 1, title: 'Chapter 1', content: '' },
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (currentUser?.user_id) {
      setAuthor(currentUser.user_id);
      if (currentUser.preferred_genre) setGenre(currentUser.preferred_genre);
    }
  }, [currentUser?.user_id]);

  // Clean up object URL for local cover preview
  useEffect(() => {
    return () => {
      if (coverPreviewUrl && coverPreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(coverPreviewUrl);
      }
    };
  }, [coverPreviewUrl]);

  if (!isOpen) return null;

  const handleCoverFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (coverPreviewUrl && coverPreviewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(coverPreviewUrl);
    }
    setCoverFile(file);
    setCoverPreviewUrl(URL.createObjectURL(file));
  };

  const handleStoryFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setStoryFile(file);
    setParsingDoc(true);
    setStatus(null);
    setDetectedChapters([]);
    setDocSummary(null);

    try {
      const res = await api.parseStoryDocument(file);
      if (res?.success && res.data) {
        setDetectedChapters(res.data.chapters || []);
        setDocSummary({
          fileName: res.data.fileName,
          chapterCount: res.data.chapterCount,
          totalWords: res.data.totalWords,
        });
      } else {
        setStatus({ type: 'error', text: res?.message || 'Could not extract chapters from file.' });
      }
    } catch (err) {
      setStatus({ type: 'error', text: 'Failed to read the uploaded document.' });
    } finally {
      setParsingDoc(false);
    }
  };

  const handleDetectedTitleChange = (idx, newTitle) => {
    setDetectedChapters((prev) =>
      prev.map((ch, i) => (i === idx ? { ...ch, title: newTitle } : ch))
    );
  };

  const handleManualChapterChange = (idx, field, value) => {
    setManualChapters((prev) =>
      prev.map((ch, i) => (i === idx ? { ...ch, [field]: value } : ch))
    );
  };

  const handleAddManualChapter = () => {
    setManualChapters((prev) => [
      ...prev,
      { chapter_number: prev.length + 1, title: `Chapter ${prev.length + 1}`, content: '' },
    ]);
  };

  const handleRemoveManualChapter = (idx) => {
    setManualChapters((prev) =>
      prev
        .filter((_, i) => i !== idx)
        .map((ch, i) => ({ ...ch, chapter_number: i + 1 }))
    );
  };

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setCoverImageUrl('');
    setCoverFile(null);
    setCoverPreviewUrl('');
    setStoryFile(null);
    setDetectedChapters([]);
    setDocSummary(null);
    setManualChapters([{ chapter_number: 1, title: 'Chapter 1', content: '' }]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setStatus({ type: 'error', text: 'Story title is required.' });
      return;
    }

    const chaptersToSubmit =
      storyMode === 'document'
        ? detectedChapters
        : manualChapters.filter((ch) => ch.content && ch.content.trim());

    if (storyMode === 'document' && !storyFile && detectedChapters.length === 0) {
      setStatus({ type: 'error', text: 'Please upload a .pdf, .doc, or .docx story file.' });
      return;
    }

    if (chaptersToSubmit.length === 0) {
      setStatus({ type: 'error', text: 'Please include at least one chapter with content.' });
      return;
    }

    setSubmitting(true);
    setStatus(null);

    try {
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('author', (author || currentUser?.user_id || 'FreshInk Author').trim());
      formData.append('author_id', currentUser?.user_id || (author || '').trim());
      formData.append('genre', genre);
      formData.append('description', description.trim());

      if (coverMode === 'file' && coverFile) {
        formData.append('coverFile', coverFile);
      } else if (coverMode === 'url' && coverImageUrl.trim()) {
        formData.append('cover_image', coverImageUrl.trim());
      }

      if (storyMode === 'document' && detectedChapters.length > 0) {
        // Send extracted (and optionally title-edited) chapters + keep storyFile if needed
        formData.append(
          'chapters',
          JSON.stringify(
            detectedChapters.map((ch, idx) => ({
              chapter_number: idx + 1,
              title: ch.title || `Chapter ${idx + 1}`,
              content: ch.content,
            }))
          )
        );
      } else if (storyMode === 'document' && storyFile) {
        formData.append('storyFile', storyFile);
      } else {
        formData.append(
          'chapters',
          JSON.stringify(
            chaptersToSubmit.map((ch, idx) => ({
              chapter_number: idx + 1,
              title: ch.title?.trim() || `Chapter ${idx + 1}`,
              content: ch.content.trim(),
            }))
          )
        );
      }

      const res = await api.createBook(formData);

      if (res?.success) {
        const count = res.chapterCount || chaptersToSubmit.length;
        setStatus({
          type: 'success',
          text: `Story published with ${count} ${count === 1 ? 'chapter' : 'chapters'}!`,
        });
        resetForm();
        if (onPublished) onPublished(res.data);
        setTimeout(() => {
          setStatus(null);
          onClose();
        }, 1000);
      } else {
        setStatus({ type: 'error', text: res?.message || 'Failed to publish story.' });
      }
    } catch (err) {
      setStatus({ type: 'error', text: 'Could not connect to backend.' });
    } finally {
      setSubmitting(false);
    }
  };

  const genreOptions = Array.from(
    new Set(['Fantasy', 'Romance', 'Sci-Fi', 'Mystery', 'Non-Fiction', ...availableGenres])
  );

  const activeCoverPreview = coverMode === 'file' ? coverPreviewUrl : coverImageUrl.trim();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0f2926]/40 backdrop-blur-sm">
      <div className="bg-white border border-[#dcebe6] w-full max-w-2xl rounded-3xl shadow-soft flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-[#e8f2ef] flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-[#e6f4f0] border border-[#cce3dc] flex items-center justify-center">
              <Feather className="w-5 h-5 text-[#0f6b63]" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0f2926]">Publish a New Story</h2>
              <p className="text-xs text-[#5b7370]">
                Upload a PDF / DOC / DOCX manuscript to automatically extract chapters & titles
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5b7370] hover:text-[#0f2926] hover:bg-[#f4faf8]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
          {status && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center space-x-2 ${
                status.type === 'success'
                  ? 'bg-[#e6f4f0] text-[#0f6b63] border border-[#b9dfd4]'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {status.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{status.text}</span>
            </div>
          )}

          {/* Story Title, Author Name, Genre */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-[#0f2926] mb-1">Story Title *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Echoes of Dawn"
                className="w-full px-3.5 py-2 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
              />
            </div>

            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-[#0f2926] mb-1">Author Name *</label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder={currentUser?.user_id || 'Author'}
                className="w-full px-3.5 py-2 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
              />
            </div>

            <div className="sm:col-span-1">
              <label className="block text-xs font-semibold text-[#0f2926] mb-1">Genre *</label>
              <select
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
              >
                {genreOptions.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Synopsis */}
          <div>
            <label className="block text-xs font-semibold text-[#0f2926] mb-1">Synopsis</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Brief story summary..."
              className="w-full px-3.5 py-2 rounded-xl bg-[#f7fbfa] border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63] resize-none"
            />
          </div>

          {/* Cover Image: URL or PNG/JPG Upload */}
          <div className="p-3.5 rounded-2xl bg-[#f7fbfa] border border-[#dcebe6] space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#0f2926]">
                Cover Image (URL or PNG/JPG)
              </label>
              <div className="flex bg-white p-0.5 rounded-lg border border-[#dcebe6] text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCoverMode('url')}
                  className={`px-2.5 py-1 rounded-md flex items-center space-x-1 transition-all ${
                    coverMode === 'url' ? 'bg-[#0f6b63] text-white' : 'text-[#5b7370]'
                  }`}
                >
                  <Link2 className="w-3 h-3" />
                  <span>Image URL</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCoverMode('file')}
                  className={`px-2.5 py-1 rounded-md flex items-center space-x-1 transition-all ${
                    coverMode === 'file' ? 'bg-[#0f6b63] text-white' : 'text-[#5b7370]'
                  }`}
                >
                  <ImageIcon className="w-3 h-3" />
                  <span>Upload PNG/JPG</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {coverMode === 'url' ? (
                <input
                  type="url"
                  value={coverImageUrl}
                  onChange={(e) => setCoverImageUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
                />
              ) : (
                <label className="flex-1 cursor-pointer flex items-center justify-between px-3.5 py-2 rounded-xl bg-white border border-dashed border-[#9cc9bc] hover:border-[#0f6b63] text-xs text-[#395551]">
                  <span className="truncate">
                    {coverFile ? coverFile.name : 'Choose a .png or .jpg cover image...'}
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#e6f4f0] text-[#0f6b63] font-semibold text-[11px] ml-2 shrink-0">
                    Browse
                  </span>
                  <input
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                    onChange={handleCoverFileChange}
                    className="hidden"
                  />
                </label>
              )}

              {activeCoverPreview && (
                <img
                  src={activeCoverPreview}
                  alt="Cover preview"
                  className="w-11 h-14 rounded-lg object-cover border border-[#dcebe6] bg-white shrink-0"
                />
              )}
            </div>
          </div>

          {/* Story Content Mode Toggle */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold text-[#0f2926]">Story Chapters *</label>
              <div className="flex bg-[#eef7f4] p-0.5 rounded-lg border border-[#dcebe6] text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setStoryMode('document')}
                  className={`px-3 py-1 rounded-md flex items-center space-x-1.5 transition-all ${
                    storyMode === 'document' ? 'bg-white text-[#0f6b63] shadow-sm' : 'text-[#5b7370]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Upload PDF / DOC / DOCX</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStoryMode('manual')}
                  className={`px-3 py-1 rounded-md flex items-center space-x-1.5 transition-all ${
                    storyMode === 'manual' ? 'bg-white text-[#0f6b63] shadow-sm' : 'text-[#5b7370]'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Write Chapters</span>
                </button>
              </div>
            </div>

            {storyMode === 'document' ? (
              <div className="space-y-3">
                <label className="cursor-pointer block p-5 rounded-2xl bg-[#f4faf8] hover:bg-[#ebf6f2] border-2 border-dashed border-[#9cc9bc] hover:border-[#0f6b63] text-center transition-all">
                  <Upload className="w-6 h-6 text-[#0f6b63] mx-auto mb-1.5" />
                  <div className="text-xs font-bold text-[#0f2926]">
                    {storyFile ? storyFile.name : 'Click to upload your story (.pdf, .doc, .docx)'}
                  </div>
                  <p className="text-[11px] text-[#5b7370] mt-0.5">
                    Chapters and chapter titles (e.g. &quot;Chapter 1: ...&quot;) are detected automatically
                  </p>
                  <input
                    type="file"
                    accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    onChange={handleStoryFileChange}
                    className="hidden"
                  />
                </label>

                {parsingDoc && (
                  <div className="p-3 rounded-xl bg-[#e6f4f0] text-[#0f6b63] text-xs flex items-center space-x-2">
                    <Sparkles className="w-4 h-4 animate-spin" />
                    <span>Extracting chapters and titles from document...</span>
                  </div>
                )}

                {docSummary && detectedChapters.length > 0 && (
                  <div className="p-4 rounded-2xl bg-white border border-[#cce3dc] space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#0f2926]">
                        Detected Chapters ({docSummary.chapterCount})
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#e6f4f0] text-[#0f6b63] font-semibold text-[11px]">
                        {docSummary.totalWords.toLocaleString()} words total
                      </span>
                    </div>

                    <div className="max-h-44 overflow-y-auto space-y-1.5 pr-1">
                      {detectedChapters.map((ch, idx) => (
                        <div
                          key={ch.chapter_number || idx}
                          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#f7fbfa] border border-[#e3f0ec]"
                        >
                          <span className="text-[11px] font-bold text-[#0f6b63] w-8 shrink-0">
                            #{idx + 1}
                          </span>
                          <input
                            type="text"
                            value={ch.title}
                            onChange={(e) => handleDetectedTitleChange(idx, e.target.value)}
                            className="flex-1 bg-transparent text-xs font-semibold text-[#0f2926] focus:outline-none border-b border-transparent focus:border-[#0f6b63]"
                          />
                          <span className="text-[10px] text-[#5b7370] shrink-0">
                            {ch.word_count} words
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {manualChapters.map((ch, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-2xl bg-[#f7fbfa] border border-[#dcebe6] space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="text"
                        value={ch.title}
                        onChange={(e) => handleManualChapterChange(idx, 'title', e.target.value)}
                        placeholder={`Chapter ${idx + 1} Title`}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-white border border-[#dcebe6] text-xs font-semibold text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
                      />
                      {manualChapters.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveManualChapter(idx)}
                          className="p-1.5 rounded-lg text-[#5b7370] hover:text-rose-600 hover:bg-rose-50"
                          title="Remove chapter"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={4}
                      value={ch.content}
                      onChange={(e) => handleManualChapterChange(idx, 'content', e.target.value)}
                      placeholder={`Write content for Chapter ${idx + 1}...`}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#dcebe6] text-xs text-[#0f2926] focus:outline-none focus:border-[#0f6b63]"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={handleAddManualChapter}
                  className="px-3.5 py-1.5 rounded-xl bg-[#eef7f4] hover:bg-[#dfeee9] text-[#0f6b63] text-xs font-semibold inline-flex items-center space-x-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Another Chapter ({manualChapters.length})</span>
                </button>
              </div>
            )}
          </div>

          <div className="pt-2 flex justify-end space-x-2.5 border-t border-[#e8f2ef]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-[#5b7370] hover:bg-[#f4faf8]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || parsingDoc}
              className="px-5 py-2 rounded-xl bg-[#0f6b63] hover:bg-[#0b524c] text-white text-xs font-semibold disabled:opacity-50"
            >
              {submitting ? 'Publishing...' : 'Publish Story'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
