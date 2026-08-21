/**
 * 60s cooldown debouncer per camera.
 * Prevents flood of duplicate emergency notices while updating evidence and active threat timeline.
 */
export class AlertDebouncer {
  private readonly lastEmitted = new Map<string, number>();

  constructor(private readonly cooldownMs: number = 60_000) {}

  shouldEmit(key: string, now: number = Date.now()): boolean {
    const previous = this.lastEmitted.get(key) || 0;
    if (now - previous < this.cooldownMs) {
      return false;
    }
    this.lastEmitted.set(key, now);
    return true;
  }

  reset(key: string): void {
    this.lastEmitted.delete(key);
  }
}
