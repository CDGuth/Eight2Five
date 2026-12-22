import type { PansManagerRuntime } from "../manager-context";

// Hardware transactions often finish with a repository write after BLE closes.
const pending = new WeakMap<PansManagerRuntime, Set<Promise<unknown>>>();
const closing = new WeakSet<PansManagerRuntime>();

export function trackRuntimeAction<T>(
  runtime: PansManagerRuntime | undefined,
  action: () => T,
): T {
  if (!runtime) return action();
  if (closing.has(runtime)) throw new Error("Manager is shutting down.");
  const result = action();
  if (result instanceof Promise) {
    const work = pending.get(runtime) ?? new Set<Promise<unknown>>();
    pending.set(runtime, work);
    work.add(result);
    const finish = () => work.delete(result);
    result.then(finish, finish);
  }
  return result;
}

export async function closePansManagerRuntime(runtime: PansManagerRuntime) {
  const failures: unknown[] = [];
  const attempt = async (step: () => unknown) => {
    try {
      await step();
    } catch (error) {
      failures.push(error);
    }
  };
  await attempt(() => runtime.discovery.stop());
  // Child cleanup can enqueue a final log close during provider unmount.
  const work = pending.get(runtime);
  while (work?.size) await Promise.allSettled([...work]);
  closing.add(runtime);
  await attempt(() => runtime.sessions.closeAll());
  await attempt(() => runtime.logs.flush());
  await attempt(() => runtime.closeStorage());
  if (failures.length) throw failures[0];
}
