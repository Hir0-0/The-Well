/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * editor.ts - Lógica operacional do Editor In-Game: ferramentas de pintura de chunks,
 * spawners manuais, conjuração de feitiços customizados e recarregamento a quente.
 */

import { GameRegistry, CustomSpell } from './data/customRegistry';
import { GameEngine } from './engine';
import { TileType, TILE_DEFINITIONS } from './data/worldConfig';
import { Z_LAYER_INFO, getZLayerName, WfcRuleset, WfcLayerKind, WfcHierarchyConfig, LOCAL_Z_MIN, LOCAL_Z_MAX } from '../world/data/wfcRules';
import { generateWfcGrid, runFloodFillBfs } from '../world/wfc';
import { generateWfc3x3Preview } from '../world/wfc3Level';

export class InGameEditor {
  // Spawna uma criatura diretamente ao lado do jogador para teste imediato
  public static spawnMobNearPlayer(engine: GameEngine, mobId: string): boolean {
    const px = engine.player.tileX;
    const py = engine.player.tileY;

    // Procura tile livre ao redor do jogador
    const offsets = [
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
      { dx: 2, dy: 0 },
      { dx: 0, dy: 2 },
    ];

    for (const off of offsets) {
      const sx = px + off.dx;
      const sy = py + off.dy;
      if (!engine.world.isSolid(sx, sy)) {
        const mob = engine.mobManager.createMob(mobId, sx, sy);
        if (mob) {
          engine.addLog(`[Editor] ${mob.def.name} spawnado em X:${sx} Y:${sy}!`, 'info');
          engine.combatManager.addFloatingText(sx + 0.5, sy - 0.2, 'SPAWN!', '#a855f7', engine.worldTimeSec);
          return true;
        }
      }
    }
    return false;
  }

  // Pinta um tile no mundo (padrão Z=0)
  public static paintTile(engine: GameEngine, worldX: number, worldY: number, tileType: TileType) {
    GameRegistry.setChunkTile(worldX, worldY, tileType);
    engine.addLog(`[Editor] Tile em (${worldX}, ${worldY}) pintado com sucesso.`, 'info');
  }

  // Teleporta o jogador para uma camada Z específica (-3 Abismo até +10 Cume Supremo)
  public static teleportPlayerZ(engine: GameEngine, targetZ: number): boolean {
    const clampedZ = Math.max(LOCAL_Z_MIN, Math.min(LOCAL_Z_MAX, Math.round(targetZ)));
    engine.player.z = clampedZ;
    // Se o tile atual for sólido nessa camada, transforma em chão andável adequado
    if (engine.world.isSolid(engine.player.tileX, engine.player.tileY, clampedZ)) {
      const fallbackTile = Z_LAYER_INFO[clampedZ]?.defaultFloor ?? TileType.GRASS;
      engine.world.setTile(engine.player.tileX, engine.player.tileY, fallbackTile, true, clampedZ);
    }
    const layerName = getZLayerName(clampedZ);
    engine.addLog(`[Editor] Jogador teleportado para Camada Z=${clampedZ} (${layerName}).`, 'info');
    engine.combatManager.addFloatingText(engine.player.renderX + 0.5, engine.player.renderY - 0.2, `Z=${clampedZ}`, '#38bdf8', engine.worldTimeSec);
    return true;
  }

  // Gera preview 100x100 sob demanda para a aba WFC / Geração no Editor F1
  public static generateWfcPreview(seed: number, ruleset: WfcRuleset) {
    const size = 100;
    const wfc = generateWfcGrid(size, seed, ruleset, undefined, 2);
    const ff = runFloodFillBfs(wfc.grid, size, 50, 50);
    return {
      size,
      grid: wfc.grid,
      collapsed: wfc.collapsed,
      contradictions: wfc.contradictions,
      steps: wfc.steps,
      floodFillPassed: ff.passed,
      walkablePercentage: Math.round((ff.walkableCount / (size * size)) * 100),
      colors: TILE_DEFINITIONS,
    };
  }

