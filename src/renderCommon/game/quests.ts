/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * quests.ts - Sistema de progressão de missões guiadas.
 */

import { INITIAL_QUESTS, QuestDefinition, QuestObjective } from './data/questData';
import { ITEMS } from './data/itemData';
import { SoundManager } from './audio';
import type { Player } from './player';

export type QuestStatus = 'locked' | 'active' | 'completed' | 'claimed';

export interface QuestState {
  id: string;
  status: QuestStatus;
  objectives: QuestObjective[];
}

export class QuestManager {
  public quests: QuestState[] = [];
  public activeQuestId: string = 'quest_1_talk_npc';
  public onQuestCompleted?: (quest: QuestState, def: QuestDefinition) => void;

  constructor(saved?: QuestState[]) {
    if (saved && Array.isArray(saved) && saved.length > 0) {
      this.deserialize(saved);
    } else {
      this.reset();
    }
  }

  public reset() {
    this.quests = INITIAL_QUESTS.map((def, idx) => ({
      id: def.id,
      status: idx === 0 ? 'active' : 'locked',
      objectives: def.objectives.map((o) => ({ ...o })),
    }));
    this.activeQuestId = INITIAL_QUESTS[0]?.id || 'quest_1_talk_npc';
  }

  private getDef(questId: string): QuestDefinition | undefined {
    return INITIAL_QUESTS.find((q) => q.id === questId);
  }

  private progressObjective(questId: string, objectiveId: string, amount: number, isAbsolute: boolean = false) {
    const q = this.quests.find((st) => st.id === questId);
    if (!q || q.status !== 'active') return;
    const obj = q.objectives.find((o) => o.id === objectiveId);
    if (!obj || obj.completed) return;

    obj.current = isAbsolute ? Math.max(obj.current, amount) : Math.min(obj.required, obj.current + amount);
    if (obj.current >= obj.required) {
      obj.current = obj.required;
      obj.completed = true;
    }

    if (q.objectives.every((o) => o.completed)) {
      q.status = 'completed';
      const def = this.getDef(q.id);
      if (def) {
        SoundManager.playLevelUp();
        this.onQuestCompleted?.(q, def);
      }
    }
  }

  public onStepTaken(_x: number, y: number) {
    if (y <= 30) {
      this.progressObjective('quest_12_crypt', 'reach_north', 1, true);
    }
  }

  public onTalkToNpc(npcId: string) {
    if (npcId === 'npc_herbalist' || npcId.includes('herbalist')) {
      this.progressObjective('quest_1_talk_npc', 'talk_silas', 1, true);
    }
  }

  public onDescendWellFloor(floor: number) {
    if (floor >= 1) {
      this.progressObjective('quest_5_descend_well', 'descend_well_1', 1, true);
    }
  }

  public onForageFood(_qty: number = 1) {
    // Mantido por compatibilidade com chamadas legadas
  }

  public onHarvestItem(itemId: string, qty: number) {
    if (itemId === 'herbs') {
      this.progressObjective('quest_2_collect_herbs', 'collect_herbs', qty);
    }
    if (itemId === 'wheat') this.progressObjective('quest_7_farming', 'harvest_wheat', qty);
  }

  public onCraftItem(itemId: string, qty: number) {
    if (itemId === 'bread') this.progressObjective('quest_8_baking', 'craft_bread', qty);
    if (itemId === 'healing_potion_minor' || itemId === 'healing_potion_greater') {
      this.progressObjective('quest_4_craft_potion', 'craft_potion', qty);
      this.progressObjective('quest_11_alchemy', 'craft_potion', qty);
    }
  }

  public onBuildStructure(type: string) {
    if (type === 'campfire') this.progressObjective('quest_6_campfire', 'build_campfire', 1);
  }

  public onEquipItem(_itemId: string, slotType: string) {
    if (slotType === 'weapon') {
      this.progressObjective('quest_3_equip_weapon', 'equip_weapon', 1, true);
      this.progressObjective('quest_9_weapon', 'equip_weapon', 1, true);
    }
  }

