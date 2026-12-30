import { timingSafeEqual, createHash } from 'node:crypto';
// Compare the key the page sent with REPORT_AUTH_KEY (constant-time).
export function authorized(sent, expected) {
  if (!expected || !sent) return false;
  const h = s => createHash('sha256').update(String(s)).digest();
  return timingSafeEqual(h(sent), h(expected));
}
