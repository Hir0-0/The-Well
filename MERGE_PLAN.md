# Plano de Fusão — Conteúdo Clássico do Tibia em *The Well* (`MERGE_PLAN.md`)

> **Status:** Fase 1 — Auditoria e Mapeamento concluída (nenhum arquivo de código existente foi alterado).  
> **Destino:** `/home/antigravity/Hir0-0/The-Well` (React 19 + TypeScript + Vite 8 + Three.js + Canvas 2D)  
> **Origens Auditadas:**
> 1. `/home/antigravity/Hir0-0/html5-tibia-client-poketibia-singleplayer`
> 2. `/home/antigravity/Hir0-0/poketibia-singleplayer-web`
> 3. `/home/antigravity/Hir0-0/tibia-singleplayer`

---

## 1. Auditoria dos Repositórios de Origem (Tibia)

### 1.1 `Hir0-0/html5-tibia-client-poketibia-singleplayer`
Cliente HTML5 Canvas 2D compatível com Tibia 7.40 (incluindo modo offline em `src/offline-gameclient.js`).
- **Dados de Mobs / Itens / Loot:** Não há tabelas JSON/JS declarativas de monstros ou loot (`src/monster.js` está vazio com 0 bytes). Todo o catálogo visual está empacotado nos arquivos binários nativos do cliente 7.40:
  - `data/74/Tibia.dat` (112 KB, assinatura `0x41BF619C`, versão 740): **3.134 itens**, **255 outfits/criaturas**, **25 efeitos**, **15 projéteis** (parse completo validado: 3.330 objetos / 114.193 bytes).
  - `data/74/Tibia.spr` (9,3 MB, assinatura `0x41B9EA86`): **9.999 sprites 32×32**.
- **Assets PNG prontos para UI e Ícones:**
  - `png/` (slots de equipamento 32×32): `armor.png`, `head.png`, `legs.png`, `boots.png`, `backpack.png`, `left.png`, `right.png`, `quiver.png`, `ring.png`, `shoulder.png`, `item.png`, `icon-key.png`.
  - `png/icons.png` (384×352 RGBA — grade de ícones de magias/runas clássicas) e `png/skulls.png` (55×11).
  - `png/status/status-*.png` (11 ícones 18×18: `bleeding`, `burning`, `combat`, `drunk`, `electrified`, `haste`, `hungry`, `invisible`, `magic-shield`, `poisoned`, `protection-zone`).
- **Áudios (`sounds/*.ogg`, 21 MB total):** `cave.ogg`, `forest.ogg`, `field.ogg`, `rain.ogg`, `wind.ogg`, `thunder1-4.ogg`, `grass1-8.ogg`, `wood2.ogg`.
  - *Decisão de arquitetura:* Não copiar os `.ogg` de múltiplos MB nem o `Tibia.spr` bruto de 9,3 MB para o build final do GitHub Pages. Na Fase 2, extrairemos PNGs leves e individuais (spritesheets animados de criaturas e ícones 32×32 de itens) diretamente de `Tibia.dat` + `Tibia.spr`, mantendo o diretório `public/assets/tibia/` compacto (< 1 MB) e instantâneo para carregamento na web.

### 1.2 `Hir0-0/poketibia-singleplayer-web`
Protótipo Phaser 3 + Tiled (`src/scenes/Game.js`, `src/sprites/Player.js`, `src/map/map.json`).
- **Dados de Mobs / Itens / Loot:** Não possui definições de combate, monstros ou tabelas de loot; contém apenas movimentação de player sobre tilemap.
- **Assets PNG prontos (`assets/images/`):**
  - `creatures.png` (768×32 RGBA, 26 KB — 24 frames de 32×32 com Cavaleiro/Mago e Tartaruga Gigante).
  - `sprites.png` (806×34 RGBA, 27 KB) + `sprites.json` (atlas direcional).
  - `sprite_01.png` (1024×1024 RGBA, 1,7 MB — tileset clássico) e `sprite_02.png` (768×768 RGB, 148 KB).
  - `atlas.png` (196×86, 2,2 KB).

