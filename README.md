# Finanças & Mordomia

Aplicação web *local-first* para gestão financeira pessoal e mordomia cristã, construída com **React**, **TypeScript** e **Tailwind CSS**.

## 1. Arquitetura Local-First

* **Sem backend:** Todos os dados permanecem no navegador do usuário via `localStorage`, garantindo privacidade, funcionamento offline e latência zero.
* **Schema versionado (`schemaVersion: 1`):** O payload armazenado e exportado possui versão explícita (`BackupPayload`), permitindo migrações seguras e retrocompatíveis em evoluções futuras.
* **Precisão monetária:** Todos os cálculos financeiros do domínio (`src/domain/money.ts`) operam internamente em **centavos inteiros**, evitando imprecisões de ponto flutuante.
* **Backup e restauração manual:** Exportação e importação em arquivo `.json` com validação estrutural e modal de confirmação antes de sobrescrever o estado local.
* **Separação de responsabilidades (`src/`):**
  * `src/types/` — Contratos e interfaces de domínio (`finance.ts`).
  * `src/domain/` — Funções puras de cálculo (centavos, extrato, regime de caixa, 10% de dízimo, saldo de restituição, parcelas `X/N`).
  * `src/storage/` — Leitura/escrita no `localStorage`, migrações de schema, hook `useFinanceState` e import/export JSON.
  * `src/components/` — Componentes de interface reutilizáveis.
  * `src/features/` — Telas e fluxos por domínio funcional (`dashboard`, `accounts`, `income`, `stewardship`, `expenses`, `cards`).

## 2. Fluxo Real de Uso

1. **Contas & Extrato:** Cadastre suas contas e reservas (corrente, carteira, poupança, reserva) com saldo inicial. O saldo atual e o extrato de cada conta são recalculados automaticamente a partir das movimentações aplicadas.
2. **Entradas:** Registre receitas indicando a conta de destino e se a entrada é **dizimável** (`isTitheable`).
3. **Mordomia:** Acompanhe o dízimo esperado (10%), registre devoluções de dízimo e ofertas (que debitam a conta de origem no extrato) e monitore o saldo acumulado de restituição.
4. **Despesas & Casa:** Cadastre contas a vencer (`pendente`) e despesas pagas (`pago`). Apenas despesas pagas afetam o extrato e as saídas do mês de pagamento.
5. **Cartões:** Cadastre cartões/crediários, lance compras à vista ou parceladas (`X/N`) e acompanhe a fatura do mês selecionado, podendo registrar o pagamento da fatura diretamente no extrato.
6. **Dashboard & Backup:** Consulte o balanço mensal em regime de caixa, dinheiro efetivo total, próximos vencimentos e faça exportação/importação periódica de backups `.json`.

## 3. Modelo de Extrato, Regime de Caixa e Dízimo

* **Modelo de extrato:** Os saldos não são armazenados de forma isolada; cada conta recalcula seu histórico (`LedgerEvent`) a partir de `initialBalance` + entradas + despesas pagas + devoluções de mordomia. Editar ou excluir qualquer lançamento recalcula o extrato sem saldos órfãos.
* **Regime de caixa:** Contas pendentes aparecem apenas em "a vencer". Despesas pagas, devoluções de mordomia e faturas pagas entram no mês da data efetiva de pagamento.
* **Regra de dízimo:** `10%` sobre a soma das entradas com `isTitheable: true`. Ofertas (`type: 'offering'`) são registradas como saída de mordomia, mas **não** abatem o saldo acumulado de restituição de dízimo.

## 4. Limitações do `localStorage`

* Os dados ficam vinculados ao navegador e à origem (domínio/porta) atuais; limpar os dados do site apaga o histórico local.
* Não há sincronização automática entre dispositivos.
* A cota típica do `localStorage` é de ~5 MB por origem (suficiente para milhares de lançamentos textuais).
* **Recomendação:** Utilize regularmente o botão **Exportar JSON** no Dashboard para manter cópias de segurança.

## 5. Redesign Visual Futuro

O MVP atual utiliza estilização funcional minimalista (`slate-50`, cards brancos, acento `indigo-600`, `tabular-nums`). Toda a lógica de negócio e persistência está isolada em `src/domain/` e `src/storage/`, permitindo evoluir ou redesenhar livremente os componentes em `src/features/` e `src/components/` sem alterar as regras financeiras.

## Scripts

```bash
npm install
npm run dev
npm run typecheck
npm run build
```
