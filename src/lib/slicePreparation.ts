/** A latest-request queue: one cold slice at a time, with reusable GPU readiness. */
export class SlicePreparation {
  private readonly ready: Set<number>;
  private requested: number[];
  private committed: number[];
  private inFlight: number | null = null;

  constructor(initial: number[]) {
    this.ready = new Set(initial);
    this.requested = initial;
    this.committed = initial;
  }

  request(indices: number[]) {
    this.requested = indices;
  }

  takeNext(): number | null {
    if (this.inFlight !== null) return null;
    this.inFlight = this.requested.find((index) => !this.ready.has(index)) ?? null;
    return this.inFlight;
  }

  complete(index: number) {
    this.ready.add(index);
    if (this.inFlight === index) this.inFlight = null;
  }

  commit(): number[] | null {
    if (!this.requested.every((index) => this.ready.has(index))) return null;
    if (this.committed.length === this.requested.length && this.committed.every((index, rank) => index === this.requested[rank])) return null;
    this.committed = this.requested;
    return this.committed;
  }
}
