import { useState } from "react";
import {
  chapterContentToText,
  chapterEditorTextToContent,
} from "~/content/chapterEditor";
import { cleanNovelLine, formatNovelText } from "~/content/textFormatter";
import { useI18n } from "~/i18n/context";
import type { Chapter } from "~/types";
import "~/components/chapters/ChapterEditor.css";

interface ChapterEditorProps {
  chapter: Chapter;
  loading: boolean;
  canTranslate: boolean;
  onClose: () => void;
  onSave: (chapter: Chapter) => Promise<boolean>;
  onTranslate: (chapter: Chapter) => Promise<Chapter | undefined>;
}

export function ChapterEditor({
  chapter,
  loading,
  canTranslate,
  onClose,
  onSave,
  onTranslate,
}: ChapterEditorProps) {
  const { t } = useI18n();
  const [titleDraft, setTitleDraft] = useState(chapter.title);
  const [draft, setDraft] = useState(() =>
    chapterContentToText(chapter.content),
  );
  const [originalTitle, setOriginalTitle] = useState(chapter.originalTitle);
  const [originalText, setOriginalText] = useState(() =>
    chapter.originalContent !== undefined
      ? chapterContentToText(chapter.originalContent)
      : undefined,
  );
  const [originalContentRaw, setOriginalContentRaw] = useState(
    chapter.originalContent,
  );
  const [translatedBy, setTranslatedBy] = useState(chapter.translatedBy);
  const [translating, setTranslating] = useState(false);

  const hasComparison = originalText !== undefined;
  const busy = loading || translating;

  async function handleTranslate() {
    if (!canTranslate || busy) return;
    setTranslating(true);
    try {
      const sourceChapter: Chapter = {
        ...chapter,
        title: titleDraft.trim() || chapter.title,
        content: chapterEditorTextToContent(draft),
        originalTitle,
        originalContent: originalContentRaw,
        translatedBy,
      };
      const translated = await onTranslate(sourceChapter);
      if (!translated) return;

      setTitleDraft(translated.title);
      setDraft(chapterContentToText(translated.content));
      setOriginalTitle(translated.originalTitle);
      setOriginalContentRaw(translated.originalContent);
      setOriginalText(
        translated.originalContent !== undefined
          ? chapterContentToText(translated.originalContent)
          : undefined,
      );
      setTranslatedBy(translated.translatedBy);
    } finally {
      setTranslating(false);
    }
  }

  function handleFormat() {
    if (busy) return;
    setTitleDraft(
      (current) => cleanNovelLine(current, originalTitle) || current.trim(),
    );
    setDraft((current) => formatNovelText(current, originalText));
  }

  function handleRestoreOriginal() {
    if (originalText === undefined) return;
    setTitleDraft(originalTitle ?? chapter.title);
    setDraft(originalText);
    setOriginalTitle(undefined);
    setOriginalContentRaw(undefined);
    setOriginalText(undefined);
    setTranslatedBy(undefined);
  }

  async function save() {
    const title = titleDraft.trim();
    if (!title) return;
    const updatedChapter: Chapter = {
      ...chapter,
      title,
      content: chapterEditorTextToContent(draft),
      originalTitle,
      originalContent: originalContentRaw,
      translatedBy,
    };
    if (await onSave(updatedChapter)) onClose();
  }

  return (
    <div
      className="chapter-edit-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onClose();
      }}
    >
      <section
        className={`chapter-edit-dialog ${hasComparison ? "comparing" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="chapter-edit-title"
      >
        <div className="chapter-edit-heading">
          <div>
            <h2 id="chapter-edit-title">{t.chapters.editorTitle}</h2>
            {translatedBy && (
              <span className="chapter-translated-by">{translatedBy}</span>
            )}
          </div>
          <div className="chapter-edit-head-actions">
            <button
              className="secondary"
              type="button"
              onClick={handleFormat}
              disabled={busy}
            >
              {t.chapters.formatChapterButton}
            </button>
            <button
              className="secondary"
              type="button"
              onClick={() => void handleTranslate()}
              disabled={busy || !canTranslate}
              title={
                canTranslate ? undefined : t.chapters.translateNotReadyHint
              }
            >
              {translating
                ? t.chapters.translatingChapter
                : t.chapters.translateChapterButton}
            </button>
            <button
              className="secondary"
              type="button"
              onClick={onClose}
              disabled={busy}
            >
              {t.chapters.closeButton}
            </button>
          </div>
        </div>

        {hasComparison ? (
          <div className="chapter-compare-grid">
            <div className="chapter-compare-pane">
              <div className="chapter-pane-header">
                <label htmlFor="chapter-original-title">
                  {t.chapters.originalTitleLabel}
                </label>
                <button
                  className="chapter-restore-btn"
                  type="button"
                  onClick={handleRestoreOriginal}
                  disabled={busy}
                >
                  {t.chapters.restoreOriginalButton}
                </button>
              </div>
              <input
                id="chapter-original-title"
                type="text"
                value={originalTitle ?? ""}
                readOnly
              />
              <label htmlFor="chapter-original-content">
                {t.chapters.originalContentLabel}
              </label>
              <textarea
                id="chapter-original-content"
                className="chapter-content-editor chapter-original-viewer"
                value={originalText}
                readOnly
              />
            </div>

            <div className="chapter-compare-pane">
              <label htmlFor="chapter-title">
                {t.chapters.translatedTitleLabel}
              </label>
              <input
                id="chapter-title"
                type="text"
                value={titleDraft}
                onChange={(event) => setTitleDraft(event.currentTarget.value)}
                disabled={busy}
              />
              <label htmlFor="chapter-content">
                {t.chapters.translatedContentLabel}
              </label>
              <textarea
                id="chapter-content"
                className="chapter-content-editor"
                value={draft}
                onChange={(event) => setDraft(event.currentTarget.value)}
                disabled={busy}
              />
            </div>
          </div>
        ) : (
          <>
            <label htmlFor="chapter-title">
              {t.chapters.chapterTitleLabel}
            </label>
            <input
              id="chapter-title"
              type="text"
              value={titleDraft}
              onChange={(event) => setTitleDraft(event.currentTarget.value)}
              disabled={busy}
            />
            <label htmlFor="chapter-content">
              {t.chapters.chapterContentLabel}
            </label>
            <textarea
              id="chapter-content"
              className="chapter-content-editor"
              value={draft}
              onChange={(event) => setDraft(event.currentTarget.value)}
              disabled={busy}
            />
          </>
        )}

        <div className="chapter-edit-actions">
          <button
            className="secondary"
            type="button"
            onClick={onClose}
            disabled={busy}
          >
            {t.chapters.cancelButton}
          </button>
          <button
            className="edit-action"
            type="button"
            onClick={() => void save()}
            disabled={busy || !titleDraft.trim()}
          >
            {t.chapters.saveChapterButton}
          </button>
        </div>
      </section>
    </div>
  );
}
