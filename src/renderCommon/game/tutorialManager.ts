/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * tutorialManager.ts - Tutorial Não-Linear (5 Marcos), Bênção Inicial, Penalidade e Redenção.
 */

import type { Player } from './player';
import type { GameEngine } from './engine';
import { SoundManager } from './audio';

export type TutorialMilestoneId = 'step_move' | 'step_forage' | 'step_craft' | 'step_combat' | 'step_skill';

export interface TutorialMilestone {
  id: TutorialMilestoneId;
  title: string;
  description: string;
  completed: boolean;
}

export interface TutorialSnapshot {
  status: 'active' | 'completed' | 'skipped' | 'redeemed';
  milestones: TutorialMilestone[];
  completedCount: number;
  allMilestonesDone: boolean;
  isModalOpen: boolean;
  penaltyActive: boolean;
  blessingActive: boolean;
}

const DEFAULT_MILESTONES: TutorialMilestone[] = [
  { id: 'step_move', title: '1. Primeiros Passos', description: 'Caminhe usando WASD ou Setas pelo vilarejo.', completed: false },
  { id: 'step_forage', title: '2. Provisões', description: 'Colha frutas/ervas [E] ou consuma um alimento na hotbar [F].', completed: false },
  { id: 'step_craft', title: '3. Coleta ou Ofício', description: 'Colete recursos [E], construa [B] ou fabrique na bancada [K].', completed: false },
  { id: 'step_combat', title: '4. Batismo em Combate', description: 'Derrote uma criatura selvagem ou Boneco de Treino.', completed: false },
  { id: 'step_skill', title: '5. Domínio da Árvore 8x8', description: 'Desbloqueie um nó na Árvore 8x8 [N] ou use uma Skill de Boss [1-6].', completed: false },
];

export class TutorialManager {
  public status: 'active' | 'completed' | 'skipped' | 'redeemed' = 'active';
  public milestones: TutorialMilestone[] = DEFAULT_MILESTONES.map((m) => ({ ...m }));
  public isModalOpen: boolean = false;
  public penaltyActive: boolean = false;
  public blessingActive: boolean = false;

  public markMilestone(id: TutorialMilestoneId): boolean {
    const m = this.milestones.find((item) => item.id === id);
    if (!m || m.completed) return false;
    m.completed = true;
    return true;
  }

  public getDrainMultiplier(): number {
    return this.penaltyActive ? 1.15 : 1.0;
  }

  public completeWithBlessing(player: Player, engine: GameEngine): { success: boolean; message: string } {
    if (this.status === 'completed' || this.status === 'redeemed') {
      return { success: false, message: 'Bênção do tutorial já recebida.' };
    }
    const allDone = this.milestones.every((m) => m.completed);
    if (!allDone) {
      return { success: false, message: 'Conclua os 5 marcos antes de reivindicar a Bênção!' };
    }

    this.status = 'completed';
    this.blessingActive = true;
    this.penaltyActive = false;
    this.isModalOpen = false;

    player.survival.maxHp += 15;
    player.survival.hp = player.survival.maxHp;
    player.survival.maxMp += 10;
    player.survival.mp = player.survival.maxMp;
    player.progression.statPointsAvailable += 2;
    player.progression.skillPointsAvailable += 1;
    player.addItem('iron_bar', 2);
    engine.factionManager.modifyReputation('faction_porto_seguro', 10, 'Conclusão do Treinamento');
    SoundManager.playLevelUp();

    return {
      success: true,
      message: '✨ Bênção dos Antigos concedida: +15 HP Máx, +10 MP Máx, +2 Atributos, +1 Ponto 8x8, 2x Ferro e +10 Reputação!',
    };
  }

  public skipWithPenalty(player: Player, engine: GameEngine): { success: boolean; message: string } {
    if (this.status !== 'active') {
      return { success: false, message: 'O tutorial já foi finalizado ou pulado.' };
    }
    this.status = 'skipped';
    this.penaltyActive = true;
    this.blessingActive = false;
    this.isModalOpen = false;

    player.survival.maxHp = Math.max(50, player.survival.maxHp - 10);
    player.survival.hp = Math.min(player.survival.hp, player.survival.maxHp);
    engine.factionManager.modifyReputation('faction_porto_seguro', -15, 'Desistência do Treinamento');

    return {
      success: true,
      message: '⚠ Tutorial pulado! Penalidade aplicada: -10 HP Máx, +15% dreno de fome e -15 Reputação (Redima-se no Nv.4 ou ao derrotar um Chefe!).',
    };
  }

  public checkRedemption(player: Player, engine: GameEngine, fromBoss: boolean): boolean {
    if (this.status !== 'skipped') return false;
    if (!fromBoss && player.survival.level < 4) return false;

    this.status = 'redeemed';
    this.penaltyActive = false;
    this.blessingActive = true;
    player.survival.maxHp += 25; // Restaura os -10 e concede +15 líquido
    player.survival.hp = player.survival.maxHp;
    engine.factionManager.modifyReputation('faction_porto_seguro', 25, 'Redenção Heroica');
    SoundManager.playLevelUp();
    engine.addLog('🌟 REDENÇÃO CONCLUÍDA! A maldição foi dissipada e você recebeu a Bênção dos Antigos (+25 HP Máx e +25 Reputação)!', 'info');
    return true;
  }

  public getSnapshot(): TutorialSnapshot {
    const completedCount = this.milestones.filter((m) => m.completed).length;
    return {
      status: this.status,
      milestones: this.milestones.map((m) => ({ ...m })),
      completedCount,
      allMilestonesDone: completedCount === this.milestones.length,
      isModalOpen: this.isModalOpen,
      penaltyActive: this.penaltyActive,
      blessingActive: this.blessingActive,
    };
  }

  public serialize() {
    return {
      status: this.status,
      milestones: this.milestones.map((m) => ({ id: m.id, completed: m.completed })),
      penaltyActive: this.penaltyActive,
      blessingActive: this.blessingActive,
    };
  }

  public deserialize(data: any) {
    if (!data) return;
    if (data.status) this.status = data.status;
    this.penaltyActive = !!data.penaltyActive;
    this.blessingActive = !!data.blessingActive;
    if (Array.isArray(data.milestones)) {
      for (const sm of data.milestones) {
        const target = this.milestones.find((m) => m.id === sm.id);
        if (target) target.completed = !!sm.completed;
      }
    }
  }
}
