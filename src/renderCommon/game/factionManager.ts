// ============================================================================
// TIBIA SURVIVAL 2D - GERENCIADOR DE FACÇÕES E DIPLOMACIA (PATCH 1.2 ETAPA C)
// Reputação (-100 a +100), Grafo Diplomático, Sistema de Boatos e Efeitos Comerciais
// ============================================================================

import {
  FACTIONS,
  FactionDefinition,
  DiplomaticRelation,
  getReputationTier,
  PlayerReputationTier,
} from './data/factions';

export interface FactionReputationState {
  factionId: string;
  reputation: number; // -100 a +100
  tier: PlayerReputationTier;
  knownRumors: string[];
}

export interface FactionSnapshot {
  def: FactionDefinition;
  reputation: number;
  tier: PlayerReputationTier;
  relations: Record<string, DiplomaticRelation>;
}

export interface ReputationChangeResult {
  factionId: string;
  oldRep: number;
  newRep: number;
  delta: number;
  reason?: string;
  rumorLogs: string[];
}

export interface DungeonFactionContest {
  wellId: string;
  wellName: string;
  exploiterFactionId: string;
  protectorFactionId: string;
  exploitationPct: number; // 0..100 (maior = exploração destrutiva avançando)
  stabilityPct: number;    // 0..100 (saúde geológica/ecológica do Poço)
  status: 'contested' | 'exploited' | 'protected' | 'pacified';
  lastActionNote: string;
}

export class FactionManager {
  // Reputação do jogador por facção (-100 a +100, inicial 0)
  public playerReputations: Map<string, number> = new Map();

  // Matriz diplomática entre facções
  public relations: Map<string, Map<string, DiplomaticRelation>> = new Map();

  // Histórico recente de eventos diplomáticos
  public diplomaticEvents: string[] = [];

  // Patch 3.0 Etapa E.4: Disputa de facções por exploração destrutiva vs proteção de O Poço
  public dungeonContests: Map<string, DungeonFactionContest> = new Map();

  constructor() {
    this.initDefaultState();
  }

  private initDefaultState() {
    // 1. Inicializar todas as 15 facções com 0 de reputação
    for (const factionId of Object.keys(FACTIONS)) {
      this.playerReputations.set(factionId, 0);
    }

    // 2. Ordem de Porto Seguro começa com uma leve afeição (+10) pelo cidadão recém-chegado
    this.playerReputations.set('faction_porto_seguro', 10);

    // 3. Inicializar matriz de relações bilaterais
    for (const [fId, def] of Object.entries(FACTIONS)) {
      const relMap = new Map<string, DiplomaticRelation>();
      for (const [targetId, rel] of Object.entries(def.initialRelations)) {
        relMap.set(targetId, rel);
      }
      this.relations.set(fId, relMap);
    }
  }

  // Obter reputação atual do jogador
  public getReputation(factionId: string): number {
    return this.playerReputations.get(factionId) ?? 0;
  }

  // Obter patamar (tier) atual com a facção
  public getTier(factionId: string): PlayerReputationTier {
    const rep = this.getReputation(factionId);
    return getReputationTier(rep);
  }

  // Obter relação entre duas facções
  public getRelation(factionA: string, factionB: string): DiplomaticRelation {
    if (factionA === factionB) return 'allied';
    const relMap = this.relations.get(factionA);
    if (relMap && relMap.has(factionB)) {
      return relMap.get(factionB)!;
    }
    const reverseMap = this.relations.get(factionB);
    if (reverseMap && reverseMap.has(factionA)) {
      return reverseMap.get(factionA)!;
    }
    return 'neutral';
  }

