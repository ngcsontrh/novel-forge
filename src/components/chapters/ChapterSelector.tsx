import type { ChapterLink } from "~/types";
import { groupChaptersByVolume } from "~/components/chapters/selection";
import { VolumeOption } from "~/components/chapters/VolumeOption";
import { useI18n } from "~/i18n/context";
import "~/components/chapters/ChapterSelector.css";

interface ChapterSelectorProps {
  chapters: ChapterLink[];
  selectedUrls: Set<string>;
  disabled: boolean;
  onChange: (selectedUrls: Set<string>) => void;
  onEditChapter: (chapter: ChapterLink) => void;
  onDeleteChapter: (chapter: ChapterLink) => void;
  onFormatSelected: () => void;
}

export function ChapterSelector({
  chapters,
  selectedUrls,
  disabled,
  onChange,
  onEditChapter,
  onDeleteChapter,
  onFormatSelected,
}: ChapterSelectorProps) {
  const { t } = useI18n();
  const volumes = groupChaptersByVolume(chapters);

  return (
    <section className="card chapter-options">
      <div className="section-title chapter-heading">
        <div>
          <h2>{t.chapters.sectionTitle}</h2>
          <p>
            {t.chapters.selectedSummary(selectedUrls.size, chapters.length)}
          </p>
        </div>
        <div className="chapter-actions">
          <button
            type="button"
            disabled={disabled}
            onClick={() =>
              onChange(new Set(chapters.map((chapter) => chapter.url)))
            }
          >
            {t.chapters.selectAll}
          </button>
          <button
            type="button"
            disabled={disabled}
            onClick={() => onChange(new Set())}
          >
            {t.chapters.deselectAll}
          </button>
          <button
            type="button"
            disabled={disabled || selectedUrls.size === 0}
            onClick={onFormatSelected}
          >
            {t.chapters.formatSelected}
          </button>
        </div>
      </div>
      <div className="volume-list">
        {volumes.map((volume) => (
          <VolumeOption
            key={volume.title}
            title={volume.title}
            chapters={volume.chapters}
            selectedUrls={selectedUrls}
            disabled={disabled}
            onChange={onChange}
            onEditChapter={onEditChapter}
            onDeleteChapter={onDeleteChapter}
          />
        ))}
      </div>
    </section>
  );
}
