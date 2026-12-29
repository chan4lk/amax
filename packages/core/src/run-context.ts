import { AsyncLocalStorage } from "node:async_hooks";

const store = new AsyncLocalStorage<string>();

/** Runs a workflow step's function knowing its run, so a write inside can say which run it came from (207 AC-9). */
export const withRun = <T>(runId: string, fn: () => Promise<T>) => store.run(runId, fn);

/** The workflow run this code is executing in, if any. */
export const currentRunId = () => store.getStore() ?? null;