  // Modificar reputação do jogador com mecanismo de Boatos (Rumors / Cascata Diplomática)
  public modifyReputation(
    targetFactionId: string,
    delta: number,
    reason: string = 'Ação no mundo'
  ): ReputationChangeResult {
    const targetDef = FACTIONS[targetFactionId];
    if (!targetDef) {
      return {
        factionId: targetFactionId,
        oldRep: 0,
        newRep: 0,
        delta: 0,
        rumorLogs: [],
      };
    }

    const oldRep = this.getReputation(targetFactionId);
    const newRep = Math.max(-100, Math.min(100, oldRep + delta));
    this.playerReputations.set(targetFactionId, newRep);

    const rumorLogs: string[] = [];
    const directActionSign = delta > 0 ? '+' : '';
    rumorLogs.push(`Reputação com ${targetDef.shortName}: ${directActionSign}${delta} (${newRep}/100) — [${reason}]`);

    // ─── MECANISMO DE BOATOS (EFEITO EM CASCATA) ───────────────────────────
    // Ações geram ecos entre aliados e rivais da facção impactada
    for (const [otherFactionId, otherDef] of Object.entries(FACTIONS)) {
      if (otherFactionId === targetFactionId) continue;

      const relation = this.getRelation(targetFactionId, otherFactionId);

      if (delta > 0) {
        // Se você ajudou uma facção:
        if (relation === 'allied') {
          // Aliados ouvem o boato com bons olhos (+35% do valor)
          const alliedGain = Math.max(1, Math.round(delta * 0.35));
          const oOld = this.getReputation(otherFactionId);
          const oNew = Math.max(-100, Math.min(100, oOld + alliedGain));
          this.playerReputations.set(otherFactionId, oNew);
          rumorLogs.push(`↳ Boato favorável: ${otherDef.shortName} (aliada) aprovou sua conduta (+${alliedGain}).`);
        } else if (relation === 'war' || relation === 'rival') {
          // Inimigos ouvem o boato e desconfiam de você (-40% do valor)
          const rivalLoss = Math.max(1, Math.round(delta * 0.40));
          const oOld = this.getReputation(otherFactionId);
          const oNew = Math.max(-100, Math.min(100, oOld - rivalLoss));
          this.playerReputations.set(otherFactionId, oNew);
          rumorLogs.push(`↳ Boato rival: ${otherDef.shortName} viu com maus olhos sua aliança (-${rivalLoss}).`);
        }
      } else if (delta < 0) {
        // Se você prejudicou uma facção:
        if (relation === 'war' || relation === 'rival') {
          // Inimigos dela acham conveniente ("o inimigo do meu inimigo é útil")
          const enemyGain = Math.max(1, Math.round(Math.abs(delta) * 0.30));
          const oOld = this.getReputation(otherFactionId);
          const oNew = Math.max(-100, Math.min(100, oOld + enemyGain));
          this.playerReputations.set(otherFactionId, oNew);
          rumorLogs.push(`↳ Boato oportuno: ${otherDef.shortName} soube do golpe sofrido por seu rival (+${enemyGain}).`);
        } else if (relation === 'allied') {
          // Aliados dela ficam ofendidos
          const allyLoss = Math.max(1, Math.round(Math.abs(delta) * 0.35));
          const oOld = this.getReputation(otherFactionId);
          const oNew = Math.max(-100, Math.min(100, oOld - allyLoss));
          this.playerReputations.set(otherFactionId, oNew);
          rumorLogs.push(`↳ Boato de traição: ${otherDef.shortName} lamentou seu ato contra seus aliados (-${allyLoss}).`);
        }
      }
    }

    return {
      factionId: targetFactionId,
      oldRep,
      newRep,
      delta,
      reason,
      rumorLogs,
    };
  }

  // Simulação Autônoma de Eventos Diplomáticos a cada novo dia
  public simulateDailyDiplomacy(dayCount: number): string | null {
    // 25% de chance diária de um evento geopolítico autônomo
    const roll = Math.random();
    if (roll < 0.25) {
      const events = [
        'A Ordem de Porto Seguro e o Clã do Ferro Rubro renovaram o Tratado do Aço nas montanhas.',
        'Escaramuças foram relatadas entre os Corsários de Marfim e patrulhas litorâneas.',
        'O Sultão do Oásis Dourado enviou uma grande comitiva de camelos com especiarias ao norte.',
        'Druidas do Círculo Esmeralda bloquearam madeireiros clandestinos nas matas de Porto Seguro.',
        'Magos de Cinzas realizaram experimentos arcanos visíveis como auroras nos picos gelados.',
        'A Guilda dos Escavadores Sombrios descobriu um novo filão de ferro e gemas na camada Z=-2.',
      ];
      const selected = events[Math.floor(Math.random() * events.length)];
      const formatted = `[Dia ${dayCount}] Notícia Geopolítica: ${selected}`;
      this.diplomaticEvents.unshift(formatted);
      if (this.diplomaticEvents.length > 20) this.diplomaticEvents.pop();
      return formatted;
    }
    return null;
  }

  // Doação ou favor cívico para teste de diplomacia imediato
  public makeCivicDonation(factionId: string, amountCopper: number): { success: boolean; message: string; repGain: number } {
    const def = FACTIONS[factionId];
    if (!def) return { success: false, message: 'Facção inexistente.', repGain: 0 };

    // Cada 25 cobres concedem +1 de reputação (máx +15 por transação)
    const repGain = Math.min(15, Math.max(1, Math.floor(amountCopper / 25)));
    const res = this.modifyReputation(factionId, repGain, `Doação Cívica de ${amountCopper} cobres`);

    return {
      success: true,
      message: `Você fez uma doação a ${def.name}! Ganhou +${repGain} de reputação.`,
      repGain,
    };
  }

