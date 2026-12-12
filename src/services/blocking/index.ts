import { loadNative } from '../../../modules/bible-blocker';
import { createAndroidBlocking } from './android';
import { createIosBlocking } from './ios';
import { mockBlocking } from './mock';
import type { BlockingService } from './types';

export * from './types';
export { createAndroidBlocking, createIosBlocking, mockBlocking };

/** The real adapter when the native module is linked (dev/prod builds); otherwise the mock (web, Expo Go, tests). */
export function createBlockingService(native = loadNative()): BlockingService {
  if (native.android) return createAndroidBlocking(native.android);
  if (native.ios) return createIosBlocking(native.ios);
  return mockBlocking;
}

export const blocking: BlockingService = createBlockingService();
