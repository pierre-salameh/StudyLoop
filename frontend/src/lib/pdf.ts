import * as pdfjsLib from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl

interface RawItem {
  str: string
  dir?: string
  transform: number[]
  width: number
  height: number
}

interface Piece {
  str: string
  x: number
  y: number
  width: number
  height: number
  rtl: boolean
}

export interface PdfPage {
  page: number
  text: string
}

export interface PdfDocumentInfo {
  numPages: number
  pages: PdfPage[]
}

const isRawItem = (item: unknown): item is RawItem =>
  typeof item === 'object' &&
  item !== null &&
  'str' in item &&
  'transform' in item

const mostlyArabic = (text: string) => {
  const arabic = (text.match(/[\u0600-\u06FF\u0750-\u077F]/g) ?? []).length
  const latin = (text.match(/[A-Za-z]/g) ?? []).length

  return arabic > latin
}

// يحوّل قطع النص في سطر واحد إلى نص مرتب، مع مراعاة السطور العربية التي تُقرأ من اليمين
function lineText(line: Piece[]): string {
  const rtlCount = line.filter((p) => p.rtl).length
  const rtl =
    rtlCount > line.length / 2 ||
    (rtlCount === 0 && mostlyArabic(line.map((p) => p.str).join('')))

  const sorted = [...line].sort((a, b) => (rtl ? b.x - a.x : a.x - b.x))

  // داخل السطر العربي نُبقي مقاطع اللاتينية (مثل Side Effects) بترتيبها من اليسار إلى اليمين
  const ordered: Piece[] = []
  let run: Piece[] = []

  const flush = () => {
    ordered.push(...run.reverse())
    run = []
  }

  for (const piece of sorted) {
    if (rtl && !piece.rtl) {
      run.push(piece)
    } else {
      flush()
      ordered.push(piece)
    }
  }

  flush()

  let text = ''

  ordered.forEach((piece, i) => {
    if (i > 0) {
      const prev = ordered[i - 1]
      const gap = Math.max(
        piece.x - (prev.x + prev.width),
        prev.x - (piece.x + piece.width),
      )

      if (gap > prev.height * 0.15 && !text.endsWith(' ') && !piece.str.startsWith(' ')) {
        text += ' '
      }
    }

    text += piece.str
  })

  return text
}

// يحوّل عناصر صفحة واحدة إلى فقرات: كل فقرة في سطر
function readPage(items: RawItem[]): string {
  const pieces: Piece[] = items
    .filter((item) => item.str.trim() !== '')
    .map((item) => ({
      str: item.str,
      x: item.transform[4],
      y: item.transform[5],
      width: item.width,
      height: item.height || Math.abs(item.transform[3]) || 10,
      rtl: item.dir === 'rtl',
    }))
    .sort((a, b) => b.y - a.y)

  const lines: Piece[][] = []

  for (const piece of pieces) {
    const line = lines[lines.length - 1]

    if (line && Math.abs(line[0].y - piece.y) <= piece.height * 0.5) {
      line.push(piece)
    } else {
      lines.push([piece])
    }
  }

  const heights = lines.map((line) => line[0].height).sort((a, b) => a - b)
  const median = heights[Math.floor(heights.length / 2)] || 10

  const paragraphs: string[] = []
  let current: string[] = []
  let previousY: number | null = null

  for (const line of lines) {
    const text = lineText(line).trim()

    // نتجاهل الأسطر الفارغة وأرقام الصفحات
    if (text === '' || /^\d{1,4}$/.test(text)) continue

    const y = line[0].y
    const gap = previousY === null ? 0 : previousY - y
    const startsItem = /^(?:[•▪●◦\-–—]|\d+[.)]|[A-Za-z][.)])\s/.test(text)

    // فقرة جديدة عند فراغ عمودي أكبر من المعتاد أو عند بداية بند في قائمة
    if (current.length > 0 && (gap > median * 1.7 || startsItem)) {
      paragraphs.push(current.join(' '))
      current = []
    }

    current.push(text)
    previousY = y
  }

  if (current.length > 0) paragraphs.push(current.join(' '))

  return paragraphs.join('\n').replace(/[ \t]+/g, ' ')
}
// بعض ملفات PDF العربية تستعمل حروفاً فارسية أو أردية بدل نظيراتها العربية.
// نوحّدها ليفهمها النموذج ويطابقها فحص الاقتباس. وتُزال المسافة التي تسبق تشكيلة منفصلة.
const LETTER_VARIANTS: Record<string, string> = { 'ھ': 'ه', 'ہ': 'ه', 'ە': 'ه', 'ک': 'ك' }

const unifyArabicLetters = (text: string) =>
  text
    .replace(/[ھہەک]/g, (ch) => LETTER_VARIANTS[ch] ?? ch)
    .replace(/ۃ/g, 'ة')
    .replace(/ی(?=\p{L})/gu, 'ي')
    .replace(/\s+([\u064B-\u0652])/g, '$1')

export async function extractPdf(
  file: File,
  onProgress?: (done: number, total: number) => void,
): Promise<PdfDocumentInfo> {
  const data = new Uint8Array(await file.arrayBuffer())
  const pdf = await pdfjsLib.getDocument({ data }).promise
  const pages: PdfPage[] = []

  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n)
    const content = await page.getTextContent()
    const items = (content.items as unknown[]).filter(isRawItem)

    // NFKC يحوّل أشكال الحروف العربية الموصولة (Presentation Forms) إلى الحروف الأصلية
    pages.push({ page: n, text: unifyArabicLetters(readPage(items).normalize('NFKC')) })
    onProgress?.(n, pdf.numPages)
  }

  return { numPages: pdf.numPages, pages }
}