  // Retorna snapshots completos de todas as 15 facções para a UI do React
  public toSnapshots(): FactionSnapshot[] {
    const list: FactionSnapshot[] = [];

    for (const [id, def] of Object.entries(FACTIONS)) {
      const rep = this.getReputation(id);
      const tier = getReputationTier(rep);
      const relObj: Record<string, DiplomaticRelation> = {};

      const relMap = this.relations.get(id);
      if (relMap) {
        for (const [targetId, rel] of relMap.entries()) {
          relObj[targetId] = rel;
        }
      }

      list.push({
        def,
        reputation: rep,
        tier,
        relations: relObj,
      });
    }

    return list;
  }

  public getFavoriteFaction(): {
    id: string;
    name: string;
    shortName: string;
    icon: string;
    reputation: number;
  } | null {
    let best: {
      id: string;
      name: string;
      shortName: string;
      icon: string;
      reputation: number;
    } | null = null;

    for (const [id, def] of Object.entries(FACTIONS)) {
      const rep = this.getReputation(id);
      if (
        !best ||
        rep > best.reputation ||
        (rep === best.reputation && id === 'faction_porto_seguro')
      ) {
        best = {
          id,
          name: def.name,
          shortName: def.shortName,
          icon: def.bannerIcon,
          reputation: rep,
        };
      }
    }
    return best;
  }

  // === PATCH 3.0 ETAPA E.4: DISPUTA DE FACÇÕES POR DUNGEONS (EXPLORAÇÃO DESTRUTIVA VS PROTEÇÃO) ===
  public ensureWellContest(wellId: string, wellName: string, isPacified: boolean = false): DungeonFactionContest {
    const existing = this.dungeonContests.get(wellId);
    if (existing) {
      existing.wellName = wellName || existing.wellName;
      if (isPacified && existing.status !== 'pacified') {
        existing.status = 'pacified';
        existing.stabilityPct = 100;
        existing.exploitationPct = 0;
        existing.lastActionNote = 'Poço pacificado pela Ordem de Porto Seguro.';
      }
      return existing;
    }

    const contest: DungeonFactionContest = {
      wellId,
      wellName: wellName || wellId,
      exploiterFactionId: 'faction_ferro_rubro',
      protectorFactionId: 'faction_druidas_nevoeiro',
      exploitationPct: isPacified ? 0 : 28,
      stabilityPct: isPacified ? 100 : 76,
      status: isPacified ? 'pacified' : 'contested',
      lastActionNote: isPacified
        ? 'Poço pacificado pela Ordem de Porto Seguro.'
        : 'Escavadores industriais ameaçam a estabilidade abissal; Druidas pedem contenção.',
    };
    this.dungeonContests.set(wellId, contest);
    return contest;
  }

  public tickDungeonContests(dt: number, pacifiedWellIds: Set<string>): void {
    if (dt <= 0) return;
    for (const contest of this.dungeonContests.values()) {
      if (pacifiedWellIds.has(contest.wellId)) {
        contest.status = 'pacified';
        contest.stabilityPct = 100;
        contest.exploitationPct = 0;
        continue;
      }
      if (contest.status === 'contested') {
        // Exploração destrutiva cresce aos poucos e reduz estabilidade ao longo do tempo
        contest.exploitationPct = Math.min(100, contest.exploitationPct + dt * 0.08);
        contest.stabilityPct = Math.max(10, contest.stabilityPct - dt * 0.06);
        if (contest.exploitationPct >= 95) {
          contest.status = 'exploited';
          contest.lastActionNote = 'Exploração destrutiva assumiu controle das camadas superiores!';
        }
      }
    }
  }

