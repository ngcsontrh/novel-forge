import type { ChapterLink } from "~/types";
import {
  toggleChapterSelection,
  toggleVolumeSelection,
} from "~/components/chapters/selection";
import "~/components/chapters/VolumeOption.css";

interface VolumeOptionProps {
  title: string;
  chapters: ChapterLink[];
  selectedUrls: Set<string>;
  onChange: (selectedUrls: Set<string>) => void;
  onEditChapter: (chapter: ChapterLink) => void;
  onDeleteChapter: (chapter: ChapterLink) => void;
}

export function VolumeOption({
  title,
  chapters,
  selectedUrls,
  onChange,
  onEditChapter,
  onDeleteChapter,
}: VolumeOptionProps) {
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
              aria-label={`Chọn ${chapter.title}`}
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
                aria-label={`Sửa nội dung ${chapter.title}`}
                onClick={() => onEditChapter(chapter)}
              >
                Sửa
              </button>
              <button
                className="chapter-delete"
                type="button"
                aria-label={`Xóa ${chapter.title}`}
                onClick={() => {
                  if (
                    window.confirm(
                      `Xóa chương "${chapter.title}" khỏi danh sách?`,
                    )
                  ) {
                    onDeleteChapter(chapter);
                  }
                }}
              >
                Xóa
              </button>
            </div>
          </div>
        ))}
      </div>
    </details>
  );
}
