# Mercado Pago: cartões de teste (demo Vruumoto)

Estes são os dados públicos de teste do Mercado Pago, tirados do painel de
desenvolvedor da integração da Vruumoto em 2026-12-14. Eles só funcionam com as
**credenciais de teste**: não são dados de cartão real.

| Campo | Valor |
|---|---|
| Número | 5480 8328 0103 3311 |
| Bandeira | Mastercard Crédito |
| Titular | `APRO`, que gera pagamento aprovado |
| Documento (CPF) | 12345678909 |
| Vencimento | 11/30 |
| CVV | 123 |

## Como forçar outros resultados

O resultado depende do **nome do titular**. Pelo padrão do Mercado Pago:

| Titular | Resultado |
|---|---|
| `APRO` | aprovado |
| `OTHE` | recusado por erro geral |
| `CONT` | pendente |
| `CALL` | recusado, com validação para autorizar |
| `FUND` | recusado por saldo insuficiente |
| `SECU` | recusado por código de segurança inválido |
| `EXPI` | recusado por data de vencimento |
| `FORM` | recusado por erro no formulário |

No painel, o seletor "Status do pagamento" mostra a lista atual.

## Observação

O QA de 2026-12-13 usou o BIN antigo `5031 4332`, e o SDK não reconheceu a
bandeira. Esse BIN não é o dos cartões de teste atuais. O número certo é o
desta página.
