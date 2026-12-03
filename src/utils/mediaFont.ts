export function mediaFontFamilyName(id: number): string {
  return `bydreamy-media-${id}`;
}

export function mediaFontFamily(id: number): string {
  return `${mediaFontFamilyName(id)}, sans-serif`;
}

export function mediaFontId(value: string): number | undefined {
  const match = /^bydreamy-media-(\d+),\s*sans-serif$/.exec(value);
  return match ? Number(match[1]) : undefined;
}