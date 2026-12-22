export const NOT_THROUGH = "That didn't go through. Try again.";

export async function whileBusy<T>(setBusy: (busy: boolean) => void, run: () => Promise<T>): Promise<T | { ok: false; error: string }> {
  setBusy(true);
  try {
    return await run();
  } catch {
    return { ok: false, error: NOT_THROUGH };
  } finally {
    setBusy(false);
  }
}
