const OPEN_CONTEXT_CHARS = " \t\r\u3000:：,，(（[【—–…‥・>”’」』";
const CLOSE_CONTEXT_CHARS = " \t\r\u3000.,!?;:…—–)）]】。，！？；：、」』";
const WHITESPACE_CHARS = " \t\r\u3000";

const MULTI_SPACE_REGEX = /[ \t]{2,}/g;
const SPACE_AFTER_OPEN_PUNCT_REGEX = /([“‘«「『【《([{（［｛])[ \t]+/g;
const SPACE_BEFORE_CLOSE_PUNCT_REGEX = /[ \t]+([”’»」』】》)\]}）］｝,.!?;:])/g;
const MISSING_SPACE_BEFORE_OPEN_QUOTE_REGEX = /([:,;!?])([“‘])/g;
const MISSING_SPACE_AFTER_CLOSE_QUOTE_REGEX = /([”’])(\p{L})/gu;
const EXCESS_BLANK_LINES_REGEX = /\n{3,}/g;
const LETTER_OR_DIGIT_REGEX = /[\p{L}\p{N}]/u;
const LOWERCASE_LETTER_REGEX = /\p{Ll}/u;
const WHITESPACE_CHAR_REGEX = /\s/;

const ANY_QUOTE_CHARS = new Set([
  '"',
  "＂",
  "'",
  "＇",
  "“",
  "”",
  "‘",
  "’",
  "「",
  "」",
  "『",
  "』",
]);

const SOURCE_OPEN_QUOTES = new Set(["“", '"', "「", "『"]);
const SOURCE_CLOSE_QUOTES = new Set(["”", '"', "」", "』"]);
const DIALOGUE_PREV_PUNCT = new Set([":", ".", "!", "?", "—"]);

type QuoteRole = "O" | "C" | "U";

/**
 * Formats novel text by cleaning quotes, brackets, punctuation spacing,
 * dialogue capitalization on every line, and normalizing paragraph line breaks.
 */
export function formatNovelText(text: string, sourceText?: string): string {
  if (!text) return text;

  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const sourceLines =
    sourceText !== undefined
      ? sourceText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n")
      : undefined;

  for (let i = 0; i < lines.length; i++) {
    const srcLine =
      sourceLines !== undefined && i < sourceLines.length
        ? sourceLines[i]
        : undefined;
    lines[i] = cleanNovelLine(lines[i], srcLine);
  }

  return formatChapterText(lines.join("\n"));
}

/**
 * Normalizes CRLF/CR to LF, trims every line, collapses 3+ consecutive
 * newlines to a single blank line (`\n\n`), and trims outer whitespace.
 */
export function formatChapterText(text: string): string {
  if (!text) return text;

  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    lines[i] = lines[i].trim();
  }

  return lines.join("\n").replace(EXCESS_BLANK_LINES_REGEX, "\n\n").trim();
}

/**
 * Normalizes nested quotes, balances missing quotes, trims stray
 * quote/punctuation spaces, and capitalizes dialogue starts on a single line.
 */
export function cleanNovelLine(line: string, sourceLine?: string): string {
  if (!line.trim()) return "";

  let s = line.trim();

  // 1. Convert straight/fullwidth/CJK quotes into nested curly quotes (“... ‘...’ ...”).
  s = normalizeNestedQuotes(s);

  // 2. Balance missing opening/closing quotes on this line.
  s = balancePairedQuotes(s, "“", "”");
  s = balancePairedQuotes(s, "‘", "’");

  // 3. If source line was wrapped in dialogue quotes, recover dropped outer quotes.
  if (sourceLine && sourceLine.trim()) {
    const srcTrim = sourceLine.trim();
    const srcStartsDouble = SOURCE_OPEN_QUOTES.has(srcTrim[0]);
    const srcEndsDouble = SOURCE_CLOSE_QUOTES.has(srcTrim[srcTrim.length - 1]);
    if (srcStartsDouble && srcEndsDouble && !s.includes("“")) {
      s = `“${s}”`;
    }
  }

  // 4. Remove spaces right after opening quotes/brackets and before closing quotes/punctuation.
  s = s.replace(SPACE_AFTER_OPEN_PUNCT_REGEX, "$1");
  s = s.replace(SPACE_BEFORE_CLOSE_PUNCT_REGEX, "$1");

  // 5. Ensure spaces after colon/comma before opening quote, and after closing quote before letter.
  s = s.replace(MISSING_SPACE_BEFORE_OPEN_QUOTE_REGEX, "$1 $2");
  s = s.replace(MISSING_SPACE_AFTER_CLOSE_QUOTE_REGEX, "$1 $2");

  // 6. Collapse repeated spaces.
  s = s.replace(MULTI_SPACE_REGEX, " ");

  // 7. Capitalize first letter inside an opening dialogue quote at start of line or after punctuation.
  s = capitalizeDialogueStarts(s);

  return s.trim();
}

function classifyQuoteRole(
  prev: string | undefined,
  next: string | undefined,
): QuoteRole {
  const canOpen =
    (prev === undefined || OPEN_CONTEXT_CHARS.includes(prev)) &&
    next !== undefined &&
    !WHITESPACE_CHARS.includes(next);
  const canClose =
    (next === undefined || CLOSE_CONTEXT_CHARS.includes(next)) &&
    prev !== undefined &&
    !WHITESPACE_CHARS.includes(prev);

  if (canOpen && !canClose) return "O";
  if (canClose && !canOpen) return "C";
  return "U";
}

