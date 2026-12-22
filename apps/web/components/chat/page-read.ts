export const PAGE_TRIES = 4;

const pause = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

export async function readPage<T>(load: () => Promise<T>, apply: (page: T) => void, live: () => boolean, wait: (ms: number) => Promise<void> = pause, failed: () => void = () => {}) {
  for (let attempt = 1; attempt <= PAGE_TRIES; attempt++) {
    try {
      const page = await load();
      if (live()) apply(page);
      return;
    } catch {
      if (!live()) return;
      if (attempt === PAGE_TRIES) return failed();
      await wait(attempt * 750);
    }
  }
}
