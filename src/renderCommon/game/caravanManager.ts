/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * caravanManager.ts - Gerenciador completo de contratos de caravana comercial e transporte de carga.
 * Controla integridade da carga, riscos de rota, emboscadas de bandidos e bonificações geopolíticas.
 */

import {
  CaravanContract,
  ActiveCaravanState,
  CANONICAL_CARAVANS,
} from './data/caravanData';
import { Player } from './player';
import { FactionManager } from './factionManager';
import { SettlementManager } from './settlementManager';

export interface CaravanDeliveryResult {
  success: boolean;
  message: string;
  payoutCopper: number;
  reputationGained: number;
  prosperityGained: number;
  integrityMultiplier: number;
  rumorLogs: string[];
}

export class CaravanManager {
  public availableContracts: CaravanContract[] = [];
  public activeContract: ActiveCaravanState | null = null;
  private ambushIntervalSec: number = 30;

  constructor() {
    this.refreshAvailableContracts();
  }

  // Atualiza a lista de contratos disponíveis
  public refreshAvailableContracts() {
    this.availableContracts = [...CANONICAL_CARAVANS];
  }

  // Aceita um novo contrato de transporte
  public acceptContract(
    contractId: string,
    player: Player,
    isEscorted: boolean = false
  ): { success: boolean; message: string } {
    if (this.activeContract) {
      return {
        success: false,
        message: 'Você já possui um contrato de caravana em andamento! Entregue ou abandone o atual antes.',
      };
    }

    const contract = this.availableContracts.find((c) => c.id === contractId);
    if (!contract) {
      return {
        success: false,
        message: 'Contrato comercial não encontrado ou já expirado.',
      };
    }

    // Calcula distância inicial (considerando andares de O Poço caso seja missão subterrânea)
    const distanceAtStart =
      contract.destDungeonFloor && contract.destDungeonFloor > 0
        ? Math.abs(contract.destDungeonFloor - (player.dungeonFloor || 0)) * 25 + 15
        : Math.hypot(player.tileX - contract.destX, player.tileY - contract.destY);

    // Intervalo de emboscada baseado no risco
    switch (contract.riskLevel) {
      case 'baixo':
        this.ambushIntervalSec = 45;
        break;
      case 'médio':
        this.ambushIntervalSec = 35;
        break;
      case 'alto':
        this.ambushIntervalSec = 25;
        break;
      case 'extremo':
        this.ambushIntervalSec = 18;
        break;
    }

    this.activeContract = {
      contract,
      cargoHealth: 100,
      acceptedAtTimeSec: 0,
      ambushTimerSec: this.ambushIntervalSec,
      distanceAtStart,
      isEscorted,
    };

    const escortNote = isEscorted ? ' [MODO ESCOLTA PESSOAL ATIVO: Bônus 2.2x de Recompensa]' : '';
    return {
      success: true,
      message: `Contrato aceito: "${contract.title}". Carga "${contract.cargoName}" (${contract.cargoWeightKg}kg) despachada.${escortNote}`,
    };
  }

  // Calcula a distância atual até o destino (Overworld, subsolo Z ou andares de O Poço)
  public getDistanceToDestination(
    playerX: number,
    playerY: number,
    playerZ: number,
    playerDungeonFloor: number = 0,
    playerWellId: string | null = null
  ): number {
    if (!this.activeContract) return 0;
    const { destX, destY, destZ, destDungeonFloor, destWellId } = this.activeContract.contract;
    if (destDungeonFloor && destDungeonFloor > 0) {
      const sameWell = !destWellId || playerWellId === destWellId;
      if (playerDungeonFloor === destDungeonFloor && sameWell) {
        return Math.round(Math.hypot(playerX - destX, playerY - destY));
      }
      return Math.round(Math.abs(destDungeonFloor - playerDungeonFloor) * 25 + 15);
    }
    const floorPenalty = playerDungeonFloor > 0 ? playerDungeonFloor * 25 + 30 : 0;
    const zPenalty = Math.abs(playerZ - destZ) * 60; // Penalidade se estiver em Z diferente
    return Math.round(Math.hypot(playerX - destX, playerY - destY) + zPenalty + floorPenalty);
  }

  // Verifica se o jogador está próximo o suficiente do destino para entrega
  public canDeliver(
    playerX: number,
    playerY: number,
    playerZ: number,
    playerDungeonFloor: number = 0,
    playerWellId: string | null = null
  ): boolean {
    if (!this.activeContract) return false;
    const { destX, destY, destZ, destDungeonFloor, destWellId } = this.activeContract.contract;
    if (destDungeonFloor && destDungeonFloor > 0) {
      if (playerDungeonFloor !== destDungeonFloor) return false;
      if (destWellId && playerWellId !== destWellId) return false;
      const dist = Math.hypot(playerX - destX, playerY - destY);
      return dist <= 16;
    }
    if (playerDungeonFloor > 0) return false;
    if (playerZ !== destZ) return false;
    const dist = Math.hypot(playerX - destX, playerY - destY);
    return dist <= 14;
  }

