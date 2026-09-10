const CUTOUT_BY_SLUG: Record<string, string> = {
  "shivaji-maharaj": "/avatars/shivaji-maharaj-full-body-transparent.png",
  "rani-laxmi-bai": "/avatars/rani-laxmi-bai-full-body-transparent.png",
  "sage-sandipani": "/avatars/sage-sandipani-full-body-transparent.png",
};

export function getAvatarCutoutUrl(slug: string): string | undefined {
  return CUTOUT_BY_SLUG[slug];
}
