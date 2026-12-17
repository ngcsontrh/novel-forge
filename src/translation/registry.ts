import { novelForgeEngineProvider } from "~/translation/providers/novelForgeEngine";
import type { TranslationProvider } from "~/translation/types";

const providers: readonly TranslationProvider[] = [novelForgeEngineProvider];

export const DEFAULT_TRANSLATION_PROVIDER_ID = novelForgeEngineProvider.id;

export function listTranslationProviders(): readonly TranslationProvider[] {
  return providers;
}

export function findTranslationProvider(
  id: string,
): TranslationProvider | undefined {
  return providers.find((provider) => provider.id === id);
}

export function requireTranslationProvider(id: string): TranslationProvider {
  const provider = findTranslationProvider(id);
  if (!provider) {
    throw new Error(`Unsupported translation provider: ${id}`);
  }
  return provider;
}