  public onMobDefeated(mobId?: string) {
    if (!mobId || mobId === 'green_slime' || mobId.includes('slime') || mobId === 'training_dummy') {
      this.progressObjective('quest_3_equip_weapon', 'defeat_slime', 1);
    }
    this.progressObjective('quest_10_combat', 'defeat_mob', 1);
  }

  public getActiveQuest(): { state: QuestState; def: QuestDefinition } | null {
    let state =
      this.quests.find((q) => q.id === this.activeQuestId && (q.status === 'active' || q.status === 'completed')) ||
      this.quests.find((q) => q.status === 'active' || q.status === 'completed');
    if (!state) return null;
    const def = this.getDef(state.id);
    if (!def) return null;
    return { state, def };
  }

  public setActiveQuest(questId: string) {
    const q = this.quests.find((st) => st.id === questId);
    if (q) this.activeQuestId = q.id;
  }

  public claimReward(questId: string, player: Player): { success: boolean; message: string } {
    const q = this.quests.find((st) => st.id === questId);
    const def = this.getDef(questId);
    if (!q || !def) return { success: false, message: 'Missão não encontrada.' };
    if (q.status !== 'completed') return { success: false, message: 'Conclua os objetivos primeiro.' };

    q.status = 'claimed';

    if (def.rewards.xp) {
      const leveled = player.survival.addXp(def.rewards.xp);
      if (leveled) player.progression.onLevelUp();
    }
    if (def.rewards.copper && def.rewards.copper > 0) {
      player.addMoney(def.rewards.copper);
    }
    if (def.rewards.statPoints) {
      player.progression.statPointsAvailable += def.rewards.statPoints;
    }
    if (def.rewards.items) {
      for (const rewardItem of def.rewards.items) {
        player.addItem(rewardItem.itemId, rewardItem.quantity);
      }
    }

    // Desbloqueia próximas missões que dependiam desta
    for (const nextDef of INITIAL_QUESTS) {
      if (nextDef.requiredQuestId === questId) {
        const nextState = this.quests.find((st) => st.id === nextDef.id);
        if (nextState && nextState.status === 'locked') {
          nextState.status = 'active';
          this.activeQuestId = nextState.id;
          // Auto-completa objetivo de equipar arma se o jogador já estiver armado
          if ((nextDef.id === 'quest_3_equip_weapon' || nextDef.id === 'quest_9_weapon') && player.equipment.weapon) {
            this.progressObjective(nextDef.id, 'equip_weapon', 1, true);
          }
        }
      }
    }

    const nextActive = this.quests.find((st) => st.status === 'active');
    if (nextActive) this.activeQuestId = nextActive.id;

    SoundManager.playLevelUp();
    const firstItemName = def.rewards.items?.[0] ? (ITEMS[def.rewards.items[0].itemId]?.name || '') : '';
    return {
      success: true,
      message: `🏆 Recompensa de "${def.title}" resgatada! (${def.rewards.description}${firstItemName ? '' : ''})`,
    };
  }

  public serialize(): QuestState[] {
    return this.quests.map((q) => ({
      id: q.id,
      status: q.status,
      objectives: q.objectives.map((o) => ({ ...o })),
    }));
  }

  public deserialize(saved: QuestState[]) {
    if (!Array.isArray(saved) || saved.length === 0) {
      this.reset();
      return;
    }
    const byId = new Map(saved.map((q) => [q.id, q]));
    this.quests = INITIAL_QUESTS.map((def, idx) => {
      const found = byId.get(def.id);
      if (!found) {
        return {
          id: def.id,
          status: idx === 0 ? 'active' : 'locked',
          objectives: def.objectives.map((o) => ({ ...o })),
        };
      }
      return {
        id: def.id,
        status: found.status,
        objectives: def.objectives.map((o) => {
          const savedObj = found.objectives?.find((so) => so.id === o.id);
          return savedObj ? { ...o, ...savedObj } : { ...o };
        }),
      };
    });
    const active = this.quests.find((q) => q.status === 'active' || q.status === 'completed');
    if (active) this.activeQuestId = active.id;
  }
}
