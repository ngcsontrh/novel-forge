import { useState } from "react";
import {
  chapterContentToText,
  chapterEditorTextToContent,
} from "~/content/chapterEditor";
import { useI18n } from "~/i18n/context";
import type { Chapter } from "~/types";
import "~/components/chapters/ChapterEditor.css";

interface ChapterEditorProps {
  chapter: Chapter;
  loading: boolean;
  onClose: () => void;
  onSave: (chapter: Chapter) => Promise<boolean>;
}

export function ChapterEditor({
  chapter,
  loading,
  onClose,
  onSave,
}: ChapterEditorProps) {
  const { t } = useI18n();
  const [titleDraft, setTitleDraft] = useState(chapter.title);
  const [draft, setDraft] = useState(() =>
    chapterContentToText(chapter.content),
  );

  async function save() {
    const title = titleDraft.trim();
    if (!title) return;
    const updatedChapter = {
      ...chapter,
      title,
      content: chapterEditorTextToContent(draft),
    };
    if (await onSave(updatedChapter)) onClose();
  }

  return (
    <div
      className="chapter-edit-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) onClose();
      }}
    >
      <section
        className="chapter-edit-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="chapter-edit-title"
      >
        <div className="chapter-edit-heading">
          <h2 id="chapter-edit-title">{t.chapters.editorTitle}</h2>
          <button
            className="secondary"
            type="button"
            onClick={onClose}
            disabled={loading}
          >
            {t.chapters.closeButton}
          </button>
        </div>
        <label htmlFor="chapter-title">{t.chapters.chapterTitleLabel}</label>
        <input
          id="chapter-title"
          type="text"
          value={titleDraft}
          onChange={(event) => setTitleDraft(event.currentTarget.value)}
          disabled={loading}
        />
        <label htmlFor="chapter-content">
          {t.chapters.chapterContentLabel}
        </label>
        <textarea
          id="chapter-content"
          className="chapter-content-editor"
          value={draft}
          onChange={(event) => setDraft(event.currentTarget.value)}
          disabled={loading}
        />
        <div className="chapter-edit-actions">
          <button
            className="secondary"
            type="button"
            onClick={onClose}
            disabled={loading}
          >
            {t.chapters.cancelButton}
          </button>
          <button
            className="edit-action"
            type="button"
            onClick={() => void save()}
            disabled={loading || !titleDraft.trim()}
          >
            {t.chapters.saveChapterButton}
          </button>
        </div>
      </section>
    </div>
  );
}