  // Gera preview 3x3 chunks (300x300) do WFC Hierárquico 3 Níveis para a aba Preview do Editor F1
  public static generateWfc3x3Preview(
    seed: number,
    hierarchyConfig: WfcHierarchyConfig,
    rulesets: Record<WfcLayerKind, WfcRuleset>
  ) {
    const res = generateWfc3x3Preview(seed, hierarchyConfig, rulesets, 1, 1);
    return {
      ...res,
      colors: TILE_DEFINITIONS,
    };
  }

  // Pinta um tile em uma camada Z específica
  public static paintZTile(engine: GameEngine, worldX: number, worldY: number, z: number, tileType: TileType) {
    engine.world.setTile(worldX, worldY, tileType, true, z);
    engine.addLog(`[Editor] Camada Z=${z} em (${worldX}, ${worldY}) pintada com tipo ${tileType}.`, 'info');
  }

  // Etapa A.6: Pinta bloco específico do Poço / Dungeon lateral 2.5D
  public static paintDungeonTile(engine: GameEngine, worldX: number, worldY: number, tileType: TileType): boolean {
    const wellId = engine.player.activeWellId || engine.world.activeWellId || 'well_1_0';
    const floor = engine.player.dungeonFloor > 0 ? engine.player.dungeonFloor : 1;
    const rx = Math.round(worldX);
    const ry = Math.round(worldY);
    engine.world.wellDungeon.setDungeonEditorTile(wellId, floor, rx, ry, tileType);
    engine.world.visualVersion++;
    const tileName = TILE_DEFINITIONS[tileType]?.name || `Tile ${tileType}`;
    engine.addLog(`[Editor Dungeon] ${tileName} (#${tileType}) aplicado em (${rx}, ${ry}) no Andar ${floor} (${wellId}).`, 'info');
    engine.emitState();
    return true;
  }

  public static clearDungeonFloorEdits(engine: GameEngine): boolean {
    const wellId = engine.player.activeWellId || engine.world.activeWellId || 'well_1_0';
    const floor = engine.player.dungeonFloor > 0 ? engine.player.dungeonFloor : 1;
    engine.world.wellDungeon.clearDungeonEditorTiles(wellId, floor);
    engine.world.visualVersion++;
    engine.addLog(`[Editor Dungeon] Edições customizadas do Andar ${floor} (${wellId}) limpas.`, 'info');
    engine.emitState();
    return true;
  }

  public static warpWellFloor(engine: GameEngine, targetFloor: number): boolean {
    const wellId = engine.player.activeWellId || 'well_1_0';
    const floor = Math.max(1, Math.min(100, Math.round(targetFloor)));
    const well = engine.world.wellDungeon.getWellById(wellId);
    if (engine.player.dungeonFloor === 0 && !engine.player.overworldReturnPos) {
      engine.player.overworldReturnPos = well
        ? { x: well.spawnExitX, y: well.spawnExitY, z: 0 }
        : { x: engine.player.tileX, y: engine.player.tileY, z: 0 };
    }
    engine.world.wellDungeon.crumblingPlatforms.clear();
    engine.player.activeWellId = wellId;
    engine.player.dungeonFloor = floor;
    engine.player.z = 0;
    engine.player.buildingFloor = 0;
    engine.player.activeBuildingId = null;
    engine.player.vx = 0;
    engine.player.vy = 0;
    engine.player.isSwimming = false;
    engine.player.isOnIce = false;
    engine.player.isClimbingWall = false;
    engine.player.isClimbingRope = false;
    engine.player.inUpdraft = false;
    engine.world.wellDungeon.unlockTeleport(wellId, floor);
    engine.world.wellDungeon.recordReachedFloor(wellId, floor);
    engine.world.setDungeonContext(wellId, floor);
    const layout = engine.world.wellDungeon.getFloorLayout(wellId, floor);
    engine.player.setPosition(layout.entryX, layout.entryY);
    engine.mobManager.ensureDungeonFloorMobs(engine.world, wellId, floor);
    engine.world.visualVersion++;
    engine.addLog(`[Editor Dungeon] Teleporte direto para O Poço Andar ${floor}/100 (${layout.biome.name}).`, 'info');
    engine.emitState();
    return true;
  }

