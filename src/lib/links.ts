/**
 * The app's only external entry points: reminder taps, the widget and the "read first" screen all open
 * bibleapp://read. A link can only choose a screen to show; nothing reached through a link completes a day, changes
 * the lock or touches purchases (see __tests__/link-safety.test.ts).
 */
export const READ_URL = 'bibleapp://read';

export type LinkRoute = '/read';

export function routeForLink(url: unknown): LinkRoute | null {
  if (typeof url !== 'string') return null;
  const m = /^bibleapp:\/\/\/?([a-z]+)\/?(?:[?#].*)?$/i.exec(url.trim());
  return m && m[1].toLowerCase() === 'read' ? '/read' : null;
}