function normalizeNestedQuotes(s: string): string {
  let hasAnyQuote = false;
  for (let i = 0; i < s.length; i++) {
    if (ANY_QUOTE_CHARS.has(s[i])) {
      hasAnyQuote = true;
      break;
    }
  }
  if (!hasAnyQuote) return s;

  const n = s.length;

  // Pre-classify straight/fullwidth double quotes by surrounding context.
  const doubleRoles = new Map<number, QuoteRole>();
  for (let i = 0; i < n; i++) {
    const ch = s[i];
    if (ch !== '"' && ch !== "＂") continue;
    const prev = i > 0 ? s[i - 1] : undefined;
    const next = i + 1 < n ? s[i + 1] : undefined;
    doubleRoles.set(i, classifyQuoteRole(prev, next));
  }

  // Pre-classify straight/fullwidth single quotes (ignoring apostrophes like don't).
  const singleIndices: number[] = [];
  const singleRoles: QuoteRole[] = [];
  for (let i = 0; i < n; i++) {
    const ch = s[i];
    if (ch !== "'" && ch !== "＇") continue;
    const prev = i > 0 ? s[i - 1] : undefined;
    const next = i + 1 < n ? s[i + 1] : undefined;
    if (
      prev !== undefined &&
      next !== undefined &&
      LETTER_OR_DIGIT_REGEX.test(prev) &&
      LETTER_OR_DIGIT_REGEX.test(next)
    ) {
      continue;
    }
    singleIndices.push(i);
    singleRoles.push(classifyQuoteRole(prev, next));
  }

  const singleMap = new Map<number, QuoteRole>();
  let singleOpen = false;
  for (let i = 0; i < singleIndices.length; i++) {
    let role = singleRoles[i];
    if (role === "U") {
      role = singleOpen ? "C" : "O";
    }
    singleMap.set(singleIndices[i], role);
    singleOpen = role === "O";
  }

  // Walk the line tracking quote nesting depth: depth 0 uses “...”, nested depth >= 1 uses ‘...’.
  let remainingExplicitCloses = 0;
  for (let i = 0; i < n; i++) {
    const ch = s[i];
    if (ch === "”" || ch === "」" || ch === "』") {
      remainingExplicitCloses++;
    }
  }

  const out: string[] = [];
  let depth = 0;
  let straightDoubleDepth = 0;

  for (let i = 0; i < n; i++) {
    const c = s[i];
    if (c === "“" || c === "「" || c === "『") {
      out.push(depth === 0 ? "“" : "‘");
      depth++;
    } else if (c === "”" || c === "」" || c === "』") {
      remainingExplicitCloses = Math.max(0, remainingExplicitCloses - 1);
      out.push(depth <= 1 ? "”" : "’");
      depth = Math.max(0, depth - 1);
    } else if (c === '"' || c === "＂") {
      let role = doubleRoles.get(i)!;
      if (role === "U") {
        if (depth === 0) {
          role = "O";
        } else if (straightDoubleDepth > 0) {
          role = "C";
        } else {
          role = remainingExplicitCloses >= depth ? "O" : "C";
        }
      }

      if (role === "O") {
        out.push(depth === 0 ? "“" : "‘");
        depth++;
        straightDoubleDepth++;
      } else {
        out.push(depth <= 1 ? "”" : "’");
        depth = Math.max(0, depth - 1);
        straightDoubleDepth = Math.max(0, straightDoubleDepth - 1);
      }
    } else if (singleMap.has(i)) {
      out.push(singleMap.get(i) === "O" ? "‘" : "’");
    } else {
      out.push(c);
    }
  }

  return out.join("");
}

function balancePairedQuotes(s: string, open: string, close: string): string {
  let openCount = 0;
  let closeCount = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === open) openCount++;
    else if (s[i] === close) closeCount++;
  }

  if (openCount === closeCount) return s;

  if (openCount > closeCount) {
    const missing = openCount - closeCount;
    return s.trimEnd() + close.repeat(missing);
  }

  const missingOpen = closeCount - openCount;
  let result = s;
  for (let m = 0; m < missingOpen; m++) {
    const firstClose = result.indexOf(close);
    const colonBefore =
      firstClose > 0 ? result.lastIndexOf(":", firstClose) : -1;
    if (colonBefore >= 0 && colonBefore + 1 < firstClose) {
      let insertAt = colonBefore + 1;
      while (
        insertAt < result.length &&
        WHITESPACE_CHAR_REGEX.test(result[insertAt])
      ) {
        insertAt++;
      }
      result = result.slice(0, insertAt) + open + result.slice(insertAt);
    } else {
      result = open + result;
    }
  }
  return result;
}

function capitalizeDialogueStarts(s: string): string {
  const chars = Array.from(s);
  for (let i = 0; i < chars.length - 1; i++) {
    if (chars[i] !== "“" && chars[i] !== "‘") continue;

    const atStart = i === 0;
    let afterPunct = false;
    if (!atStart) {
      let prev = i - 1;
      while (prev >= 0 && WHITESPACE_CHAR_REGEX.test(chars[prev])) {
        prev--;
      }
      if (prev < 0 || DIALOGUE_PREV_PUNCT.has(chars[prev])) {
        afterPunct = true;
      }
    }

    if ((atStart || afterPunct) && LOWERCASE_LETTER_REGEX.test(chars[i + 1])) {
      chars[i + 1] = chars[i + 1].toUpperCase();
    }
  }
  return chars.join("");
}
