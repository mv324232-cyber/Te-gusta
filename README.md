# 🐝 Te Gusta Doceria — Gestão de Confeitaria

Sistema web animado para controle de **receitas, custos, estoque, encomendas e finanças** de confeitaria,
com a paleta de cores da logo Te Gusta (amarelo-mel e creme).

## Módulos

| Módulo | O que faz |
| --- | --- |
| **Painel** | Faturamento, despesas e lucro do mês, meta mensal, gráfico de entradas × saídas (6 meses), próximas entregas, estoque baixo e doces mais lucrativos. |
| **Encomendas** | Orçamento → Confirmado → Em produção → Pronto → Entregue. Sinal, desconto, frete, lucro estimado e resumo pelo WhatsApp. Ao **entregar**, os ingredientes são baixados do estoque e o valor é lançado no financeiro. |
| **Doces & Receitas** | Ficha técnica de cada doce: ingredientes e embalagens com quantidade e unidade (g, kg, ml, L, un, dúzia), **rendimento**, tempo de preparo, mão de obra, custos indiretos, margem. Mostra custo por unidade, preço sugerido, lucro e margem real, e simula produção (quanto de cada ingrediente para N unidades). |
| **Categorias** | Crie categorias de doces com ícone e cor, com margem média e faixa de preço. |
| **Ingredientes & Estoque** | Preço pago por embalagem → custo por grama, ml ou unidade calculado sozinho. Estoque atual e mínimo, alertas e registro de compras (atualiza estoque, preço e lança despesa). |
| **Lista de compras** | Calculada a partir das encomendas confirmadas e do estoque mínimo, com custo estimado. Copiar ou enviar pelo WhatsApp. |
| **Financeiro** | Entradas e saídas por categoria, fluxo de caixa do mês, margem líquida, comparação com o mês anterior e exportação em CSV. |
| **Clientes** | Contato, aniversário (com destaque no mês), histórico e total gasto. |
| **Cardápio** | Gerado automaticamente com os preços, pronto para imprimir/PDF ou enviar no WhatsApp. |
| **Configurações** | Valor da hora, % de custos indiretos e margem padrão, meta mensal, backup/restauração em JSON. |

Os dados ficam salvos no navegador (`localStorage`). O sistema já vem com dados de exemplo; use *Configurações → Começar do zero* para limpar.

## Rodando

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # build de produção em dist/
```

Feito com React, Vite, Framer Motion (animações) e Lucide (ícones).
