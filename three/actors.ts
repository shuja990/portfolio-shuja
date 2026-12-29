/** Small helper for telling a scene as a script: `await roll(...)`, `await wait(...)`. */
export class Stopped extends Error {}

type Task = { step: (dt: number) => boolean; done: () => void; stop: (e: Error) => void }

export class Actors {
  private tasks = new Set<Task>()
  /** Everything runs this many times faster, used to catch up with the real events. */
  pace = 1

  /** Calls `step` on every frame until it returns true. */
  until(step: (dt: number) => boolean): Promise<void> {
    return new Promise((done, stop) => this.tasks.add({ step, done, stop }))
  }
  wait(seconds: number) {
    let left = seconds
    return this.until((dt) => (left -= dt) <= 0)
  }
  /** Goes from 0 to 1. */
  tween(seconds: number, draw: (t: number) => void, ease: (t: number) => number = (t) => t) {
    let t = 0
    return this.until((dt) => {
      t = Math.min(1, t + dt / seconds)
      draw(ease(t))
      return t >= 1
    })
  }
  update(dt: number) {
    for (const task of [...this.tasks]) {
      if (this.tasks.has(task) && task.step(dt * this.pace)) {
        this.tasks.delete(task)
        task.done()
      }
    }
  }
  stopAll() {
    const all = [...this.tasks]
    this.tasks.clear()
    all.forEach((t) => t.stop(new Stopped()))
  }
  get busy() {
    return this.tasks.size > 0
  }
}

/** Runs a script and stays quiet when it was stopped on purpose. */
export function play(script: Promise<unknown>) {
  script.catch((e) => {
    if (!(e instanceof Stopped)) console.error(e)
  })
}
