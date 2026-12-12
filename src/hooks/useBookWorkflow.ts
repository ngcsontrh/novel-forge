import { useEffect, useMemo, useRef, useState } from 'react'
import { DEFAULT_CRAWL_DELAY_MS, isSupportedBookUrl } from '~/config'
import { buildEpub, safeFilename } from '~/epub'
import { buildTextArchive, safeZipFilename } from '~/export/textArchive'
import { findInitialBookUrl, rememberBookUrl, saveBlob } from '~/services/browser'
import { loadSavedBook, loadStoredChapters, saveBook, saveStoredChapter } from '~/services/bookStorage'
import { crawlChapters } from '~/services/chapterCrawler'
import {
  PendingVerificationError,
  releaseResourceLoader,
  resumePendingRenderedHtml,
} from '~/services/resourceLoader'
import { requireSiteForBookUrl } from '~/sites'
import type { BookMetadata, Chapter, ChapterLink } from '~/types'

const INITIAL_METADATA: BookMetadata = {
  sourceUrl: '',
  title: '',
  author: '',
  description: '',
  tags: '',
  delayMs: DEFAULT_CRAWL_DELAY_MS,
  randomDelayMs: 0,
}

type ExportFormat = 'epub' | 'zip'

function errorMessage(reason: unknown, fallback: string) {
  return reason instanceof Error ? reason.message : fallback
}

export function useBookWorkflow() {
  const [metadata, setMetadata] = useState(INITIAL_METADATA)
  const [chapters, setChapters] = useState<ChapterLink[]>([])
  const [selectedChapterUrls, setSelectedChapterUrls] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [canResume, setCanResume] = useState(false)
  const downloadedChapters = useRef(new Map<string, Chapter>())
  const resumeOperation = useRef<'inspect' | 'download'>('inspect')
  const resumeExportFormat = useRef<ExportFormat>('epub')
  const initialized = useRef(false)

  const selectedChapters = useMemo(
    () => chapters.filter((chapter) => selectedChapterUrls.has(chapter.url)),
    [chapters, selectedChapterUrls],
  )
  const ready = Boolean(metadata.title.trim() && selectedChapterUrls.size && !loading)

  useEffect(() => {
    if (initialized.current) return
    initialized.current = true

    void findInitialBookUrl().then((sourceUrl) => {
      if (!sourceUrl) return
      setMetadata((current) => ({ ...current, sourceUrl }))
      if (isSupportedBookUrl(sourceUrl)) void inspect(sourceUrl)
    })
  }, [])

  function updateMetadata<K extends keyof BookMetadata>(key: K, value: BookMetadata[K]) {
    setMetadata((current) => ({ ...current, [key]: value }))
  }

  async function inspect(
    sourceUrl = metadata.sourceUrl,
    resumeVerification = false,
    refreshFromSource = false,
  ) {
    setLoading(true)
    setError('')
    setProgress(resumeVerification ? 'Đang tiếp tục xác minh…' : 'Đang đọc thông tin truyện…')
    try {
      if (resumeVerification) await resumePendingRenderedHtml()
      setCanResume(false)
      const site = requireSiteForBookUrl(sourceUrl.trim())
      const normalizedUrl = site.normalizeBookUrl(sourceUrl.trim())
      const savedBook = await loadSavedBook(normalizedUrl)
      const book = savedBook && !refreshFromSource
        ? savedBook
        : await site.readBook(normalizedUrl)
      if (!book.chapters.length) throw new Error('Không tìm thấy chương nào trên trang truyện.')

      if (!savedBook || refreshFromSource) await saveBook(normalizedUrl, book)
      setMetadata(book.metadata)
      setChapters(book.chapters)
      setSelectedChapterUrls(new Set(book.chapters.map((chapter) => chapter.url)))
      await rememberBookUrl(book.metadata.sourceUrl)
      setProgress(`Đã tìm thấy ${book.chapters.length} chương. Bạn có thể sửa metadata trước khi tải.`)
    } catch (reason) {
      setChapters([])
      setSelectedChapterUrls(new Set())
      setError(errorMessage(reason, 'Có lỗi khi đọc trang truyện.'))
      setCanResume(reason instanceof PendingVerificationError)
      if (reason instanceof PendingVerificationError) resumeOperation.current = 'inspect'
      setProgress('')
    } finally {
      await releaseResourceLoader()
      setLoading(false)
    }
  }

  async function download(format: ExportFormat = 'epub', resumeVerification = false) {
    resumeExportFormat.current = format
    setLoading(true)
    setError('')
    try {
      if (resumeVerification) await resumePendingRenderedHtml()
      setCanResume(false)
      const storedChapters = await loadStoredChapters(metadata.sourceUrl)
      downloadedChapters.current = new Map(storedChapters.map((chapter) => [chapter.url, chapter]))
      const storedCount = selectedChapters.filter((chapter) => downloadedChapters.current.has(chapter.url)).length
      const chaptersToCrawl = selectedChapters.filter((chapter) => !downloadedChapters.current.has(chapter.url))
      await crawlChapters(
        requireSiteForBookUrl(metadata.sourceUrl),
        chaptersToCrawl,
        metadata.delayMs,
        (completed, _total, chapter) => {
          setProgress(
            `Đang tải chương ${storedCount + completed + 1}/${selectedChapters.length}: ${chapter.title}`,
          )
        },
        metadata.randomDelayMs,
        async (chapter) => {
          downloadedChapters.current.set(chapter.url, chapter)
          await saveStoredChapter(metadata.sourceUrl, chapter)
        },
      )

      const crawled = selectedChapters
        .map((chapter) => downloadedChapters.current.get(chapter.url))
        .filter((chapter): chapter is Chapter => Boolean(chapter))
      if (crawled.length !== selectedChapters.length) {
        throw new Error('Một số chương chưa tải xong; hãy tiếp tục tải để thử lại.')
      }

      setProgress(format === 'epub' ? 'Đang đóng gói EPUB…' : 'Đang đóng gói các chương vào ZIP…')
      const blob = format === 'epub'
        ? await buildEpub(metadata, crawled)
        : await buildTextArchive(crawled)
      await saveBlob(
        blob,
        format === 'epub' ? safeFilename(metadata.title) : safeZipFilename(metadata.title),
      )
      setProgress(`Hoàn tất ${selectedChapters.length} chương.`)
    } catch (reason) {
      setError(errorMessage(reason, `Không thể tạo ${format === 'epub' ? 'EPUB' : 'ZIP'}.`))
      setCanResume(reason instanceof PendingVerificationError)
      if (reason instanceof PendingVerificationError) {
        resumeOperation.current = 'download'
      }
    } finally {
      await releaseResourceLoader()
      setLoading(false)
    }
  }

  function continueAfterVerification() {
    return resumeOperation.current === 'download'
      ? download(resumeExportFormat.current, true)
      : inspect(metadata.sourceUrl, true)
  }

  return {
    canResume,
    chapters,
    continueAfterVerification,
    download,
    error,
    inspect,
    loading,
    metadata,
    progress,
    ready,
    selectedChapterUrls,
    setError,
    setSelectedChapterUrls,
    updateMetadata,
  }
}