### 1.3 `Hir0-0/tibia-singleplayer`
- Repositório vazio (`No commits yet`, nenhum arquivo presente no workspace). Sem conteúdo a extrair.

---

## 2. Auditoria da Arquitetura de Destino (*The Well*)

### 2.1 Tipos TypeScript Oficiais (De-Para)
Todos os dados importados do Tibia seguirão rigorosamente os tipos nativos de *The Well*:

| Conceito Tibia | Tipo em *The Well* | Arquivo Origem | Campos Principais |
|---|---|---|---|
| Monstro / Criatura | `MobDefinition` | `src/renderCommon/game/data/mobData.ts` | `id`, `name`, `maxHp`, `damage: [min, max]`, `defense`, `attackIntervalSec`, `walkSpeed`, `xp`, `isAggressive`, `chaseRange`, `allowedBiomes`, `allowedPeriods`, `drops: MobDrop[]`, `spriteColor`, `secondaryColor`, `eyeColor`, `archetype`, `customSpriteId`, `diet`, `trophicLevel` |
| Tabela de Loot | `MobDrop[]` *(alias `LootTable` em `tibiaData.ts`)* | `src/renderCommon/game/data/mobData.ts` | `{ itemId: string; chance: number; minQty: number; maxQty: number }[]` |
| Item / Equipamento / Comida | `ItemDefinition` | `src/renderCommon/game/data/itemData.ts` | `id`, `name`, `type`, `description`, `weight`, `rarity`, `maxDurability`, `damage`, `defense`, `foodRestore`, `staminaRestore`, `hpRestore`, `iconColor`, `iconShape`, `accentColor`, `tradeable`, `basePrice`, `customSpriteId` |
| Sprite / Spritesheet | `CustomSprite` | `src/renderCommon/game/sprites.ts` | `id`, `name`, `category`, `type: 'single' \| 'sheet'`, `frameWidth`, `frameHeight`, `frameCount`, `columns`, `rows`, `fps`, `loop`, `dataUrl`, `isPreset: true` |

### 2.2 Integração de Renderização e Registro (Zero Quebra de Core)
1. **Renderização Unificada 2D + 2.5D + UI:**
   - `SpriteManager` (`src/renderCommon/game/sprites.ts`) já é consumido pelo **Renderer 2D** (`src/render2d/renderer.ts`), pelo **Renderer 2.5D Three.js** (`src/render25d/billboardSprites25d.ts`) e pelos slots de inventário/HUD em `src/App.tsx`.
   - Ao registrar cada sprite PNG de `public/assets/tibia/` no `SpriteManager` (com `isPreset: true` para não poluir `localStorage`) e vincular `customSpriteId` em cada `MobDefinition` e `ItemDefinition`, os sprites do Tibia aparecem nativamente em 2D, 2.5D e UI sem reescrever renderizadores.
2. **Descoberta Crítica sobre `ITEMS` e `MOBS` em `engine.ts` e `combat.ts`:**
   - `src/renderCommon/game/engine.ts` e `src/renderCommon/game/combat.ts` consultam `ITEMS[itemId]` diretamente em alguns pontos (ex.: defesa de armadura/elmo/escudo, dano/quebra de arma, log de pickup).
   - **Estratégia Segura (Regra 1):** Em `src/renderCommon/game/data/customRegistry.ts` (ponto central de inicialização de dados), além de popular `GameRegistry.items` e `GameRegistry.mobs`, faremos `Object.assign(ITEMS, TIBIA_ITEMS)` e `Object.assign(MOBS, TIBIA_MOBS)` na carga do módulo. Assim, `engine.ts` e `player.ts` **não precisam ser modificados** e 100% do combate, inventário, save/load e economia reconhecem os novos itens e mobs automaticamente.