  // Atualiza o temporizador de emboscadas ao transitar por áreas selvagens
  // Estradas pavimentadas reduzem o risco de emboscada em ~62%
  public tickAmbush(dt: number, inWilderness: boolean, onRoad: boolean = false): boolean {
    if (!this.activeContract || !inWilderness) return false;

    const rateMult = onRoad ? 0.38 : 1.0;
    this.activeContract.ambushTimerSec -= dt * rateMult;
    if (this.activeContract.ambushTimerSec <= 0) {
      // Reinicia temporizador
      this.activeContract.ambushTimerSec = this.ambushIntervalSec + (Math.random() * 10 - 5);
      return true; // Disparar emboscada!
    }
    return false;
  }

  // Aplica dano à carga se o jogador for duramente atingido
  public damageCargo(amount: number) {
    if (!this.activeContract) return;
    this.activeContract.cargoHealth = Math.max(10, this.activeContract.cargoHealth - Math.round(amount * 0.4));
  }

  // Entrega a carga no destino com cálculo de integridade, rep e prosperidade
  public deliverContract(
    player: Player,
    factionManager: FactionManager,
    settlementManager: SettlementManager
  ): CaravanDeliveryResult {
    if (!this.activeContract) {
      return {
        success: false,
        message: 'Nenhum contrato ativo para entrega.',
        payoutCopper: 0,
        reputationGained: 0,
        prosperityGained: 0,
        integrityMultiplier: 1,
        rumorLogs: [],
      };
    }

    const { contract, cargoHealth, isEscorted } = this.activeContract;
    const integrityMult = Math.max(0.4, cargoHealth / 100);
    const escortBonus = isEscorted ? 2.2 : 1.0;
    const finalPayout = Math.round(contract.rewardCopper * integrityMult * escortBonus);
    const finalRep = Math.round(contract.rewardReputation * (integrityMult >= 0.8 ? 1.0 : 0.75) * (isEscorted ? 1.6 : 1.0));
    const finalProsperity = Math.round(contract.prosperityBonus * integrityMult * (isEscorted ? 1.4 : 1.0));

    // 1. Pagar jogador na carteira
    player.addMoney(finalPayout);

    // 2. Conceder reputação com a facção de destino (ativa cascata de boatos diplomáticos)
    const repResult = factionManager.modifyReputation(
      contract.targetFactionId,
      finalRep,
      `Entrega de caravana comercial: ${contract.title}`
    );

    // Se foi escoltada, bonificar também a facção de origem
    if (isEscorted) {
      factionManager.modifyReputation(
        contract.factionId,
        Math.round(finalRep * 0.5),
        `Bônus de escolta heroica: ${contract.title}`
      );
    }

    // 3. Aumentar prosperidade do assentamento de destino
    const prospResult = settlementManager.addProsperity(
      contract.destinationSettlementId,
      finalProsperity
    );

    const stageNote = prospResult.stageChanged
      ? ` 🏛️ ${contract.destinationName} EVOLUIU PARA O ESTÁGIO DE CRESCIMENTO ${prospResult.newStage}!`
      : '';

    const escortMsg = isEscorted ? ' ★ ESCOLTA BEM-SUCEDIDA (BÔNUS 2.2X PAGO)! ★' : '';
    const message = `Caravana concluída! Carga entregue com integridade de ${cargoHealth}%.${escortMsg} Recebeu ${finalPayout} Cobres, +${finalRep} Reputação e o assentamento ganhou +${finalProsperity}% de Prosperidade.${stageNote}`;

    // Limpar contrato ativo
    this.activeContract = null;

    return {
      success: true,
      message,
      payoutCopper: finalPayout,
      reputationGained: finalRep,
      prosperityGained: finalProsperity,
      integrityMultiplier: integrityMult,
      rumorLogs: repResult.rumorLogs,
    };
  }

  // Abandona o contrato ativo com leve penalidade
  public cancelContract(
    factionManager: FactionManager
  ): { success: boolean; message: string } {
    if (!this.activeContract) {
      return { success: false, message: 'Nenhum contrato ativo para cancelar.' };
    }

    const { contract } = this.activeContract;
    factionManager.modifyReputation(
      contract.factionId,
      -8,
      `Contrato de caravana abandonado: ${contract.title}`
    );

    this.activeContract = null;
    return {
      success: true,
      message: `Contrato de caravana abandonado. A facção contratante considerou isso uma quebra de honra comercial (-8 Rep).`,
    };
  }

  // Serialização para persistência
  public serialize(): any {
    return {
      activeContract: this.activeContract,
    };
  }

  // Desserialização
  public deserialize(data: any) {
    if (!data) return;
    if (data.activeContract) {
      this.activeContract = data.activeContract;
    }
  }
}
