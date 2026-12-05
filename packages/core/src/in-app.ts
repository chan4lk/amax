/** One rule for a link that must stay on amax (159 review round 1): a path from the site root, never `//host`, `/\host`, a scheme or a control character. */
export const inApp = (url: string) => /^\/(?![/\\])[^\s\x00-\x1f\x7f]*$/.test(url);