3. **Sistema de Save:**
   - O save serializa `itemId` e `mobId` por string e persiste overrides do `GameRegistry` em `localStorage`. Usar prefixo `tibia_` nos novos IDs (exceto `cave_rat`, que já é referenciado em `DEFAULT_BIOMES` de `customRegistry.ts` mas ainda não tinha definição em `MOBS`) garante **zero colisão** com saves existentes.
4. **Roteamento & Deploy (Pré-auditoria para Fase 5):**
   - `package.json` não utiliza `react-router` — o app é uma SPA gerenciada por estado em `src/App.tsx` (sem rotas HTTP que gerem 404 ao recarregar).
   - `vite.config.ts` ainda não define `base: './'`, o que será ajustado na Fase 5 junto com `.github/workflows/deploy.yml`.

---

## 3. Mapeamento de Mobs do Tibia → Biomas e Andares de *O Poço*

*O Poço* possui **100 andares** agrupados em **10 blocos de 10 andares** (`DUNGEON_BIOMES` em `src/renderCommon/world/wellDungeon.ts`). A tabela abaixo distribui **22 monstros clássicos do Tibia 7.4** em progressão orgânica de HP, Dano, Defesa e XP compatível com a curva original de *The Well* (mobs iniciais ~20–45 HP até endgame ~350–520 HP, respeitando os Bosses de Arena de 320–1.800 HP):

