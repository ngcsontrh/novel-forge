import { formatPartNumber } from "~/epub/split";

function safeBaseFilename(title: string): string {
  return title.replace(/[<>:"/\\|?*\p{Cc}]/gu, "").trim() || "truyen";
}

export function safeFilename(title: string) {
  return `${safeBaseFilename(title)}.epub`;
}

export function safePartFilename(
  title: string,
  partNumber: number,
  totalParts: number,
): string {
  if (totalParts <= 1) return safeFilename(title);
  return `${safeBaseFilename(title)} - ${formatPartNumber(partNumber, totalParts)}.epub`;
}
