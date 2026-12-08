/** Petit magasin observable, compatible avec useSyncExternalStore. */
export class Store<T> {
  private listeners = new Set<() => void>();

  constructor(private snapshot: T) {}

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  readonly getSnapshot = (): T => this.snapshot;

  protected set(next: T): void {
    this.snapshot = next;
    for (const l of this.listeners) l();
  }
}