  // Associa um sprite customizado (PNG ou Aseprite) a uma criatura (vazio restaura o padrão)
  public static bindSpriteToMob(engine: GameEngine, mobId: string, spriteId: string): boolean {
    const mobDef = GameRegistry.mobs[mobId];
    if (!mobDef) return false;

    if (!spriteId) {
      delete mobDef.customSpriteId;
    } else {
      mobDef.customSpriteId = spriteId;
    }
    GameRegistry.persist();

    for (const [, instance] of engine.mobManager.mobs.entries()) {
      if (instance.mobId === mobId) {
        instance.def.customSpriteId = spriteId || undefined;
      }
    }

    engine.addLog(
      spriteId
        ? `[Editor] Sprite "${spriteId}" associado ao mob "${mobDef.name}"!`
        : `[Editor] Sprite padrão restaurado para o mob "${mobDef.name}".`,
      'info'
    );
    engine.combatManager.addFloatingText(engine.player.renderX + 0.5, engine.player.renderY - 0.2, 'SPRITE MOB OK!', '#10b981', engine.worldTimeSec);
    return true;
  }

  // Associa um sprite PNG/Aseprite ao Jogador principal
  public static bindSpriteToPlayer(engine: GameEngine, spriteId: string): boolean {
    GameRegistry.setPlayerSprite(spriteId);
    engine.addLog(
      spriteId
        ? `[Editor] Sprite "${spriteId}" aplicado ao Personagem Jogador!`
        : `[Editor] Visual procedural padrão restaurado no Personagem Jogador.`,
      'info'
    );
    engine.combatManager.addFloatingText(engine.player.renderX + 0.5, engine.player.renderY - 0.2, 'SPRITE HERÓI OK!', '#38bdf8', engine.worldTimeSec);
    return true;
  }

  // Associa um sprite PNG/Aseprite a um NPC mercador
  public static bindSpriteToNpc(engine: GameEngine, npcId: string, spriteId: string): boolean {
    GameRegistry.setNpcSprite(npcId, spriteId);
    engine.addLog(
      spriteId
        ? `[Editor] Sprite "${spriteId}" vinculado ao NPC "${npcId}".`
        : `[Editor] Sprite padrão restaurado para o NPC "${npcId}".`,
      'info'
    );
    return true;
  }

  // Associa um sprite PNG a um Item (inventário, hotbar, baú, crafting e tooltips)
  public static bindSpriteToItem(engine: GameEngine, itemId: string, spriteId: string): boolean {
    const def = GameRegistry.items[itemId];
    if (!def) return false;
    GameRegistry.setItemSprite(itemId, spriteId);
    engine.emitState();
    engine.addLog(
      spriteId
        ? `[Editor] Ícone PNG "${spriteId}" vinculado ao item "${def.name}".`
        : `[Editor] Ícone padrão restaurado para "${def.name}".`,
      'info'
    );
    return true;
  }

  // Associa um sprite PNG/Spritesheet a um Tile do mundo e invalida chunks em cache se necessário
  public static bindSpriteToTile(engine: GameEngine, tileId: TileType, spriteId: string): boolean {
    GameRegistry.setTileSprite(tileId, spriteId);
    const tileName = TILE_DEFINITIONS[tileId]?.name || `Tile ${tileId}`;
    engine.addLog(
      spriteId
        ? `[Editor] Textura PNG "${spriteId}" aplicada ao tile "${tileName}" (#${tileId}).`
        : `[Editor] Textura procedural restaurada para "${tileName}".`,
      'info'
    );
    return true;
  }

