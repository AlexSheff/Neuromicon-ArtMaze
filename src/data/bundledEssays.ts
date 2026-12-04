const BUNDLED_ESSAYS_GLOB = import.meta.glob('../../content/art/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

export const BUNDLED_ESSAYS_BY_FILE: Record<string, string> = Object.fromEntries(
  Object.entries(BUNDLED_ESSAYS_GLOB).map(([fullPath, raw]) => {
    const fileName = fullPath.split('/').pop() || fullPath;
    return [fileName, raw];
  })
);

export function sanitizeEssayMarkdown(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/^```[^\n]*$/gm, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*---+\s*$/gm, '· · ·')
    .replace(/\*\*([^*\n]+)\*\*/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function getBundledEssayText(essayFileOrUrl?: string): string {
  if (!essayFileOrUrl) return '';
  const fileName = essayFileOrUrl.split('/').pop()?.split('?')[0];
  if (!fileName) return '';
  const raw = BUNDLED_ESSAYS_BY_FILE[fileName];
  return raw ? sanitizeEssayMarkdown(raw) : '';
}
