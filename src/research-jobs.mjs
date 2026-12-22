import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

// Keep results only in the local relay. IDs are bearer capabilities; never put them in URLs or logs.
const TTL = 60 * 60 * 1000;
const MAX_JOBS = 24;

export class ResearchJobs {
  #jobs = new Map();

  start(session, run) {
    // Re-submitting a request consumes quota. Point the caller back to its active job instead.
    const current = session && [...this.#jobs.values()].find(j => j.session === session && !j.result);
    if (current) throw new Error("이 세션에 진행 중인 조사가 있습니다. 기존 작업 번호로 조회하세요: " + current.id);
    if (this.#jobs.size >= MAX_JOBS) {
      const finished = [...this.#jobs.values()].filter(j => j.result).sort((a, b) => a.ended - b.ended);
      if (!finished.length) throw new Error("진행 중인 조사가 많습니다. 기존 조사가 끝난 뒤 다시 요청해 주세요.");
      this.#jobs.delete(finished[0].id);
    }
    const id = randomUUID();
    const abort = new AbortController();
    const { signal } = abort;
    const job = { id, session, started: Date.now(), stage: "queued", abort };
    this.#jobs.set(id, job);
    job.done = Promise.resolve().then(() => run((stage, url) => {
      if (!signal.aborted) job.stage = stage;
      if (url && /^https:\/\/gemini\.google\.com\/app\/[a-z0-9_-]+/i.test(url)) job.url = url;
    }, signal)).catch(err => ({
      ok: false, error: err.message || String(err), cancelled: signal.aborted && err === signal.reason,
    })).then(result => {
      job.result = result;
      job.stage = result.ok ? "completed" : result.cancelled ? "cancelled" : "failed";
      job.ended = Date.now();
      setTimeout(() => this.#jobs.delete(id), TTL).unref();
    });
    return this.#status(job);
  }

  #status(job) {
    return {
      id: job.id, stage: job.stage,
      elapsedMs: (job.ended ?? Date.now()) - job.started,
      ...(job.url && { url: job.url }),
      ...(job.result && { result: job.result }),
    };
  }

  /** Stop a running job and wait until Gemini has stopped. A finished job is returned as it is. */
  async cancel(id) {
    const job = this.#jobs.get(id);
    if (job && !job.result) {
      job.stage = "cancelling";
      job.abort.abort(new Error("Deep Research를 중단했습니다."));
    }
    return this.get(id, 20000);
  }

  async get(id, waitMs = 0) {
    const job = this.#jobs.get(id);
    if (!job) return null;
    if (!job.result && waitMs > 0) {
      const timeout = new AbortController();
      try {
        await Promise.race([job.done, delay(Math.min(waitMs, 20000), null, { signal: timeout.signal })]);
      } finally {
        timeout.abort();
      }
    }
    return this.#status(job);
  }
}
