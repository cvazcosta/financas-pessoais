# Finanças & Mordomia

Aplicação web *local-first* para gestão financeira pessoal e mordomia cristã, construída com **React**, **TypeScript** e **Tailwind CSS**.

## 1. Arquitetura Local-First

* **Sem backend:** Todos os dados permanecem no navegador do usuário via `localStorage`, garantindo privacidade, funcionamento offline e latência zero.
* **Schema versionado (`schemaVersion: 1`):** O payload armazenado e exportado possui versão explícita (`BackupPayload`), permitindo migrações seguras e retrocompatíveis em evoluções futuras.
* **Backup e restauração manual:** Exportação e importação em arquivo `.json` com validação estrutural e confirmação antes de sobrescrever o estado local.
* **Separação de responsabilidades (`src/`):**
  * `src/types/` — Contratos e interfaces de domínio (`finance.ts`).
  * `src/domain/` — Funções puras de cálculo (extrato, regime de caixa, 10% de dízimo, saldo de restituição, parcelas `X/N`).
  * `src/storage/` — Leitura/escrita no `localStorage`, migrações de schema e import/export JSON.
  * `src/components/` — Componentes de interface reutilizáveis.
  * `src/features/` — Fluxos e telas por domínio funcional.

## 2. Modelo de Extrato e Dinheiro Efetivo

* Cada conta ou reserva (`Account`: conta corrente, carteira, poupança, reserva) parte de um `initialBalance`.
* Os lançamentos efetivados (entradas, contas pagas, devoluções de dízimos/ofertas e pagamentos de faturas) geram eventos de extrato (`LedgerEvent`) ordenados cronologicamente, com `balanceAfter` calculado a partir do saldo inicial.
* Alterações ou exclusões de lançamentos recalculam o extrato da conta afetada de forma determinística, evitando dessincronização entre o saldo exibido e o histórico.
* O **dinheiro efetivo total** corresponde à soma dos saldos atuais de todas as contas e reservas.

## 3. Regime de Caixa

* O balanço mensal considera apenas **entradas e saídas efetivas** dentro do mês de competência de caixa:
  * **Entradas (`IncomeEntry`):** Contabilizadas pela data efetiva (`date`).
  * **Despesas e contas (`ExpenseBill`):** Contas com `status: 'pending'` não afetam o saldo nem o balanço até serem marcadas como `'paid'`, momento em que passam a compor as saídas na data de `paidAt` e debitam a conta escolhida (`accountId`).
  * **Cartões e crediários (`CreditCard` / `InstallmentPurchase`):** Compras à vista ou parceladas (`X/N`) são alocadas no mês da fatura/pagamento (`firstBillingMonth` e meses subsequentes), refletindo o desembolso real de caixa.
  * **Mordomia (`StewardshipEntry`):** Dízimos e ofertas devolvidos entram como saída efetiva no balanço do mês em que foram pagos (`date`).

## 4. Regra de Dízimo e Restituição

* **Base dizimável:** Apenas entradas marcadas com `isTitheable: true` entram no cálculo do dízimo (ex.: reembolsos ou transferências entre próprias contas podem ser marcados como `false`).
* **Dízimo esperado do mês:** `10%` sobre a soma das entradas dizimáveis do mês.
* **Dízimos vs. Ofertas (`StewardshipEntry`):**
  * `type: 'tithe'` abate a obrigação de dízimo.
  * `type: 'offering'` é registrado separadamente como saída de mordomia e **não** abate o dízimo esperado.
* **Saldo acumulado de restituição:** Compara todo o histórico acumulado de `10%` sobre entradas dizimáveis com o total acumulado de devoluções `type: 'tithe'`. Diferenças positivas indicam o valor pendente a restituir; diferenças negativas indicam adiantamento.

## Scripts

```bash
npm install
npm run dev
npm run typecheck
npm run build
```
