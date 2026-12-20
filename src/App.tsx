import "~/App.css";
import { useState } from "react";
import { BookMetadataForm } from "~/components/book";
import { ChapterEditor, ChapterSelector } from "~/components/chapters";
import { EpubOptionsCard, ExportActions } from "~/components/export";
import { EditHistoryDialog } from "~/components/history";
import { AppHeader, StatusBanner } from "~/components/layout";
import { BookSourceCard } from "~/components/source";
import { TranslationCard } from "~/components/translation";
import { useBookWorkflow } from "~/hooks/useBookWorkflow";
import { useEpubOptions } from "~/hooks/useEpubOptions";
import { useLocale } from "~/hooks/useLocale";
import { useTheme } from "~/hooks/useTheme";
import { useTranslation } from "~/hooks/useTranslation";
import { I18nProvider } from "~/i18n/I18nProvider";
import type { Chapter, ChapterLink } from "~/types";

function App() {
  const [editingChapter, setEditingChapter] = useState<Chapter>();
  const localeState = useLocale();
  const {
    preference,
    setPreference,
    ready: themeReady,
    error: themeError,
  } = useTheme();
  const { options: epubOptions, updateOption: updateEpubOption } =
    useEpubOptions();
  const translation = useTranslation();
  const resolvedEpubOptions = {
    ...epubOptions,
    language:
      epubOptions.language === "auto"
        ? localeState.locale
        : epubOptions.language,
  };
  const { draft, status, history, actions } = useBookWorkflow(
    localeState.locale,
    resolvedEpubOptions,
  );

  async function openChapterEditor(chapter: ChapterLink) {
    const loadedChapter = await actions.loadChapterForEditing(chapter);
    if (loadedChapter) setEditingChapter(loadedChapter);
  }

  function handleDeleteChapter(chapter: ChapterLink) {
    actions.deleteChapter(chapter);
    if (editingChapter?.url === chapter.url) setEditingChapter(undefined);
  }

  function getTranslationTarget() {
    if (
      !translation.isReady ||
      !translation.selectedModel ||
      !translation.sourceLanguage
    ) {
      return undefined;
    }
    return {
      provider: translation.provider,
      config: { baseUrl: translation.baseUrl },
      model: translation.selectedModel,
      sourceLanguage: translation.sourceLanguage,
      targetLanguage: translation.targetLanguage,
      batchSize: translation.batchSize,
    };
  }

  async function handleTranslateChapter(chapter: Chapter) {
    const target = getTranslationTarget();
    if (!target) return undefined;
    return actions.translateSingleChapter(chapter, target);
  }

  function handleBatchTranslate() {
    const target = getTranslationTarget();
    if (!target) return;
    void actions.translateSelectedChapters(target);
  }

  const canSaveEdition = Boolean(
    !status.loading &&
    draft.metadata.title.trim() &&
    draft.selectedChapterUrls.size > 0,
  );

  return (
    <I18nProvider {...localeState}>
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
          disabled={status.loading}
          onChange={actions.updateMetadata}
          onError={status.setError}
          usingImportedEpub={draft.usingImportedEpub}
        />

        {draft.chapters.length > 0 && (
          <ChapterSelector
            chapters={draft.chapters}
            selectedUrls={draft.selectedChapterUrls}
            disabled={status.loading}
            onChange={actions.updateSelectedChapterUrls}
            onEditChapter={(chapter) => void openChapterEditor(chapter)}
            onDeleteChapter={handleDeleteChapter}
            onFormatSelected={() => void actions.formatSelectedChapters()}
          />
        )}

        {editingChapter && (
          <ChapterEditor
            key={editingChapter.url}
            chapter={editingChapter}
            loading={status.loading}
            canTranslate={translation.isReady}
            onClose={() => setEditingChapter(undefined)}
            onSave={actions.saveChapterEdit}
            onTranslate={handleTranslateChapter}
          />
        )}

        <TranslationCard
          providers={translation.providers}
          provider={translation.provider}
          baseUrl={translation.baseUrl}
          batchSize={translation.batchSize}
          sourceLanguage={translation.sourceLanguage}
          targetLanguage={translation.targetLanguage}
          connectionStatus={translation.connectionStatus}
          availableModels={translation.availableModels}
          selectedModelKey={translation.selectedModelKey}
          healthError={translation.healthError}
          isReady={translation.isReady}
          loading={status.loading}
          selectedChapterCount={draft.selectedChapterUrls.size}
          onProviderChange={translation.setProviderId}
          onBaseUrlChange={translation.setBaseUrl}
          onBatchSizeChange={translation.setBatchSize}
          onSourceLanguageChange={translation.setSourceLanguage}
          onTargetLanguageChange={translation.setTargetLanguage}
          onCheckHealth={() => void translation.checkHealth()}
          onModelChange={translation.setSelectedModelKey}
          onBatchTranslate={handleBatchTranslate}
        />

        <EpubOptionsCard
          options={epubOptions}
          disabled={status.loading}
          selectedChapterCount={draft.selectedChapterUrls.size}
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
    </I18nProvider>
  );
}

export default App;