  public helpExploitWell(
    wellId: string,
    wellName: string
  ): { success: boolean; message: string; rewardCopper: number; contest: DungeonFactionContest } {
    const contest = this.ensureWellContest(wellId, wellName);
    if (contest.status === 'pacified') {
      return {
        success: false,
        message: 'Este Poço já foi pacificado e protegido pela cidade — extração destrutiva proibida!',
        rewardCopper: 0,
        contest,
      };
    }

    contest.exploitationPct = Math.min(100, Math.round(contest.exploitationPct + 22));
    contest.stabilityPct = Math.max(5, Math.round(contest.stabilityPct - 18));
    contest.status = contest.exploitationPct >= 85 ? 'exploited' : 'contested';
    contest.lastActionNote = 'Você auxiliou perfuração pesada (+Reputação Ferro Rubro, -Estabilidade).';

    this.modifyReputation(contest.exploiterFactionId, 14, `Apoiou extração em ${contest.wellName}`);
    this.modifyReputation(contest.protectorFactionId, -12, `Exploração destrutiva em ${contest.wellName}`);

    const rewardCopper = 180;
    this.diplomaticEvents.unshift(`⛏️ Você apoiou o Clã do Ferro Rubro na escavação intensiva de ${contest.wellName}.`);
    if (this.diplomaticEvents.length > 20) this.diplomaticEvents.pop();

    return {
      success: true,
      message: `Ajudou a exploração de ${contest.wellName}! (+${rewardCopper} Cobres, +14 Rep Ferro Rubro, -12 Rep Druidas, Estabilidade ${contest.stabilityPct}%).`,
      rewardCopper,
      contest: { ...contest },
    };
  }

  public impedeExploitWell(
    wellId: string,
    wellName: string
  ): { success: boolean; message: string; rewardCopper: number; contest: DungeonFactionContest } {
    const contest = this.ensureWellContest(wellId, wellName);
    if (contest.status === 'pacified') {
      return {
        success: false,
        message: 'Este Poço já está totalmente pacificado e seguro!',
        rewardCopper: 0,
        contest,
      };
    }

    contest.exploitationPct = Math.max(0, Math.round(contest.exploitationPct - 24));
    contest.stabilityPct = Math.min(100, Math.round(contest.stabilityPct + 20));
    contest.status = contest.exploitationPct <= 10 ? 'protected' : 'contested';
    contest.lastActionNote = 'Você bloqueou perfuratrizes destrutivas (+Reputação Druidas, +Estabilidade).';

    this.modifyReputation(contest.protectorFactionId, 15, `Protegeu ${contest.wellName} contra exploração destrutiva`);
    this.modifyReputation('faction_porto_seguro', 6, `Defesa de ${contest.wellName}`);
    this.modifyReputation(contest.exploiterFactionId, -12, `Sabotou escavação em ${contest.wellName}`);

    const rewardCopper = 160;
    this.diplomaticEvents.unshift(`🛡️ Você impediu a exploração destrutiva em ${contest.wellName} em favor dos protetores.`);
    if (this.diplomaticEvents.length > 20) this.diplomaticEvents.pop();

    return {
      success: true,
      message: `Impediu a exploração destrutiva em ${contest.wellName}! (+${rewardCopper} Cobres, +15 Rep Druidas, +6 Porto Seguro, Estabilidade ${contest.stabilityPct}%).`,
      rewardCopper,
      contest: { ...contest },
    };
  }

  public getDungeonContestsSnapshot(pacifiedWellIds?: Set<string>): DungeonFactionContest[] {
    const out: DungeonFactionContest[] = [];
    for (const c of this.dungeonContests.values()) {
      const pacified = pacifiedWellIds?.has(c.wellId) ?? false;
      out.push({
        ...c,
        status: pacified ? 'pacified' : c.status,
        stabilityPct: pacified ? 100 : Math.round(c.stabilityPct),
        exploitationPct: pacified ? 0 : Math.round(c.exploitationPct),
      });
    }
    return out;
  }

  public resetDungeonContests(): void {
    this.dungeonContests.clear();
  }

  // Serialização para LocalStorage
  public serialize(): any {
    const repObj: Record<string, number> = {};
    for (const [fId, rep] of this.playerReputations.entries()) {
      repObj[fId] = rep;
    }
    return {
      reputations: repObj,
      diplomaticEvents: this.diplomaticEvents,
      dungeonContests: Array.from(this.dungeonContests.values()),
    };
  }

  // Desserialização
  public deserialize(data: any) {
    if (!data) return;
    if (data.reputations && typeof data.reputations === 'object') {
      for (const [fId, rep] of Object.entries(data.reputations)) {
        if (typeof rep === 'number') {
          this.playerReputations.set(fId, rep);
        }
      }
    }
    if (Array.isArray(data.diplomaticEvents)) {
      this.diplomaticEvents = [...data.diplomaticEvents];
    }
    this.dungeonContests.clear();
    if (Array.isArray(data.dungeonContests)) {
      for (const c of data.dungeonContests) {
        if (c && c.wellId) {
          this.dungeonContests.set(String(c.wellId), { ...c });
        }
      }
    }
  }
}