| Bloco / Andares | Bioma em *The Well* | Mob ID (`tibiaData.ts`) | Nome | Outfit 7.4 (Dim.) | HP | Dano | Def | XP | Comportamento / IA | Drops Principais |
|---|---|---|---|---|---|---|---|---|---|---|
| **1–10** | `poco_verde` *(Claustro Verdejante)* | `tibia_rat` | Rato de Esgoto (Rat) | #21 (32×32) | 20 | `[2, 4]` | 0 | 14 | Melee / Pacato em grupo | `tibia_cheese`, `tibia_gold_coin` |
| **1–10** | `poco_verde` (+ `pantano_sombrio`) | `cave_rat` | Rato das Cavernas (Cave Rat) | #56 (32×32) | 30 | `[3, 6]` | 1 | 22 | Melee / Agressivo leve | `tibia_cheese`, `tibia_meat`, `tibia_short_sword` |
| **1–10** | `poco_verde` | `tibia_troll` | Troll das Profundezas | #15 (32×32) | 48 | `[5, 9]` | 2 | 36 | Melee | `tibia_meat`, `tibia_brass_shield`, `tibia_gold_coin` |
| **11–20** | `poco_deserto` *(Abismo das Dunas)* | `tibia_scarab` | Escaravelho Real (Scarab) | #83 (32×32) | 66 | `[7, 13]` | 4 | 58 | Melee / Blindado | `tibia_scarab_coin`, `tibia_ham`, `tibia_small_emerald` |
| **11–20** | `poco_deserto` | `tibia_minotaur` | Minotauro Sentinela | #25 (32×32) | 74 | `[8, 14]` | 4 | 64 | Melee / Charger | `tibia_meat`, `tibia_brass_helmet`, `tibia_brass_armor`, `tibia_mace` |
| **21–30** | `poco_pantano` *(Fosso Pantanoso)* | `tibia_poison_spider` | Aranha Venenosa | #36 (32×32) | 46 | `[6, 12]` | 2 | 46 | Melee / Escalador | `spider_silk`, `toxic_herb_item`, `tibia_life_fluid` |
| **21–30** | `poco_pantano` | `tibia_rotworm` | Verme da Podridão (Rotworm) | #26 (32×32) | 72 | `[7, 13]` | 3 | 56 | Melee | `tibia_ham`, `tibia_katana`, `tibia_mace`, `tibia_gold_coin` |
| **21–30** | `poco_pantano` | `tibia_slime` | Slime Ácido Clássico | #19 (32×32) | 84 | `[9, 15]` | 3 | 68 | Melee | `slime_goo`, `tibia_mana_fluid`, `toxic_herb_item` |
| **31–40** | `poco_tundra` *(Fenda Glacial)* | `tibia_orc` | Orc Guerreiro | #5 (32×32) | 92 | `[10, 17]` | 4 | 82 | Melee | `tibia_ham`, `tibia_plate_shield`, `tibia_spike_sword` |
| **31–40** | `poco_tundra` | `tibia_yeti` | Yeti das Geleiras | #110 (64×64) | 145 | `[14, 23]` | 6 | 145 | Melee / Pesado | `tibia_ham`, `ice_crystal_item`, `tibia_steel_helmet`, `tibia_dwarven_shield` |
| **41–50** | `poco_cripta` *(Ossuário Sombrio)* | `tibia_ghoul` | Carniçal (Ghoul) | #18 (32×32) | 112 | `[11, 19]` | 5 | 98 | Melee / Morto-vivo | `bone`, `tibia_life_fluid`, `tibia_scale_armor`, `tibia_viking_helmet` |
| **41–50** | `poco_cripta` | `tibia_mummy` | Múmia Maldita (Mummy) | #65 (32×32) | 136 | `[13, 21]` | 5 | 128 | Melee / Morto-vivo | `tibia_scarab_coin`, `tibia_mana_fluid`, `tibia_crown_helmet` |
| **41–50** | `poco_cripta` | `tibia_beholder` | Observador (Beholder) | #17 (64×64) | 150 | `[14, 24]` | 5 | 155 | Ranged / Voador | `tibia_mana_fluid`, `tibia_two_handed_sword`, `tibia_beholder_shield` |
| **51–60** | `poco_vulcao` *(Forja de Basalto)* | `tibia_fire_devil` | Demônio do Fogo (Fire Devil) | #40 (32×32) | 168 | `[16, 26]` | 6 | 180 | Ranged (Fogo) | `coal`, `tibia_fire_sword`, `tibia_mana_fluid`, `ruby_gem` |
| **51–60** | `poco_vulcao` | `tibia_dragon` | Dragão Esmeralda (Dragon) | #34 (64×64) | 225 | `[19, 31]` | 8 | 265 | Ranged (Fogo) | `tibia_dragon_ham`, `tibia_dragon_shield`, `tibia_steel_helmet`, `tibia_broadsword` |
| **61–70** | `poco_cristal` *(Gruta Prismática)* | `tibia_cyclops` | Ciclope Forjador (Cyclops) | #22 (64×64) | 198 | `[18, 29]` | 7 | 225 | Melee / Charger | `tibia_meat`, `tibia_halberd`, `tibia_plate_armor`, `tibia_battle_shield` |
| **61–70** | `poco_cristal` | `tibia_vampire` | Vampiro Sombrio (Vampire) | #68 (32×32) | 232 | `[20, 32]` | 7 | 285 | Melee / Rápido | `tibia_vampire_shield`, `tibia_spike_sword`, `tibia_life_fluid`, `ruby_gem` |
| **71–80** | `poco_ruinas` *(Cidadela Partida)* | `tibia_demon_skeleton` | Esqueleto Demoníaco | #37 (32×32) | 252 | `[22, 35]` | 8 | 315 | Melee / Agressivo | `bone`, `tibia_guardian_shield`, `tibia_knight_armor`, `tibia_battle_hammer` |
| **71–80** | `poco_ruinas` | `tibia_necromancer` | Necromante (Necromancer) | #9 (32×32) | 242 | `[21, 34]` | 7 | 335 | Ranged (Sombrio) | `tibia_mana_fluid`, `tibia_skull_staff`, `tibia_crown_armor`, `sapphire_gem` |
| **81–90** | `poco_rubi` *(Abismo Carmesim)* | `tibia_dragon_lord` | Senhor Dragão (Dragon Lord) | #39 (64×64) | 345 | `[26, 42]` | 10 | 470 | Ranged (Fogo) | `tibia_dragon_ham`, `tibia_royal_helmet`, `tibia_fire_sword`, `tibia_tower_shield` |
| **91–100** | `poco_coracao` *(Coração do Poço)* | `tibia_warlock` | Feiticeiro Arcano (Warlock) | #130 (32×32) | 395 | `[28, 45]` | 10 | 560 | Ranged (Arcano) | `tibia_golden_armor`, `tibia_skull_staff`, `tibia_mana_fluid`, `sapphire_gem` |
| **91–100** | `poco_coracao` | `tibia_demon` | Demônio Abissal (Demon) | #35 (64×64) | 520 | `[32, 50]` | 12 | 780 | Ranged (Fogo) / Elite | `tibia_magic_plate_armor`, `tibia_magic_sword`, `tibia_mastermind_shield`, `tibia_demon_helmet`, `tibia_giant_sword` |