  // Configura manualmente uma regra de adjacência WFC entre Tile A e Tile B e reaplica ao mundo
  public static setManualTileAdjacency(
    engine: GameEngine,
    kind: WfcLayerKind,
    tileA: TileType,
    tileB: TileType,
    allowed: boolean
  ): boolean {
    const rs = GameRegistry.wfcRulesets[kind];
    if (!rs || !rs.rules[tileA] || !rs.rules[tileB]) return false;

    const rA = rs.rules[tileA];
    const rB = rs.rules[tileB];
    if (allowed) {
      if (!rA.allowedNeighbors.includes(tileB)) rA.allowedNeighbors.push(tileB);
      if (!rB.allowedNeighbors.includes(tileA)) rB.allowedNeighbors.push(tileA);
    } else if (tileA !== tileB) {
      rA.allowedNeighbors = rA.allowedNeighbors.filter((t) => t !== tileB);
      rB.allowedNeighbors = rB.allowedNeighbors.filter((t) => t !== tileA);
    }

    GameRegistry.saveWfcRuleset(kind, rs);
    engine.world.invalidateChunks();
    engine.addLog(`[Editor WFC] Adjacência manual atualizada em ${rs.label}: Tile ${tileA} ↔ Tile ${tileB} = ${allowed ? 'PERMITIDO' : 'BLOQUEADO'}.`, 'info');
    return true;
  }

  // Conjura um feitiço customizado do Witchcraft
  public static castCustomSpell(engine: GameEngine, spell: CustomSpell): { success: boolean; message: string } {
    if (engine.player.survival.mp < spell.manaCost) {
      return { success: false, message: `Mana insuficiente (${engine.player.survival.mp}/${spell.manaCost}) para conjurar ${spell.name}.` };
    }

    // Consome Mana
    engine.player.survival.mp -= spell.manaCost;

    if (spell.type === 'heal') {
      engine.player.survival.heal(spell.power);
      engine.combatManager.addFloatingText(
        engine.player.renderX + 0.5,
        engine.player.renderY - 0.4,
        `+${spell.power} HP`,
        spell.effectColor,
        engine.worldTimeSec
      );
      engine.addLog(`Você conjurou ${spell.name} e recuperou ${spell.power} de Vida!`, 'harvest');
      return { success: true, message: `Você conjurou ${spell.name}.` };
    } else if (spell.type === 'buff') {
      engine.player.survival.stamina = Math.min(engine.player.survival.maxStamina, engine.player.survival.stamina + spell.power);
      engine.combatManager.addFloatingText(
        engine.player.renderX + 0.5,
        engine.player.renderY - 0.4,
        `+${spell.power} ESTAMINA`,
        spell.effectColor,
        engine.worldTimeSec
      );
      engine.addLog(`Você conjurou ${spell.name} revigorando seu corpo!`, 'harvest');
      return { success: true, message: `Você conjurou ${spell.name}.` };
    } else if (spell.type === 'damage') {
      // Se houver alvo marcado, atinge o alvo
      let targetMob = engine.combatManager.targetMobUid ? engine.mobManager.mobs.get(engine.combatManager.targetMobUid) : null;

      // Senão busca mob mais próximo em raio de 8 tiles
      if (!targetMob) {
        let minDist = 999;
        for (const [, m] of engine.mobManager.mobs.entries()) {
          const d = Math.hypot(m.tileX - engine.player.tileX, m.tileY - engine.player.tileY);
          if (d < minDist && d <= 8) {
            minDist = d;
            targetMob = m;
          }
        }
      }

      if (!targetMob) {
        return { success: false, message: 'Nenhum alvo ao alcance para o feitiço!' };
      }

      targetMob.currentHp -= spell.power;
      targetMob.isAggro = true;
      engine.combatManager.addFloatingText(
        targetMob.renderX + 0.5,
        targetMob.renderY - 0.4,
        `-${spell.power} MÁGICO`,
        spell.effectColor,
        engine.worldTimeSec
      );
      engine.addLog(`Seu ${spell.name} atingiu ${targetMob.def.name} causando ${spell.power} de dano místico!`, 'combat');

      if (targetMob.currentHp <= 0) {
        engine.combatManager.handlePlayerDeath(engine.player, null, engine.worldTimeSec, engine.addLog.bind(engine));
      }

      return { success: true, message: `Feitiço lançado com sucesso!` };
    }

    return { success: false, message: 'Tipo de feitiço desconhecido.' };
  }

