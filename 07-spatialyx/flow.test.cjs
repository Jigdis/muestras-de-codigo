const test = require('node:test');
const assert = require('node:assert/strict');
const d = require('./dist/domain/processing-job.js');
const { InMemoryProcessingJobQueue: Queue } = require('./dist/infrastructure/in-memory-processing-job-queue.js');
const { InMemoryProcessingJobRepository: Repo } = require('./dist/infrastructure/in-memory-repository.js');
const at = '2026-01-01T00:00:00.000Z';
const later = '2026-01-01T00:00:01.000Z';
const job = (id) => d.createProcessingJob({ id, fileName: 'synthetic.blend', now: at });
test('FIFO and deterministic ties, duplicate enqueue, successful terminal state', async () => {
  const queue = new Queue(), repo = new Repo();
  for (const id of ['b','a']) { await repo.save(job(id)); queue.enqueue({jobId:id,createdAt:at}); }
  queue.enqueue({jobId:'a',createdAt:at});
  assert.equal(queue.size, 2);
  const next = queue.peekNext(); assert.equal(next.jobId, 'a'); queue.remove(next.jobId);
  const running = d.startProcessingJob(await repo.findById(next.jobId), later);
  await repo.save(running);
  assert.equal((await repo.findById('a')).result, null);
  await repo.save(d.completeProcessingJob(running, {processor:'blender',contractVersion:1}, later));
  const done = await repo.findById('a'); assert.equal(done.status,'COMPLETED'); assert.equal(done.failure,null);
  assert.throws(() => d.startProcessingJob(done,later), d.DomainError);
  assert.equal(queue.peekNext().jobId,'b');
});
test('failure keeps a safe public message and no result', async () => {
  const repo = new Repo();
  const failed = d.failProcessingJob(d.startProcessingJob(job('c'),later),d.processingFailure('PROCESS_TIMEOUT'),later);
  await repo.save(failed);
  assert.deepEqual((await repo.findById('c')).failure,{code:'PROCESS_TIMEOUT',message:'Processing exceeded the allowed execution time.'});
  assert.equal(failed.result,null);
  assert.throws(() => d.completeProcessingJob(failed,{processor:'blender',contractVersion:1},later),d.DomainError);
});
test('repository returns independent copies and instances', async () => {
  const repo = new Repo(); await repo.save(job('d'));
  const copy = await repo.findById('d'); copy.status='FAILED';
  assert.equal((await repo.findById('d')).status,'CREATED');
  assert.equal(await new Repo().findById('d'),null);
  await repo.delete('d'); assert.equal(await repo.findById('d'),null);
});
test('invalid transitions and earlier timestamp are rejected', () => {
  assert.throws(() => d.completeProcessingJob(job('e'),{processor:'blender',contractVersion:1},later),d.DomainError);
  assert.throws(() => d.startProcessingJob(job('e'),'2025-01-01T00:00:00.000Z'),d.DomainError);
});
test('queue peek is non-destructive and removal is idempotent', () => {
  const queue = new Queue(); queue.enqueue({jobId:'late',createdAt:later}); queue.enqueue({jobId:'early',createdAt:at});
  const entry=queue.peekNext(); entry.jobId='changed'; assert.equal(queue.peekNext().jobId,'early');
  queue.remove('early'); queue.remove('early'); assert.equal(queue.size,1);
  queue.remove('late'); assert.equal(queue.peekNext(),null);
});
