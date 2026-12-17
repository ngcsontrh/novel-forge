import "~/App.css";
import { useState } from "react";
import { BookMetadataForm } from "~/components/book";
import { ChapterEditor, ChapterSelector } from "~/components/chapters";
import { EpubOptionsCard, ExportActions } from "~/components/export";
import { EditHistoryDialog } from "~/components/history";
import { AppHeader, StatusBanner } from "~/components/layout";
import { BookSourceCard } from "~/components/source";
import { useBookWorkflow } from "~/hooks/useBookWorkflow";
import { useEpubOptions } from "~/hooks/useEpubOptions";
import { useTheme } from "~/hooks/useTheme";
import type { Chapter, ChapterLink } from "~/types";

function App() {
  const [editingChapter, setEditingChapter] = useState<Chapter>();
  const {
    preference,
    setPreference,
    ready: themeReady,
    error: themeError,
  } = useTheme();
  const { options: epubOptions, updateOption: updateEpubOption } =
    useEpubOptions();
  const { draft, status, history, actions } = useBookWorkflow(epubOptions);

  async function openChapterEditor(chapter: ChapterLink) {
    const loadedChapter = await actions.loadChapterForEditing(chapter);
    if (loadedChapter) setEditingChapter(loadedChapter);
  }

  function handleDeleteChapter(chapter: ChapterLink) {
    actions.deleteChapter(chapter);
    if (editingChapter?.url === chapter.url) setEditingChapter(undefined);
  }

  const canSaveEdition = Boolean(
    !status.loading &&
    draft.metadata.title.trim() &&
    draft.selectedChapterUrls.size > 0,
  );

  return (
    <main className="app">
      <AppHeader
        themePreference={preference}
        themeReady={themeReady}
        onThemeChange={(value) => void setPreference(value)}
      />

      <StatusBanner
        loading={status.loading}
        progress={status.progress}
        error={status.error || themeError}
      />

      <BookSourceCard
        sourceUrl={draft.metadata.sourceUrl}
        loading={status.loading}
        canResume={status.canResume}
        usingImportedEpub={draft.usingImportedEpub}
        onSourceUrlChange={(url) => {
          actions.switchToUrlSource();
          actions.updateMetadata("sourceUrl", url);
        }}
        onInspect={() =>
          void actions.inspect(draft.metadata.sourceUrl, false, true)
        }
        onResumeVerification={() => void actions.continueAfterVerification()}
        onReadEpub={(file) => void actions.readUploadedEpub(file)}
      />

      <BookMetadataForm
        chapterCount={draft.chapters.length}
        metadata={draft.metadata}
        onChange={actions.updateMetadata}
        onError={status.setError}
        usingImportedEpub={draft.usingImportedEpub}
      />

      {draft.chapters.length > 0 && (
        <ChapterSelector
          chapters={draft.chapters}
          selectedUrls={draft.selectedChapterUrls}
          onChange={actions.updateSelectedChapterUrls}
          onEditChapter={(chapter) => void openChapterEditor(chapter)}
          onDeleteChapter={handleDeleteChapter}
        />
      )}

      {editingChapter && (
        <ChapterEditor
          key={editingChapter.url}
          chapter={editingChapter}
          loading={status.loading}
          onClose={() => setEditingChapter(undefined)}
          onSave={actions.saveChapterEdit}
        />
      )}

      <EpubOptionsCard
        options={epubOptions}
        disabled={status.loading}
        onChange={updateEpubOption}
      />

      <ExportActions
        loading={status.loading}
        canSaveEdition={canSaveEdition}
        canExport={draft.canExport}
        usingImportedEpub={draft.usingImportedEpub}
        onCompleteEditing={() => void actions.completeEditing()}
        onDownload={(format) => void actions.download(format)}
        onOpenHistory={() => void history.open()}
      />

      {history.isOpen && (
        <EditHistoryDialog
          entries={history.entries}
          loading={status.loading}
          canOverwrite={canSaveEdition}
          onClose={history.close}
          onRestore={history.restore}
          onOverwrite={(id) => void history.overwriteEntry(id)}
          onDelete={(id) => void history.deleteEntry(id)}
        />
      )}
    </main>
  );
}

export default App;
