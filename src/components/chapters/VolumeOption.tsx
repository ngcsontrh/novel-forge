import type { ChapterLink } from "~/types";
import {
  toggleChapterSelection,
  toggleVolumeSelection,
} from "~/components/chapters/selection";
import { useI18n } from "~/i18n/context";
import "~/components/chapters/VolumeOption.css";

interface VolumeOptionProps {
  title: string;
  chapters: ChapterLink[];
  selectedUrls: Set<string>;
  disabled: boolean;
  onChange: (selectedUrls: Set<string>) => void;
  onEditChapter: (chapter: ChapterLink) => void;
  onDeleteChapter: (chapter: ChapterLink) => void;
}

export function VolumeOption({
  title,
  chapters,
  selectedUrls,
  disabled,
  onChange,
  onEditChapter,
  onDeleteChapter,
}: VolumeOptionProps) {
  const { t } = useI18n();
  const selectedCount = chapters.filter((chapter) =>
    selectedUrls.has(chapter.url),
  ).length;

  function toggleChapter(url: string) {
    onChange(toggleChapterSelection(selectedUrls, url));
  }

  function toggleVolume() {
    onChange(toggleVolumeSelection(selectedUrls, chapters));
  }

  return (
    <details className="volume-option">
      <summary>
        <input
          type="checkbox"
          checked={selectedCount === chapters.length}
          disabled={disabled}
          ref={(element) => {
            if (element)
              element.indeterminate =
                selectedCount > 0 && selectedCount < chapters.length;
          }}
          onClick={(event) => event.stopPropagation()}
          onChange={toggleVolume}
        />
        <span className="volume-title" title={title}>
          {title}
        </span>
        <span className="volume-count">
          {selectedCount}/{chapters.length}
        </span>
      </summary>
      <div className="chapter-list">
        {chapters.map((chapter, index) => (
          <div className="chapter-option" key={chapter.url}>
            <input
              type="checkbox"
              checked={selectedUrls.has(chapter.url)}
              disabled={disabled}
              aria-label={t.chapters.selectChapterAria(chapter.title)}
              onChange={() => toggleChapter(chapter.url)}
            />
            <span className="chapter-number">{index + 1}</span>
            <span className="chapter-name" title={chapter.title}>
              {chapter.title}
            </span>
            <div className="chapter-item-actions">
              <button
                className="chapter-edit"
                type="button"
                disabled={disabled}
                aria-label={t.chapters.editChapterAria(chapter.title)}
                onClick={() => onEditChapter(chapter)}
              >
                {t.chapters.editButton}
              </button>
              <button
                className="chapter-delete"
                type="button"
                disabled={disabled}
                aria-label={t.chapters.deleteChapterAria(chapter.title)}
                onClick={() => {
                  if (window.confirm(t.chapters.confirmDelete(chapter.title))) {
                    onDeleteChapter(chapter);
                  }
                }}
              >
                {t.chapters.deleteButton}
              </button>
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