> **Nota sobre o Bat (Morcego):** No `Tibia.dat` 7.40 auditado, o outfit `#122` (Bat) ainda não possuía frames (foi introduzido na versão 7.5/7.6), e *The Well* já possui o `cave_bat` nativo configurado nos andares do Poço (`poco_verde` a `poco_coracao`). Manteremos o `cave_bat` nativo atuando junto aos novos `tibia_rat` e `cave_rat` nos andares iniciais!

---

## 4. Mapeamento de Itens do Tibia que Fazem Sentido no Loop de *The Well*

*The Well* tem um loop de **exploração vertical/extração + sobrevivência (Fome, HP, Estamina, O2) + progressão de equipamento + economia comercial**. Selecionamos **36 itens clássicos do Tibia** que enriquecem cada etapa desse loop sem inflar itens inúteis:

### 4.1 Consumíveis de Sobrevivência e Combate (6 itens)
| ID | Nome | Tipo | Efeito no Loop | Peso | Raridade | Preço Base |
|---|---|---|---|---|---|---|
| `tibia_cheese` | Queijo Clássico | `consumable` | `foodRestore: 18`, `staminaRestore: 8` | 0.4 | `common` | 5 |
| `tibia_meat` | Carne Clássica | `consumable` | `foodRestore: 30`, `staminaRestore: 12` | 0.6 | `common` | 10 |
| `tibia_ham` | Presunto Clássico | `consumable` | `foodRestore: 45`, `staminaRestore: 20` | 0.9 | `uncommon` | 18 |
| `tibia_dragon_ham` | Presunto de Dragão | `consumable` | `foodRestore: 75`, `hpRestore: 25`, `staminaRestore: 40` | 1.2 | `rare` | 65 |
| `tibia_life_fluid` | Fluido de Vida | `consumable` | `hpRestore: 50` | 0.35 | `uncommon` | 45 |
| `tibia_mana_fluid` | Fluido de Mana | `consumable` | `staminaRestore: 50`, `hpRestore: 15` | 0.35 | `uncommon` | 50 |

### 4.2 Tesouros e Commodities de Extração (3 itens)
| ID | Nome | Tipo | Função | Peso | Raridade | Preço Base |
|---|---|---|---|---|---|---|
| `tibia_gold_coin` | Moeda de Ouro Tibiana | `material` | Venda / tesouro leve de extração | 0.05 | `common` | 12 |
| `tibia_scarab_coin` | Moeda Escaravelho | `material` | Relíquia das dunas e criptas | 0.1 | `rare` | 85 |
| `tibia_small_emerald` | Esmeralda Pequena | `material` | Gema comercial para mercadores | 0.15 | `rare` | 140 |

