# ESPECIFICAÇÃO DE ECONOMIA — PATCH 1.2
**Tibia Survival 2D — Módulo de Economia, Facções e Assentamentos**

---

## 1. SISTEMA MONETÁRIO E DENOMINAÇÕES
A economia adota três moedas com conversão automática decimal 1:100:

- **1 Moeda de Cobre (🟤)** = Unidade base monetária (1 cobre).
- **1 Moeda de Prata (⚪)** = 100 Cobres.
- **1 Moeda de Ouro (🟡)** = 100 Pratas = 10.000 Cobres.

### Características:
- **Reserva Intangível:** A carteira do jogador é virtual; moedas não ocupam slots de inventário nem geram peso.
- **Conversão Automática:** 100 cobres viram 1 prata instantaneamente; 100 pratas viram 1 ouro.
- **Saldo Inicial:** Todo novo personagem inicia com **50 Moedas de Cobre**.

---

## 2. COMMODITIES E TABELA DE PREÇOS-BASE
Itens negociáveis possuem `tradeable: true` e `basePrice` fixado em moedas de cobre:

| Categoria | Exemplo de Item | Preço Base (Cobre) | Multiplicador de Categoria |
| :--- | :--- | :--- | :--- |
| **Recursos / Madeira** | `wood` (Tronco de Madeira) | 3 🟤 | 1.0x |
| **Recursos / Pedra** | `stone` (Pedra Bruta) | 2 🟤 | 1.0x |
| **Minérios / Ferro** | `iron_ore` (Minério de Ferro) | 8 🟤 | 1.2x |
| **Minérios / Ouro** | `gold_ore` (Minério de Ouro) | 40 🟤 | 2.5x |
| **Agrícola / Trigo** | `wheat` (Feixe de Trigo) | 4 🟤 | 0.8x |
| **Alimento / Pão** | `baked_bread` (Pão Assado) | 12 🟤 | 1.0x |
| **Herbalismo / Bagas** | `wild_berries` (Bagas Silvestres)| 2 🟤 | 0.8x |
| **Ferramentas Básicas**| `stone_pickaxe` (Picareta de Pedra)| 25 🟤 | 1.5x |
| **Equipamentos** | `iron_sword` (Espada de Ferro) | 120 🟤 (1⚪ 20🟤) | 2.5x |
| **Armaduras** | `iron_chestplate` (Peitoral Ferro)| 250 🟤 (2⚪ 50🟤) | 3.0x |

---

## 3. FÓRMULA DE PREÇO DINÂMICO
O preço final de compra ou venda é calculado pela equação determinística:

$$\text{Preço Final} = \text{basePrice} \times M_{\text{facção}} \times M_{\text{oferta/procura}} \times M_{\text{reputação}} \times M_{\text{tipo}}$$

Onde:
1. **$M_{\text{facção}}$ (Multiplicador de Facção):**
   - Varia de **0.80x a 1.40x** dependendo do bioma e especialização da facção (ex: anões vendem ferro a 0.85x e compram madeira a 1.30x).
2. **$M_{\text{oferta/procura}}$ (Oferta e Procura Local):**
   - Varia de **0.60x a 1.50x**.
   - Cada venda do jogador para o NPC reduz o preço de compra daquele item no assentamento em 3% (mínimo 0.60x).
   - O estoque dos comerciantes recupera 15% em direção ao equilíbrio a cada 24h in-game.
3. **$M_{\text{reputação}}$ (Influência da Reputação do Jogador):**
   - Escala linear entre reputação $-100$ e $+100$:
     - Comprar do NPC: $\text{rep } +100 \implies -15\%$ de desconto ($0.85\times$); $\text{rep } -100 \implies +25\%$ de sobretaxa ($1.25\times$).
     - Vender para o NPC: $\text{rep } +100 \implies +15\%$ de bônus ($1.15\times$); $\text{rep } -100 \implies -25\%$ de penalidade ($0.75\times$).
4. **$M_{\text{tipo}}$ (Margem do Comerciante):**
   - Venda do jogador: **0.50x** (o comerciante paga 50% do valor de revenda).
   - Compra do jogador: **1.00x**.

---

## 4. REMUNERAÇÃO DE CONTRATOS DE CARAVANA
Os contratos de frete entre assentamentos geram remuneração escalonada:

$$\text{Recompensa} = \text{Valor Base} + \text{Bônus Rapidez} + \text{Bônus Integridade}$$

- **Valor Base:** Calculado pela distância em chunks $\times$ peso da carga em kg $\times 15$ cobres.
- **Bônus por Rapidez:** Até $+30\%$ se entregue na primeira metade do prazo contratado.
- **Bônus por Integridade da Carga:** Até $+25\%$ se a carga não sofrer avarias durante emboscadas de bandidos.
- **Penalidade de Falha:** Perda de $-15$ de reputação com a facção contratante e multa rescisória.

---

## 5. ESTRUTURA DE DADOS PROPOSTA (`/src/game/data/economy.ts`)
```ts
export interface WalletState {
  copper: number; // 0-99
  silver: number; // 0-99
  gold: number;   // 0+
}

export interface CommodityPriceDef {
  itemId: string;
  basePriceCopper: number;
  tradeable: boolean;
  category: 'material' | 'ore' | 'food' | 'herb' | 'tool' | 'equipment';
}
```