  // Aplica bioma customizado ao mundo
  public static applyBiomeToWorld(engine: GameEngine, biomeId: string): boolean {
    const biome = GameRegistry.biomes[biomeId];
    if (!biome) return false;

    GameRegistry.setActiveBiome(biomeId);
    // Ajusta temperatura base do mundo
    engine.player.survival.temperature = biome.ambientTemp;
    // Força atualização das seeds para repopular mobs e regenerar tiles selvagens
    engine.world.updateSeeds({ ...GameRegistry.worldSeeds });
    engine.addLog(`[Editor] Bioma ativo alterado para "${biome.name}" (${biome.ambientTemp}°C). Chunks regenerados!`, 'info');
    engine.saveGame();
    return true;
  }

  // Recarrega todos os dados sem fechar o jogo
  public static reloadAllData(engine: GameEngine) {
    GameRegistry.loadFromStorage();
    engine.world.updateSeeds(GameRegistry.worldSeeds);
    engine.addLog('[Editor] Todos os bancos de dados de itens, mobs e receitas foram recarregados com sucesso!', 'info');
  }
}

// Dicionário de Documentação e Tooltips Guiados para Usuários Leigos
export const EDITOR_TOOLTIPS = {
  // Mobs
  mobId: 'Identificador único em texto sem espaços (ex: lobo_sombrio, zumbi_antigo). Usado internamente pelo motor.',
  mobName: 'Nome exibido acima da criatura e no chat de combate (ex: Lobo Sombrio Alfa).',
  mobHp: 'Pontos de Vida máximos. Valores recomendados: 25 a 45 (fracos), 60 a 120 (médios), 200+ (chefes).',
  mobDamage: 'Faixa de dano causada por ataque [Mínimo, Máximo]. Exemplo: [8, 16]. O dano final sofrerá redução pela armadura do jogador.',
  mobDefense: 'Armadura passiva que diminui o dano recebido diretamente. Recomendado: 1 a 12.',
  mobSpeed: 'Velocidade de movimento em tiles por segundo. 1.0 é lento, 1.8 é padrão, 2.5 é muito veloz.',
  mobAggro: 'Se ativado, a criatura persegue e ataca o jogador quando este entrar no raio de visão.',
  mobChase: 'Distância em tiles na qual a criatura enxerga o jogador. Recomendado: 5 a 9 tiles.',
  mobArchetype: 'Arquétipo visual base para renderização procedural: Quadrúpede (lobo/urso), Humanoide (esqueleto/guerreiro), Slime (gosma animada), Criatura (rato/coelho) ou Demônio (chifres e garras).',
  mobColors: 'Cores primária (corpo), secundária (detalhes/membros) e dos olhos. O visual é gerado proceduralmente sem necessitar de imagens externas.',

  // Itens
  itemId: 'ID único do item sem acentos nem espaços (ex: machado_ouro, pocao_fogo).',
  itemName: 'Nome que aparece na mochila, tooltips e baús.',
  itemType: 'Categoria de uso do item. Define se pode ser empunhado, vestido, bebido ou colocado no chão.',
  itemWeight: 'Peso em kg. O jogador possui capacidade máxima de carga baseada na Força.',
  itemIconShape: 'Forma geométrica do ícone: espada, machado, picareta, arco, poção, pão, elmo, peitoral, escudo, etc.',

  // Receitas
  recipeProfession: 'Profissão necessária para fabricar: Ferreiro, Carpinteiro, Alfaiate, Culinária, Alquimia, etc.',
  recipeLevel: 'Nível mínimo requerido na profissão para liberar a fabricação.',
  recipeRate: 'Probabilidade base de fabricar com sucesso (0.90 = 90% de chance). Se falhar, consome metade dos materiais.',

  // Biomas
  biomeTemp: 'Temperatura ambiente em Celsius (-10°C gélido até +45°C escaldante). Influencia a sobrevivência do jogador.',
  biomeDanger: 'Classificação de risco da região, alertando sobre a agressividade dos monstros locais.',
};