### 4.3 Armas Clássicas (12 itens — Curva Early → Endgame)
| ID | Nome | Dano `[min, max]` | Durabilidade | Raridade | Preço Base | Andares-Alvo |
|---|---|---|---|---|---|---|
| `tibia_short_sword` | Espada Curta (Short Sword) | `[6, 11]` | 65 | `common` | 28 | 1–10 |
| `tibia_mace` | Maça de Ferro (Mace) | `[7, 13]` | 80 | `uncommon` | 45 | 1–20 |
| `tibia_katana` | Katana Clássica | `[8, 14]` | 90 | `uncommon` | 60 | 11–30 |
| `tibia_spike_sword` | Espada de Espinhos (Spike Sword) | `[11, 18]` | 125 | `rare` | 140 | 21–40 |
| `tibia_broadsword` | Espada Larga (Broadsword) | `[13, 21]` | 140 | `rare` | 190 | 31–60 |
| `tibia_battle_hammer` | Martelo de Batalha | `[14, 22]` | 145 | `rare` | 210 | 41–70 |
| `tibia_halberd` | Alabarda (Halberd) | `[16, 25]` | 150 | `rare` | 260 | 51–70 |
| `tibia_two_handed_sword` | Montante (Two-Handed Sword) | `[17, 27]` | 160 | `rare` | 310 | 41–70 |
| `tibia_fire_sword` | Espada Flamejante (Fire Sword) | `[18, 28]` | 190 | `epic` | 520 | 51–90 |
| `tibia_skull_staff` | Cajado de Crânio (Skull Staff) | `[19, 29]` | 195 | `epic` | 560 | 71–100 |
| `tibia_giant_sword` | Espada Gigante (Giant Sword) | `[23, 35]` | 220 | `epic` | 920 | 81–100 |
| `tibia_magic_sword` | Espada Mágica (Magic Sword / SoV) | `[28, 42]` | 300 | `legendary` | 2200 | 91–100 |

### 4.4 Armaduras, Elmos e Escudos Clássicos (23 itens)
- **Elmos (`helmet`, 6 itens):**
  - `tibia_brass_helmet` (Def 3, `uncommon`), `tibia_viking_helmet` (Def 4, `uncommon`), `tibia_steel_helmet` (Def 5, `rare`), `tibia_crown_helmet` (Def 7, `rare`), `tibia_royal_helmet` (Def 8, `epic`), `tibia_demon_helmet` (Def 10, `legendary`).
- **Armaduras (`armor`, 7 itens):**
  - `tibia_brass_armor` (Def 5, `uncommon`), `tibia_scale_armor` (Def 6, `uncommon`), `tibia_plate_armor` (Def 8, `rare`), `tibia_knight_armor` (Def 10, `rare`), `tibia_crown_armor` (Def 11, `epic`), `tibia_golden_armor` (Def 13, `epic`), `tibia_magic_plate_armor` (MPA — Def 15, `legendary`).
- **Escudos (`shield`, 10 itens):**
  - `tibia_brass_shield` (Def 4, `common`), `tibia_plate_shield` (Def 5, `uncommon`), `tibia_battle_shield` (Def 6, `uncommon`), `tibia_dwarven_shield` (Def 7, `rare`), `tibia_beholder_shield` (Def 7, `rare`), `tibia_guardian_shield` (Def 8, `rare`), `tibia_dragon_shield` (Def 9, `epic`), `tibia_tower_shield` (Def 9, `epic`), `tibia_vampire_shield` (Def 10, `epic`), `tibia_mastermind_shield` (MMS — Def 12, `legendary`).

---

## 5. Plano de Migração de Assets (`public/assets/tibia/`)

Na **Fase 2**, serão copiados e extraídos os seguintes arquivos para `The-Well/public/assets/tibia/`:

### 5.1 Cópias Diretas de PNGs dos Repositórios de Origem
- **De `poketibia-singleplayer-web/assets/images/` → `public/assets/tibia/sheets/`:**
  - `creatures.png` (768×32 — spritesheet animado de Cavaleiro/Tartaruga)
  - `sprites.png` (806×34) + `sprites.json`
  - `atlas.png` (196×86)
