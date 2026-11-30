# Balanço Financeiro e Nota Explicativa — SUCONT-2

App que lê o Excel do **Balanço Financeiro** (relatório do Tesouro, `BGU-BF-…xls`), diagrama a demonstração no padrão do modelo, gera a prévia editável da **Nota Explicativa 19** (Tabela 33 — Resultado Financeiro do Período e textos de variação), confere os totais e exporta tudo em **Word (.docx)**.

Tudo é processado no navegador; o arquivo não é enviado a nenhum servidor. Mesma base e mesmo design do app da DFC.

## Como usar

1. **Carregar Excel** — `.xls` ou `.xlsx` do relatório "Balanço Financeiro" (valores em milhares; Ingressos à esquerda e Dispêndios à direita).
2. **Conferir** — três abas:
   - **Demonstração:** o Balanço Financeiro diagramado (grupos e linhas de nível 1; o detalhamento de nível 2 e as linhas zeradas nos dois anos, como "Aporte ao RPPS", não aparecem, como no modelo).
   - **Prévia da nota:** Tabela 33 e os três parágrafos (resultado do período, comparação com o exercício anterior e pagamentos extraorçamentários), todos editáveis ("Restaurar rascunho" volta ao texto automático). A barra lateral ajusta NE das receitas (17) e despesas (18), número da nota (19) e da tabela (33).
   - **Conferência:** compara, com centavos e tolerância de 0,02, o Excel com a demonstração diagramada. O selo da aba mostra `OK` ou o número de divergências.
3. **Exportar Word** — "Baixar Word" (demonstração + nota em páginas separadas), "Só demonstração" ou "Só nota".

## O que a aba Conferência compara

| Bloco | Verificação |
|---|---|
| Excel × demonstração diagramada | Receitas Orçamentárias, Despesas Orçamentárias, Saldo do Exercício Anterior, Recebimentos Extraorçamentários, Pagamentos Extraorçamentários, Transferências Financeiras Recebidas e Concedidas: total do Excel × soma das linhas exibidas |
| Excel × tabela da nota | Os seis valores da Tabela 33 contra os totais do Excel |
| Totais gerais | Total dos Ingressos (soma dos grupos), Total dos Dispêndios (soma dos grupos), Ingressos = Dispêndios, e Resultado financeiro = Saldo para o exercício seguinte − Saldo do exercício anterior (tolerância 0,05, pois acumula seis arredondamentos) |
| Detalhamento | Cada linha de nível 1 contra a soma do seu nível 2 |

## Observações

- O rótulo do total dos dispêndios segue literalmente o modelo, `TOTAL (V = VI + VII + VIII + IX)`. Se o correto for outra numeração (ex.: `X = …`), altere em "Totais e cabeçalho", na barra lateral.
- O AH (%) da tabela segue o modelo: `atual ÷ anterior − 1`; quando o sinal muda (superávit → déficit), usa `(atual − anterior) ÷ |anterior|`.
- O texto automático descreve apenas variações numéricas; causas devem ser acrescentadas pelo contador.
- As colunas e linhas do Excel são localizadas pelos rótulos do relatório; se a estrutura mudar muito, o app mostra uma mensagem de erro em vez de gerar números errados.

## Desenvolvimento

```bash
pnpm install
pnpm dev      # http://127.0.0.1:5173
pnpm test     # testes (Vitest) com o Excel de set/2026 como referência do modelo
```

`tests/fixtures/BGU-BF-Mes09.xls` é o relatório de set/2026 usado nos testes; `modelo-bf.png` e `modelo-nota.png` são as imagens de referência do layout.

Base técnica: Vinext/Next + React + Tailwind, com `xlsx` (leitura do Excel) e `docx` (geração do Word).
