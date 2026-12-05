# ESPECIFICAÇÃO TÉCNICA DO SISTEMA DE ECONOMIA — PATCH 1.2
**Projeto:** Tibia Survival 2D (RPG Web Engine)  
**Status:** ESPECIFICADO (Não implementado no Patch 1.1; pronto para codificação no Patch 1.2)  
**Data:** Patch 1.1 — Etapa C

---

## 1. SISTEMA MONETÁRIO E DENOMINAÇÕES
A economia do jogo utilizará o sistema trimonéfico clássico de RPGs de fantasia com proporção decimal 1:100:

| Moeda | Símbolo / Ícone | Conversão | Descrição |
| :--- | :--- | :--- | :--- |
| **Moeda de Cobre** (`coin_copper`) | 🟤 | Base (1 Cobre) | Unidade básica para itens de subsistência (sementes, gravetos, pão). |
| **Moeda de Prata** (`coin_silver`) | ⚪ | 100 Cobres | Usada em ferramentas refinadas, tecidos e armaduras de couro. |
| **Moeda de Ouro** (`coin_gold`) | 🟡 | 100 Pratas (10.000 Cobres) | Moeda nobre para armas de aço, gemas raras, feitiços e terrenos. |

### Contrato de Dados (TypeScript):
```ts
export interface WalletState {
  copper: number; // 0 a 99
  silver: number; // 0 a 99
  gold: number;   // 0 a 999999
}

// Helper de valor total absoluto em cobres para transações atômicas:
// totalCopper = wallet.gold * 10000 + wallet.silver * 100 + wallet.copper;
```

---

## 2. ARQUITETURA DE NPCS COMERCIANTES (MERCHANTS)
Quatro comerciantes fixos na Vila Inicial de Porto Seguro (Z=0), cada um com inventário especializado, tabela de preços e reposição diária:

1. **Brom, o Ferreiro da Vila (X: 42, Y: 46)**
   - *Compra:* Minérios brutos (Ferro, Ouro), Barras de Metal, Sucatas de Armadura.
   - *Vende:* Picaretas, Machados, Espadas, Elmos, Peitorais e Lingotes.
2. **Elyndra, a Alquimista e Botânica (X: 56, Y: 44)**
   - *Compra:* Ervas raras, Cogumelos selvagens, Cristais de Caverna, Frascos vazios.
   - *Vende:* Poções de Cura, Poções de Mana, Odres de Couro, Antídotos e Tochas.
3. **Tobías, o Taverneiro e Cozinheiro (X: 48, Y: 54)**
   - *Compra:* Carne crua, Peixes, Trigo fresco, Bagas e Flores.
   - *Vende:* Pão caseiro, Carne assada, Cerveja revigorante (+Estamina) e Ensopados.
4. **Klaus, o Feitor e Construtor (X: 36, Y: 52)**
   - *Compra:* Troncos de Madeira, Pedras britadas, Argila e Fibras.
   - *Vende:* Prego de ferro, Canteiro pronto, Tábuas aparelhadas e Cercas.

### Estrutura de Dados do Comerciante:
```ts
export interface MerchantItemListing {
  itemId: string;
  buyPriceCopper: number;   // Preço pelo qual o NPC vende ao jogador
  sellPriceCopper: number;  // Preço que o NPC paga ao comprar do jogador
  stockCurrent: number;     // Quantidade disponível hoje
  stockMax: number;         // Reposição máxima diária
  demandMultiplier: number; // 0.6x a 1.5x baseado na abundância/escassez
}

export interface MerchantDefinition {
  id: string;
  name: string;
  title: string;
  tileX: number;
  tileY: number;
  z: number;
  dialogueGreeting: string;
  inventory: MerchantItemListing[];
}
```

---

## 3. DINÂMICA DE PREÇOS (OFERTA E DEMANDA)
Para evitar exploração de dinheiro infinito e simular uma economia viva:
- **Drenagem por Excesso de Oferta:** Se o jogador vender mais de 20 unidades do mesmo item em um único dia (ex: 50 Feixes de Trigo), o `demandMultiplier` cai em 5% por lote até o piso de 50% do valor base.
- **Recuperação Noturna:** A cada transição para o período da Manhã (`morning`), os estoques dos comerciantes são reabastecidos e os multiplicadores de demanda convergem 15% em direção a 1.0x.
- **Margem do Comerciante:** Como regra geral, `sellPriceCopper = Math.floor(buyPriceCopper * 0.45 * demandMultiplier)`, garantindo que revenda de itens comprados não gere lucro artificial.

---

## 4. O BANCO E COFRE DE PORTO SEGURO (BANKING SYSTEM)
Localizado no Salão Comunal (X: 50, Y: 50, Z: 0):
- **Depósito e Saque Seguro:** Guarda moedas e itens valiosos que não caem na morte do jogador.
- **Taxa de Custódia:** 1% sobre saques acima de 50 Moedas de Ouro.
- **Notas Promissórias:** Títulos de crédito portáteis de 100 Moedas de Ouro para trocas entre jogadores sem sobrecarregar o peso do inventário.

---

## 5. INTERFACE DO USUÁRIO (LOJA MODAL)
- **Atalho / Interação:** Pressionar `E` ou `Espaço` olhando para o NPC Comerciante abre o modal de Comércio.
- **Layout de Duas Colunas:**
  - *Esquerda (Banca do Mercador):* Itens à venda com preço em moedas, quantidade em estoque, tooltip de atributos e peso.
  - *Direita (Mochila do Jogador):* Itens elegíveis para venda com valor de recompensa em moedas.
- **Verificação de Capacidade:** O sistema bloqueia a compra se o peso dos novos itens ultrapassar a capacidade máxima de carga do jogador (`player.progression.getMaxCarryWeight()`).

---

## 6. MAPA DE MIGRAÇÃO PARA O PATCH 1.2
1. Criar `src/game/economy.ts` com as interfaces acima e a classe `EconomyManager`.
2. Adicionar os 4 NPCs na lista de entidades do `world.ts`.
3. Adicionar o modal `merchant` no `App.tsx` disparado ao interagir com o NPC.
4. Integrar recompensas em moedas nas missões do `QuestManager`.
