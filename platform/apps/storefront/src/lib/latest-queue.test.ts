import test from "node:test"
import assert from "node:assert/strict"
import { createLatestQueue } from "./latest-queue.ts"

const tick = () => new Promise((r) => setTimeout(r, 5))

test("tarefas rodam em série e só a mais recente pendente sobrevive", async () => {
  const q = createLatestQueue()
  const log: string[] = []
  q.enqueue(async () => { log.push("a:start"); await tick(); log.push("a:end") })
  q.enqueue(async () => { log.push("b") })
  q.enqueue(async () => { log.push("c") })
  await q.idle()
  assert.deepEqual(log, ["a:start", "a:end", "c"])
})

test("primeira digitação dispara a tarefa imediatamente (sem depender de segunda)", async () => {
  const q = createLatestQueue()
  let ran = 0
  q.enqueue(async () => { ran++ })
  await q.idle()
  assert.equal(ran, 1)
})

test("erro de uma tarefa não trava a fila", async () => {
  const q = createLatestQueue()
  let ran = false
  q.enqueue(async () => { throw new Error("x") })
  await q.idle()
  q.enqueue(async () => { ran = true })
  await q.idle()
  assert.equal(ran, true)
})