- **De `html5-tibia-client-poketibia-singleplayer/png/` → `public/assets/tibia/ui/`:**
  - Slots de equipamento: `armor.png`, `head.png`, `legs.png`, `boots.png`, `backpack.png`, `left.png`, `right.png`, `quiver.png`, `ring.png`, `shoulder.png`, `item.png`, `icon-key.png`
  - Atlas de ícones/magias e caveiras: `icons.png`, `skulls.png`
- **De `html5-tibia-client-poketibia-singleplayer/png/status/` → `public/assets/tibia/status/`:**
  - Todos os 11 ícones de condição (`status-bleeding.png`, `status-burning.png`, `status-combat.png`, `status-drunk.png`, `status-electrified.png`, `status-haste.png`, `status-hungry.png`, `status-invisible.png`, `status-magic-shield.png`, `status-poisoned.png`, `status-protection-zone.png`).

### 5.2 Extração Otimizada de Sprites do Tibia 7.4 (`Tibia.dat` + `Tibia.spr`)
Em vez de embarcar `Tibia.spr` (9,3 MB) no repositório web, um script de extração offline na Fase 2 decodificará diretamente de `html5-tibia-client-poketibia-singleplayer/data/74/Tibia.{dat,spr}`:
- **`public/assets/tibia/mobs/<mob_id>.png`** (22 spritesheets horizontais animados — 3 ou 6 frames × 32×32 ou 64×64 com transparência RGBA limpa, prontos para o `SpriteManager` e `BillboardSprites25D`).
- **`public/assets/tibia/items/<item_id>.png`** (ícones 32×32 RGBA fiéis ao Tibia 7.4 para os 44 itens listados na Seção 4).

### 5.3 Registro Tipado (`src/renderCommon/game/data/tibiaAssetsRegistry.ts`)
- Exportará constantes de URL relativas (`./assets/tibia/...`, compatíveis com `base: './'` do GitHub Pages) para todos os mobs, itens, UI e status, além de uma função `registerTibiaSprites()` que registra automaticamente os sprites no `SpriteManager` como presets.

---

## 6. Roadmap Resumido das Próximas Fases

- **Fase 2 — Extração e Migração de Assets:** Copiar PNGs de UI/sheets, extrair os PNGs dos 22 mobs e 44 itens de `Tibia.dat`/`Tibia.spr` para `public/assets/tibia/`, e criar `src/renderCommon/game/data/tibiaAssetsRegistry.ts`.
- **Fase 3 — Integração de Mobs, Itens e Loot:** Criar `src/renderCommon/game/data/tibiaData.ts` usando `ItemDefinition`, `MobDefinition` e `LootTable` (`MobDrop[]`), conectar em `customRegistry.ts` (`GameRegistry` + `Object.assign` seguro em `ITEMS`/`MOBS` + `COMMODITY_BASE_PRICES` se aplicável) e registrar os sprites no boot.
- **Fase 4 — Spawn e Balanceamento:** Adaptar `src/renderCommon/world/wellDungeon.ts` (pools de mobs Tibia por andar + equipamentos clássicos nas lootboxes do Poço), conectar o pool no spawner do Poço e adicionar em `src/renderCommon/game/combat.ts` apenas o registro de drops extras/spawn de Tibia sem tocar na matemática de combate; validar com `npm run lint` e `npm run dev`.
- **Fase 5 — Preparação para GitHub Pages e Portfólio:** Configurar `base: './'` em `vite.config.ts`, confirmar ausência de rotas quebradas em reload (SPA sem React Router), criar `.github/workflows/deploy.yml` para deploy automático na `gh-pages` a cada push na `main`, validar `npm run build` e fornecer guia de embed (`iframe` / link direto) para o portfólio.
