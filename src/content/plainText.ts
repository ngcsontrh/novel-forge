export function htmlToText(content: string) {
  if (typeof DOMParser !== "undefined") {
    const document = new DOMParser().parseFromString(content, "text/html");
    document.body
      .querySelectorAll(
        "script, style, iframe, noscript, svg, canvas, audio, video, template",
      )
      .forEach((element) => element.remove());
    document.body.innerHTML = document.body.innerHTML
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<hr\s*\/?>/gi, "\n\n")
      .replace(
        /<\/(?:p|div|li|h[1-6]|blockquote|section|article|tr)\s*>/gi,
        "\n\n",
      );
    return document.body.textContent ?? "";
  }

  return content
    .replace(
      /<(script|style|iframe|noscript|svg|canvas|audio|video|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,
      "",
    )
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<hr\s*\/?>/gi, "\n\n")
    .replace(
      /<\/(?:p|div|li|h[1-6]|blockquote|section|article|tr)\s*>/gi,
      "\n\n",
    )
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_match, value: string) =>
      String.fromCodePoint(Number(value)),
    )
    .replace(/&#x([\da-f]+);/gi, (_match, value: string) =>
      String.fromCodePoint(Number.parseInt(value, 16)),
    );
}
