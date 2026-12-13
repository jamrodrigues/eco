/**
 * Fila "só a mais recente": executa tarefas assíncronas uma por vez e, se
 * chegarem várias enquanto uma roda, descarta as intermediárias e roda só
 * a última. Usada no cálculo de frete por CEP: evita que duas chamadas
 * concorrentes (digitação rápida) se atropelem e deixem o carrinho com o
 * frete de um CEP antigo.
 */
export function createLatestQueue() {
  let running: Promise<void> | null = null
  let pending: (() => Promise<void>) | null = null

  async function drain() {
    while (pending) {
      const task = pending
      pending = null
      try {
        await task()
      } catch {
        // a tarefa trata o próprio erro; a fila nunca trava
      }
    }
    running = null
  }

  return {
    enqueue(task: () => Promise<void>) {
      pending = task
      if (!running) running = drain()
    },
    async idle() {
      while (running) await running
    },
  }
}
