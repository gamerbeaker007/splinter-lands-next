export function createPageLoadErrors() {
  const entries = new Map<string, string>();
  const listeners = new Set<() => void>();
  let errors: string[] = [];

  function update() {
    const next = [...new Set(entries.values())];
    if (
      next.length === errors.length &&
      next.every((value, i) => value === errors[i])
    ) {
      return;
    }
    errors = next;
    listeners.forEach((listener) => listener());
  }

  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => errors,
    set(owner: string, message: string) {
      entries.set(owner, message);
      update();
    },
    remove(owner: string) {
      entries.delete(owner);
      update();
    },
  };
}
