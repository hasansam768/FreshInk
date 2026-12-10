const path = require('path');
const { PDFParse } = require('pdf-parse');
const mammoth = require('mammoth');
const WordExtractor = require('word-extractor');

const NUMBER_WORDS =
  'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty';

const CHAPTER_REGEX = new RegExp(
  `^\\s*(?:chapter|ch\\.?|part)\\s+(\\d+|[ivxlcdm]+|${NUMBER_WORDS})\\b(?:\\s*[:\\-–—.]\\s*(.+))?$`,
  'i'
);

const SPECIAL_SECTION_REGEX = /^\s*(prologue|epilogue|preface|introduction)\b(?:\s*[:\-–—.]\s*(.+))?$/i;
const PAGE_MARKER_REGEX = /^\s*(?:--\s*\d+\s+of\s+\d+\s*--|page\s+\d+\s*(?:of\s+\d+)?|\d{1,4})\s*$/i;

/**
 * Extracts plain text from an uploaded PDF, DOCX, DOC, or TXT buffer.
 */
async function extractTextFromDocument(buffer, originalName = '', mimeType = '') {
  const ext = path.extname(originalName).toLowerCase();

  if (ext === '.pdf' || mimeType === 'application/pdf') {
    const parser = new PDFParse({ data: buffer });
    try {
      const result = await parser.getText();
      return result?.text || '';
    } finally {
      await parser.destroy().catch(() => {});
    }
  }

  if (
    ext === '.docx' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    try {
      const result = await mammoth.extractRawText({ buffer });
      if (result?.value && result.value.trim()) {
        return result.value;
      }
    } catch (err) {
      // Fallback to WordExtractor in case a .doc binary was saved with .docx extension
    }
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);
    return doc.getBody() || '';
  }

  if (ext === '.doc' || mimeType === 'application/msword') {
    const extractor = new WordExtractor();
    const doc = await extractor.extract(buffer);
    return doc.getBody() || '';
  }

  if (ext === '.txt' || mimeType === 'text/plain') {
    return buffer.toString('utf8');
  }

  throw new Error('Unsupported document format. Please upload a .pdf, .doc, or .docx file.');
}

/**
 * Normalizes and checks if a trimmed line looks like a chapter heading.
 */
function matchChapterHeading(line) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 105) return null;
  if (/[;,]$/.test(trimmed)) return null;

  const chMatch = trimmed.match(CHAPTER_REGEX);
  if (chMatch) {
    // Reject obvious narrative sentences (too many lowercase body words without separator)
    const wordCount = trimmed.split(/\s+/).length;
    const hasSeparator = /[:\-–—.]/.test(trimmed);
    if (!hasSeparator && wordCount > 5) return null;
    if (wordCount > 15) return null;

    return {
      raw: trimmed,
      hasSubtitle: Boolean(chMatch[2] && chMatch[2].trim()),
    };
  }

  const specialMatch = trimmed.match(SPECIAL_SECTION_REGEX);
  if (specialMatch && trimmed.split(/\s+/).length <= 8) {
    return {
      raw: trimmed,
      hasSubtitle: Boolean(specialMatch[2] && specialMatch[2].trim()),
    };
  }

  return null;
}

/**
 * Parses raw document text into ordered chapters with chapter numbers, titles, and content.
 */
function parseChaptersFromText(rawText) {
  const normalized = String(rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u0000/g, '');

  const rawLines = normalized.split('\n');
  const lines = rawLines.filter((line) => !PAGE_MARKER_REGEX.test(line));

  const sections = [];
  let preambleLines = [];
  let currentSection = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const heading = matchChapterHeading(line);

    if (heading) {
      let fullTitle = heading.raw;

      // Handle two-line headings where "Chapter 1" is followed on the next line by a short title
      if (!heading.hasSubtitle) {
        let nextIdx = i + 1;
        while (nextIdx < lines.length && lines[nextIdx].trim() === '') {
          nextIdx++;
        }
        if (nextIdx < lines.length && nextIdx <= i + 2) {
          const candidate = lines[nextIdx].trim();
          const candidateIsHeading = matchChapterHeading(candidate);
          const looksLikeTitle =
            candidate.length > 0 &&
            candidate.length <= 65 &&
            !candidateIsHeading &&
            !/[.!?]["”']?$/.test(candidate) &&
            candidate.split(/\s+/).length <= 10;

          if (looksLikeTitle) {
            fullTitle = `${heading.raw}: ${candidate}`;
            i = nextIdx;
          }
        }
      }

      if (currentSection) {
        sections.push(currentSection);
      }

      currentSection = {
        title: fullTitle,
        lines: [],
      };
    } else if (currentSection) {
      currentSection.lines.push(line);
    } else {
      preambleLines.push(line);
    }
  }

  if (currentSection) {
    sections.push(currentSection);
  }

  const cleanBlock = (arr) =>
    arr
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

  let chapters = [];

  if (sections.length === 0) {
    const fullBody = cleanBlock(preambleLines);
    if (!fullBody) {
      throw new Error('Could not extract any readable text from the uploaded document.');
    }
    chapters = [
      {
        chapter_number: 1,
        title: 'Chapter 1',
        content: fullBody,
      },
    ];
  } else {
    // Keep substantial preamble before Chapter 1 as an Opening / Prologue section if >= 200 chars
    const preambleText = cleanBlock(preambleLines);
    const prepared = [];

    if (preambleText.length >= 200) {
      prepared.push({
        title: 'Prologue / Opening',
        content: preambleText,
      });
    }

    for (const sec of sections) {
      const content = cleanBlock(sec.lines);
      prepared.push({
        title: sec.title,
        content: content || '(No text content in this chapter)',
      });
    }

    chapters = prepared.map((ch, idx) => ({
      chapter_number: idx + 1,
      title: ch.title,
      content: ch.content,
    }));
  }

  const enrichedChapters = chapters.map((ch) => ({
    ...ch,
    word_count: ch.content ? ch.content.split(/\s+/).filter(Boolean).length : 0,
  }));

  return {
    chapters: enrichedChapters,
    chapterCount: enrichedChapters.length,
    chapterTitles: enrichedChapters.map((c) => c.title),
    totalWords: enrichedChapters.reduce((sum, c) => sum + c.word_count, 0),
  };
}

module.exports = {
  extractTextFromDocument,
  parseChaptersFromText,
};
