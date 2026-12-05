import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Apple,
  ArrowRight,
  BookOpen,
  Coins,
  Hammer,
  Heart,
  MapPin,
  Package,
  Scale,
  ScrollText,
  Search,
  Shield,
  Skull,
  Sparkles,
  Store,
  Sword,
  Wrench,
  X,
} from 'lucide-react';
import { GameRegistry } from '../../renderCommon/game/data/customRegistry';
import { ITEMS, ItemDefinition, ItemType, getItemRarity } from '../../renderCommon/game/data/itemData';
import { MOBS, MobDefinition } from '../../renderCommon/game/data/mobData';
import { RECIPES, CraftingRecipe, ProfessionType } from '../../renderCommon/game/data/recipeData';
import { INITIAL_QUESTS } from '../../renderCommon/game/data/questData';
import { formatCurrency } from '../../renderCommon/game/data/economy';
import type { MerchantSnapshot } from '../../renderCommon/game/npcManager';

export type CodexTab = 'items' | 'bestiary' | 'recipes';

export interface CodexModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: CodexTab;
  initialItemId?: string | null;
  merchants?: MerchantSnapshot[];
  renderItemIcon?: (itemId: string) => React.ReactNode;
  discoveredMobIds?: string[];
}

type ItemCategoryFilter =
  | 'all'
  | 'weapon'
  | 'tool'
  | 'armor_group'
  | 'consumable'
  | 'material'
  | 'building_group';

const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  weapon: 'Arma',
  tool: 'Ferramenta',
  armor: 'Armadura',
  helmet: 'Elmo',
  shield: 'Escudo',
  consumable: 'Consumível',
  material: 'Material',
  building: 'Construção',
  decoration: 'Decoração',
  seed: 'Semente',
};

const PROFESSION_LABELS: Record<ProfessionType, string> = {
  carpentry: 'Carpintaria',
  blacksmithing: 'Ferraria',
  alchemy: 'Alquimia',
  cooking: 'Culinária',
  brewing: 'Destilação',
  witchcraft: 'Feitiçaria',
  construction: 'Construção',
};

const BIOME_LABELS: Record<string, string> = {
  vila: 'Vila',
  floresta_temperada: 'Floresta Temperada',
  tundra_gelada: 'Tundra Glacial',
  pantano_sombrio: 'Pântano Sombrio',
  deserto_escaldante: 'Deserto Escaldante',
  terras_vulcanicas: 'Terras Vulcânicas',
  caverna: 'Cavernas',
  subterraneo: 'Subterrâneo',
  poco: 'O Poço',
  abismo: 'Abismo',
};

const WORLD_HARVEST_SOURCES: Record<string, string[]> = {
  wood_log: ['Derrubar Carvalhos e Pinheiros [E] (Machado aumenta rendimento)'],
  plant_fiber: ['Colher Arbustos, Samambaias e Erva Alta no Andar 0 [E]'],
  herbs: ['Colher Flores Silvestres, Arbustos, Erva-Estrela, Samambaias e Cogumelos no Andar 0 [E]'],
  wild_berries: ['Colher Arbustos com Bagas, Árvores Frutíferas, Cogumelos e Cactos [E]'],
  wild_apple: ['Colher Árvores Frutíferas na superfície [E]'],
  regen_leaf: ['Colher Erva-Estrela Regenerativa na superfície [E]'],
  toxic_herb_item: ['Colher Erva Peçonhenta ou podar Espinheiro Reativo [E]'],
  moon_nectar: ['Extrair de Flor Lunar durante a noite [E]'],
  raw_stone: ['Minerar Jazidas de Rocha na superfície e cavernas [E] (Picareta recomendada)'],
  coal: ['Minerar Jazidas de Rocha e Veios de Ferro/Cobre [E]'],
  copper_ore: ['Minerar Veios de Cobre na superfície, cavernas e O Poço [E]'],
  iron_ore: ['Minerar Veios de Ferro em cavernas e andares médios de O Poço [E]'],
  gold_ore: ['Minerar Veios de Ouro em zonas profundas e cavernas [E]'],
  ice_crystal_item: ['Minerar Cristal Glacial na Tundra ou setores frios [E]'],
  sapphire_gem: ['Minerar Cristais Bioluminescentes em cavernas profundas [E]'],
  wheat_seeds: ['Colher Arbustos e vegetação silvestre [E] ou comprar na vila'],
  wheat: ['Colher plantações cultivadas na fazenda [E]'],
  raw_fish: ['Pescar próximo a rios e lagos da superfície [F]'],
  water_flask: ['Encher frasco no Poço da Vila ou margens de rio [E]'],
  abyssal_aether_crystal: ['Recompensa ao pacificar andares profundos de O Poço'],
  rift_shard: ['Baús exclusivos de Fendas Dimensionais e anomalias abissais'],
  rift_blade: ['Baú Exclusivo de Fendas Dimensionais (drop raro de fenda)'],
  rift_aegis: ['Baú Exclusivo de Fendas Dimensionais (drop raro de fenda)'],
  rift_elixir: ['Baú Exclusivo de Fendas Dimensionais (drop raro de fenda)'],
  hearthstone_item: ['Item inicial ou concedido em marcos de exploração'],
  wooden_sword: ['Equipamento inicial de treino ou Lootboxes da superfície'],
  stone_axe: ['Lootboxes de suprimentos ou fabricação inicial'],
  stone_pickaxe: ['Lootboxes de suprimentos ou fabricação inicial'],
};

const CATEGORY_FILTERS: Array<{ id: ItemCategoryFilter; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'weapon', label: 'Armas' },
  { id: 'tool', label: 'Ferramentas' },
  { id: 'armor_group', label: 'Defesa' },
  { id: 'consumable', label: 'Consumíveis' },
  { id: 'material', label: 'Materiais' },
  { id: 'building_group', label: 'Construção' },
];

function matchesCategory(item: ItemDefinition, filter: ItemCategoryFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'armor_group') {
    return item.type === 'armor' || item.type === 'helmet' || item.type === 'shield';
  }
  if (filter === 'building_group') {
    return item.type === 'building' || item.type === 'decoration' || item.type === 'seed';
  }
  return item.type === filter;
}

function formatBiomeList(biomes: string[]): string {
  if (!biomes || biomes.length === 0) return 'Mundo aberto';
  return biomes
    .slice(0, 3)
    .map((b) => BIOME_LABELS[b] || b.replace(/_/g, ' '))
    .join(', ');
}

type BestiaryFilter = 'all' | 'hostile' | 'passive' | 'boss';

const BESTIARY_FILTERS: Array<{ id: BestiaryFilter; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'hostile', label: 'Hostis' },
  { id: 'passive', label: 'Pacíficas' },
  { id: 'boss', label: 'Chefes' },
];

const PERIOD_LABELS: Record<string, string> = {
  morning: 'Manhã',
  afternoon: 'Tarde',
  evening: 'Noite',
  dawn: 'Madrugada',
};

const RECIPE_PROF_FILTERS: Array<{ id: 'all' | ProfessionType; label: string }> = [
  { id: 'all', label: 'Todas' },
  { id: 'blacksmithing', label: 'Ferraria' },
  { id: 'carpentry', label: 'Carpintaria' },
  { id: 'alchemy', label: 'Alquimia' },
  { id: 'cooking', label: 'Culinária' },
  { id: 'brewing', label: 'Destilação' },
  { id: 'witchcraft', label: 'Feitiçaria' },
  { id: 'construction', label: 'Construção' },
];

function formatPeriodList(periods?: string[]): string {
  if (!periods || periods.length === 0 || periods.length >= 4) return 'Todo o dia';
  return periods.map((p) => PERIOD_LABELS[p] || p).join(', ');
}

export const CodexModal: React.FC<CodexModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'items',
  initialItemId = null,
  merchants = [],
  renderItemIcon,
  discoveredMobIds = [],
}) => {
  const discoveredMobSet = useMemo(() => new Set<string>(discoveredMobIds), [discoveredMobIds]);
  const isMobDiscovered = (mobId: string) => discoveredMobSet.has(mobId);
  const [activeTab, setActiveTab] = useState<CodexTab>(initialTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ItemCategoryFilter>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(initialItemId);
  const [bestiaryFilter, setBestiaryFilter] = useState<BestiaryFilter>('all');
  const [selectedMobId, setSelectedMobId] = useState<string | null>(null);
  const [recipeProfFilter, setRecipeProfFilter] = useState<'all' | ProfessionType>('all');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const itemsMap = useMemo<Record<string, ItemDefinition>>(() => {
    const reg = GameRegistry.items;
    return reg && Object.keys(reg).length > 0 ? reg : ITEMS;
  }, [isOpen]);

  const mobsList = useMemo<MobDefinition[]>(() => {
    const reg = GameRegistry.mobs;
    const source = reg && Object.keys(reg).length > 0 ? reg : MOBS;
    return Object.values(source).sort((a, b) => {
      const aBoss = a.isBoss || a.isWorldBoss ? 1 : 0;
      const bBoss = b.isBoss || b.isWorldBoss ? 1 : 0;
      if (aBoss !== bBoss) return aBoss - bBoss;
      if (a.maxHp !== b.maxHp) return a.maxHp - b.maxHp;
      return a.name.localeCompare(b.name, 'pt-BR');
    });
  }, [isOpen]);

  const recipesList = useMemo<CraftingRecipe[]>(() => {
    const reg = GameRegistry.recipes;
    return reg && reg.length > 0 ? reg : RECIPES;
  }, [isOpen]);

  const allItems = useMemo<ItemDefinition[]>(() => {
    return Object.values(itemsMap).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [itemsMap]);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    if (initialItemId && itemsMap[initialItemId]) {
      setSelectedItemId(initialItemId);
      setCategoryFilter('all');
      setSearchQuery('');
    } else if (!selectedItemId && allItems.length > 0) {
      setSelectedItemId(allItems[0].id);
    }
    if (!selectedMobId && mobsList.length > 0) {
      const firstCombatMob = mobsList.find((m) => m.id !== 'training_dummy') || mobsList[0];
      setSelectedMobId(firstCombatMob.id);
    }
  }, [isOpen, initialTab, initialItemId, itemsMap, allItems, mobsList]);

  // Garante fechamento com ESC mesmo com foco no campo de busca
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [isOpen, onClose]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (!matchesCategory(item, categoryFilter)) return false;
      if (!q) return true;
      const typeLabel = ITEM_TYPE_LABELS[item.type]?.toLowerCase() || '';
      const worldHints = (WORLD_HARVEST_SOURCES[item.id] || []).join(' ').toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        typeLabel.includes(q) ||
        worldHints.includes(q)
      );
    });
  }, [allItems, categoryFilter, searchQuery]);

  const activeItem: ItemDefinition | null = useMemo(() => {
    if (selectedItemId && itemsMap[selectedItemId]) {
      return itemsMap[selectedItemId];
    }
    return filteredItems[0] || allItems[0] || null;
  }, [selectedItemId, itemsMap, filteredItems, allItems]);

  // Fontes dinâmicas para o item selecionado
  const itemSources = useMemo(() => {
    if (!activeItem) {
      return {
        worldSources: [] as string[],
        mobDrops: [] as Array<{ mob: MobDefinition; chance: number; minQty: number; maxQty: number }>,
        merchantSources: [] as Array<{ merchant: MerchantSnapshot; buyPrice: number; stock: number }>,
        craftRecipes: [] as CraftingRecipe[],
        questRewards: [] as Array<{ questId: string; title: string; quantity: number }>,
        usedInRecipes: [] as Array<{ recipe: CraftingRecipe; quantity: number }>,
      };
    }

    const id = activeItem.id;

    const worldSources = [...(WORLD_HARVEST_SOURCES[id] || [])];

    const mobDrops: Array<{ mob: MobDefinition; chance: number; minQty: number; maxQty: number }> = [];
    for (const mob of mobsList) {
      for (const drop of mob.drops || []) {
        if (drop.itemId === id) {
          mobDrops.push({
            mob,
            chance: drop.chance,
            minQty: drop.minQty,
            maxQty: drop.maxQty,
          });
        }
      }
    }
    mobDrops.sort((a, b) => b.chance - a.chance);

    const seenMerchantIds = new Set<string>();
    const merchantSources: Array<{ merchant: MerchantSnapshot; buyPrice: number; stock: number }> = [];
    for (const merchant of merchants) {
      if (seenMerchantIds.has(merchant.id)) continue;
      const slot = merchant.inventory?.find((s) => s.itemId === id);
      if (slot) {
        seenMerchantIds.add(merchant.id);
        merchantSources.push({
          merchant,
          buyPrice: slot.buyPrice,
          stock: slot.stock ?? slot.quantity ?? 0,
        });
      }
    }
    merchantSources.sort((a, b) => a.buyPrice - b.buyPrice);

    const craftRecipes = recipesList.filter((r) => r.resultItemId === id);

    const questRewards: Array<{ questId: string; title: string; quantity: number }> = [];
    for (const q of INITIAL_QUESTS) {
      for (const rew of q.rewards?.items || []) {
        if (rew.itemId === id) {
          questRewards.push({ questId: q.id, title: q.title, quantity: rew.quantity });
        }
      }
    }

    const usedInRecipes: Array<{ recipe: CraftingRecipe; quantity: number }> = [];
    for (const recipe of recipesList) {
      const ing = recipe.ingredients.find((i) => i.itemId === id);
      if (ing) {
        usedInRecipes.push({ recipe, quantity: ing.quantity });
      }
    }

    return {
      worldSources,
      mobDrops,
      merchantSources,
      craftRecipes,
      questRewards,
      usedInRecipes,
    };
  }, [activeItem, mobsList, merchants, recipesList]);

  const discoveredMobsCount = useMemo(() => {
    let count = 0;
    for (const mob of mobsList) {
      if (discoveredMobSet.has(mob.id)) count += 1;
    }
    return count;
  }, [mobsList, discoveredMobSet]);

  const filteredMobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mobsList.filter((mob) => {
      const isBoss = !!(mob.isBoss || mob.isWorldBoss);
      if (bestiaryFilter === 'boss' && !isBoss) return false;
      if (bestiaryFilter === 'hostile' && (!mob.isAggressive || isBoss)) return false;
      if (bestiaryFilter === 'passive' && (mob.isAggressive || isBoss)) return false;
      if (!q) return true;
      if (!discoveredMobSet.has(mob.id)) {
        return '???'.includes(q) || 'desconhecida'.includes(q);
      }
      const biomesText = formatBiomeList(mob.allowedBiomes).toLowerCase();
      const dropsText = (mob.drops || [])
        .map((d) => itemsMap[d.itemId]?.name || d.itemId)
        .join(' ')
        .toLowerCase();
      return (
        mob.name.toLowerCase().includes(q) ||
        mob.id.toLowerCase().includes(q) ||
        (mob.bossTitle || '').toLowerCase().includes(q) ||
        biomesText.includes(q) ||
        dropsText.includes(q)
      );
    });
  }, [mobsList, bestiaryFilter, searchQuery, itemsMap, discoveredMobSet]);

  const activeMob: MobDefinition | null = useMemo(() => {
    if (selectedMobId) {
      const found = mobsList.find((m) => m.id === selectedMobId);
      if (found) return found;
    }
    return filteredMobs[0] || mobsList[0] || null;
  }, [selectedMobId, mobsList, filteredMobs]);

  const filteredRecipes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recipesList.filter((recipe) => {
      if (recipeProfFilter !== 'all' && recipe.profession !== recipeProfFilter) return false;
      if (!q) return true;
      const resName = (itemsMap[recipe.resultItemId]?.name || '').toLowerCase();
      const profName = (PROFESSION_LABELS[recipe.profession] || recipe.profession).toLowerCase();
      const ingNames = recipe.ingredients
        .map((i) => itemsMap[i.itemId]?.name || i.itemId)
        .join(' ')
        .toLowerCase();
      return (
        recipe.name.toLowerCase().includes(q) ||
        resName.includes(q) ||
        profName.includes(q) ||
        ingNames.includes(q)
      );
    });
  }, [recipesList, recipeProfFilter, searchQuery, itemsMap]);

  const jumpToItem = (itemId: string) => {
    if (!itemsMap[itemId]) return;
    setActiveTab('items');
    setCategoryFilter('all');
    setSearchQuery('');
    setSelectedItemId(itemId);
  };

  const jumpToMob = (mobId: string) => {
    setActiveTab('bestiary');
    setBestiaryFilter('all');
    setSearchQuery('');
    setSelectedMobId(mobId);
  };

  const renderFallbackIcon = (item: ItemDefinition) => {
    if (renderItemIcon) {
      const rendered = renderItemIcon(item.id);
      if (rendered) return rendered;
    }
    return (
      <span
        className="w-4 h-4 rounded-xs border border-white/20 inline-block shrink-0"
        style={{ backgroundColor: item.iconColor }}
      />
    );
  };

  if (!isOpen) return null;

  const activeRarity = activeItem ? getItemRarity(activeItem) : null;
  const totalSourcesCount =
    itemSources.worldSources.length +
    itemSources.mobDrops.length +
    itemSources.merchantSources.length +
    itemSources.craftRecipes.length +
    itemSources.questRewards.length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-3 sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-5xl h-[86vh] max-h-[760px] flex flex-col rounded-lg border border-amber-700/50 bg-[#141210] text-stone-100 shadow-2xl overflow-hidden">
        {/* Cabeçalho do Grimório */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-stone-800 bg-[#1a1714]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-md border border-amber-600/40 bg-amber-950/50 flex items-center justify-center text-amber-400 shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold tracking-wide text-amber-300 truncate">
                O Grimório · Codex [J]
              </h2>
              <p className="text-xs text-stone-400 truncate tabular-nums">
                {allItems.length} itens · {discoveredMobsCount}/{mobsList.length} criaturas descobertas · {recipesList.length} receitas
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded border border-stone-700 bg-stone-900 hover:bg-stone-800 hover:border-amber-600/60 text-xs font-medium text-stone-300 hover:text-amber-200 transition-colors shrink-0 cursor-pointer"
            title="Fechar Grimório (ESC ou J)"
          >
            <span>Fechar [ESC]</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Barra de Abas + Busca */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-2.5 border-b border-stone-800/90 bg-[#171411]">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <button
              type="button"
              onClick={() => setActiveTab('items')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                activeTab === 'items'
                  ? 'bg-amber-950/70 border-amber-500/70 text-amber-200'
                  : 'bg-stone-900/60 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
              }`}
            >
              <Package className="w-3.5 h-3.5" />
              <span>Itens & Onde Conseguir</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('bestiary')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                activeTab === 'bestiary'
                  ? 'bg-amber-950/70 border-amber-500/70 text-amber-200'
                  : 'bg-stone-900/60 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
              }`}
            >
              <Skull className="w-3.5 h-3.5" />
              <span>Bestiário</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('recipes')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer border ${
                activeTab === 'recipes'
                  ? 'bg-amber-950/70 border-amber-500/70 text-amber-200'
                  : 'bg-stone-900/60 border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
              }`}
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Receitas</span>
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-stone-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'items'
                  ? 'Buscar item, tipo ou origem...'
                  : activeTab === 'bestiary'
                    ? 'Buscar criatura...'
                    : 'Buscar receita...'
              }
              className="w-full pl-8 pr-7 py-1.5 rounded border border-stone-700 bg-stone-950 text-xs text-stone-100 placeholder:text-stone-500 focus:outline-none focus:border-amber-500/80"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-500 hover:text-stone-200 cursor-pointer"
                aria-label="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Conteúdo Principal */}
        {activeTab === 'items' ? (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Filtros de Categoria */}
            <div className="flex items-center gap-1.5 px-5 py-2 border-b border-stone-800/70 bg-[#151310] overflow-x-auto">
              {CATEGORY_FILTERS.map((cat) => {
                const isActive = categoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                      isActive
                        ? 'bg-amber-900/40 border-amber-500/60 text-amber-200'
                        : 'bg-transparent border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
              <span className="ml-auto text-[11px] text-stone-500 whitespace-nowrap tabular-nums">
                {filteredItems.length} {filteredItems.length === 1 ? 'resultado' : 'resultados'}
              </span>
            </div>

            {/* Split Master-Detail */}
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[310px_1fr]">
              {/* Lista de Itens */}
              <div className="border-b md:border-b-0 md:border-r border-stone-800 overflow-y-auto p-2.5 space-y-1 max-h-56 md:max-h-none bg-[#12100e]">
                {filteredItems.length === 0 ? (
                  <div className="p-6 text-center text-xs text-stone-500">
                    Nenhum item encontrado para &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  filteredItems.map((item) => {
                    const rarity = getItemRarity(item);
                    const isSelected = activeItem?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedItemId(item.id)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-amber-950/45 border-amber-500/65'
                            : 'bg-stone-900/40 border-stone-800/70 hover:bg-stone-900 hover:border-stone-700'
                        }`}
                      >
                        <div className="w-8 h-8 rounded border border-stone-700/80 bg-stone-950 flex items-center justify-center shrink-0">
                          {renderFallbackIcon(item)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className={`text-xs font-semibold truncate ${rarity.textColor}`}>
                            {item.name}
                          </div>
                          <div className="text-[11px] text-stone-400 truncate tabular-nums">
                            {ITEM_TYPE_LABELS[item.type] || item.type} · {rarity.label}
                            {typeof item.basePrice === 'number' && item.basePrice > 0
                              ? ` · ${item.basePrice} cobre`
                              : ''}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Detalhes do Item + Onde Conseguir */}
              <div className="overflow-y-auto p-5 space-y-5 bg-[#161411]">
                {!activeItem ? (
                  <div className="h-full flex items-center justify-center text-sm text-stone-500">
                    Selecione um item na lista ao lado para inspecionar sua origem.
                  </div>
                ) : (
                  <>
                    {/* Cabeçalho do Item */}
                    <div className="flex items-start gap-4 pb-4 border-b border-stone-800">
                      <div
                        className={`w-14 h-14 rounded-md border ${activeRarity?.borderColor || 'border-stone-700'} bg-stone-950 flex items-center justify-center shrink-0`}
                      >
                        <div className="scale-125">{renderFallbackIcon(activeItem)}</div>
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className={`text-lg font-bold leading-tight ${activeRarity?.textColor || 'text-stone-100'}`}>
                          {activeItem.name}
                        </h3>
                        <p className="text-xs text-stone-400 mt-1 tabular-nums">
                          {ITEM_TYPE_LABELS[activeItem.type] || activeItem.type} · {activeRarity?.label || 'Comum'} ·{' '}
                          <span className="inline-flex items-center gap-1">
                            <Scale className="w-3 h-3 inline text-stone-500" />
                            {activeItem.weight} kg
                          </span>
                          {typeof activeItem.basePrice === 'number' && activeItem.basePrice > 0 && (
                            <>
                              {' '}·{' '}
                              <span className="inline-flex items-center gap-1 text-amber-300">
                                <Coins className="w-3 h-3 inline" />
                                {formatCurrency(activeItem.basePrice)}
                              </span>
                            </>
                          )}
                        </p>
                        <p className="text-xs sm:text-sm text-stone-300 mt-2 leading-relaxed">
                          {activeItem.description}
                        </p>
                      </div>
                    </div>

                    {/* Atributos do Item (quando aplicável) */}
                    {(activeItem.damage ||
                      activeItem.defense ||
                      activeItem.toolType ||
                      activeItem.maxDurability ||
                      activeItem.hpRestore ||
                      activeItem.foodRestore ||
                      activeItem.staminaRestore) && (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs tabular-nums">
                        {activeItem.damage && (
                          <div className="px-3 py-2 rounded border border-stone-800 bg-stone-900/50 flex items-center gap-2">
                            <Sword className="w-3.5 h-3.5 text-red-400 shrink-0" />
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-stone-500">Dano</div>
                              <div className="font-semibold text-stone-100">
                                {activeItem.damage[0]} – {activeItem.damage[1]}
                              </div>
                            </div>
                          </div>
                        )}
                        {typeof activeItem.defense === 'number' && activeItem.defense > 0 && (
                          <div className="px-3 py-2 rounded border border-stone-800 bg-stone-900/50 flex items-center gap-2">
                            <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-stone-500">Defesa</div>
                              <div className="font-semibold text-stone-100">+{activeItem.defense}</div>
                            </div>
                          </div>
                        )}
                        {activeItem.toolType && (
                          <div className="px-3 py-2 rounded border border-stone-800 bg-stone-900/50 flex items-center gap-2">
                            <Wrench className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-stone-500">Ferramenta</div>
                              <div className="font-semibold text-stone-100">
                                {activeItem.toolType === 'axe'
                                  ? 'Machado'
                                  : activeItem.toolType === 'pickaxe'
                                    ? 'Picareta'
                                    : 'Foice'}
                                {activeItem.toolPower ? ` (Poder ${activeItem.toolPower})` : ''}
                              </div>
                            </div>
                          </div>
                        )}
                        {typeof activeItem.maxDurability === 'number' && (
                          <div className="px-3 py-2 rounded border border-stone-800 bg-stone-900/50 flex items-center gap-2">
                            <Sparkles className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-stone-500">Durabilidade</div>
                              <div className="font-semibold text-stone-100">{activeItem.maxDurability}</div>
                            </div>
                          </div>
                        )}
                        {typeof activeItem.hpRestore === 'number' && activeItem.hpRestore > 0 && (
                          <div className="px-3 py-2 rounded border border-stone-800 bg-stone-900/50 flex items-center gap-2">
                            <Heart className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-stone-500">Restaura Vida</div>
                              <div className="font-semibold text-emerald-300">+{activeItem.hpRestore} HP</div>
                            </div>
                          </div>
                        )}
                        {typeof activeItem.foodRestore === 'number' && activeItem.foodRestore > 0 && (
                          <div className="px-3 py-2 rounded border border-stone-800 bg-stone-900/50 flex items-center gap-2">
                            <Apple className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-stone-500">Sacia Fome</div>
                              <div className="font-semibold text-orange-300">+{activeItem.foodRestore}</div>
                            </div>
                          </div>
                        )}
                        {typeof activeItem.staminaRestore === 'number' && activeItem.staminaRestore > 0 && (
                          <div className="px-3 py-2 rounded border border-stone-800 bg-stone-900/50 flex items-center gap-2">
                            <Sparkles className="w-3.5 h-3.5 text-yellow-400 shrink-0" />
                            <div>
                              <div className="text-[10px] uppercase tracking-wider text-stone-500">Estamina</div>
                              <div className="font-semibold text-yellow-300">+{activeItem.staminaRestore}</div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Onde Conseguir */}
                    <section className="space-y-3">
                      <div className="flex items-center justify-between border-b border-stone-800/80 pb-1.5">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                          Onde Conseguir
                        </h4>
                        <span className="text-[11px] text-stone-500 tabular-nums">
                          {totalSourcesCount} {totalSourcesCount === 1 ? 'fonte registrada' : 'fontes registradas'}
                        </span>
                      </div>

                      {totalSourcesCount === 0 ? (
                        <p className="text-xs text-stone-400 bg-stone-900/40 border border-stone-800 rounded p-3">
                          Item especial obtido por exploração de baús, eventos dinâmicos do mundo ou recompensas raras.
                        </p>
                      ) : (
                        <div className="space-y-3">
                          {/* 1. Coleta no Mundo */}
                          {itemSources.worldSources.length > 0 && (
                            <div className="rounded border border-stone-800 bg-stone-900/40 p-3 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                                <MapPin className="w-3.5 h-3.5" />
                                <span>Coleta no Mundo & Exploração</span>
                              </div>
                              <ul className="space-y-1 text-xs text-stone-300">
                                {itemSources.worldSources.map((src, idx) => (
                                  <li key={idx} className="leading-snug">
                                    • {src}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* 2. Drops de Criaturas */}
                          {itemSources.mobDrops.length > 0 && (
                            <div className="rounded border border-stone-800 bg-stone-900/40 p-3 space-y-2">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-red-300">
                                <Skull className="w-3.5 h-3.5" />
                                <span>Drops de Criaturas ({itemSources.mobDrops.length})</span>
                              </div>
                              <div className="divide-y divide-stone-800/70">
                                {itemSources.mobDrops.map(({ mob, chance, minQty, maxQty }) => {
                                  const qtyText = minQty === maxQty ? `${minQty}x` : `${minQty}–${maxQty}x`;
                                  const discovered = isMobDiscovered(mob.id);
                                  return (
                                    <button
                                      key={mob.id}
                                      type="button"
                                      onClick={() => jumpToMob(mob.id)}
                                      className="w-full py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs text-left hover:text-amber-200 transition-colors cursor-pointer group"
                                      title={discovered ? 'Abrir criatura no Bestiário' : 'Criatura desconhecida — encontre-a para revelar'}
                                    >
                                      <div className="min-w-0">
                                        <span className={`font-medium group-hover:text-amber-200 group-hover:underline ${discovered ? 'text-stone-100' : 'text-stone-400 font-mono'}`}>
                                          {discovered ? mob.name : '???'}
                                          {mob.isBoss || mob.isWorldBoss ? ' (Chefe)' : ''}
                                        </span>
                                        <span className="text-[11px] text-stone-500 block truncate">
                                          {discovered
                                            ? `${formatBiomeList(mob.allowedBiomes)} · HP ${mob.maxHp}`
                                            : 'Criatura não encontrada · HP ???'}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-2 shrink-0 tabular-nums">
                                        <div className="text-right">
                                          <span className="font-semibold text-amber-300">
                                            {discovered ? `${Math.round(chance * 100)}%` : '???'}
                                          </span>
                                          <span className="text-[11px] text-stone-400 block">
                                            {discovered ? qtyText : '???'}
                                          </span>
                                        </div>
                                        <ArrowRight className="w-3.5 h-3.5 text-stone-600 group-hover:text-amber-400" />
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* 3. Lojas & Mercadores */}
                          {itemSources.merchantSources.length > 0 && (
                            <div className="rounded border border-stone-800 bg-stone-900/40 p-3 space-y-2">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                                <Store className="w-3.5 h-3.5" />
                                <span>Lojas & Mercadores ({itemSources.merchantSources.length})</span>
                              </div>
                              <div className="divide-y divide-stone-800/70">
                                {itemSources.merchantSources.map(({ merchant, buyPrice, stock }) => (
                                  <div
                                    key={merchant.id}
                                    className="py-1.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3 text-xs"
                                  >
                                    <div className="min-w-0">
                                      <span className="font-medium text-stone-100">{merchant.name}</span>
                                      <span className="text-[11px] text-stone-500 block truncate">
                                        {merchant.title} · Estoque atual: {stock}
                                      </span>
                                    </div>
                                    <div className="font-semibold text-amber-300 shrink-0 tabular-nums">
                                      {formatCurrency(buyPrice)}
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* 4. Fabricação (Crafting) */}
                          {itemSources.craftRecipes.length > 0 && (
                            <div className="rounded border border-stone-800 bg-stone-900/40 p-3 space-y-2.5">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300">
                                <Hammer className="w-3.5 h-3.5" />
                                <span>Fabricação no Crafting [K]</span>
                              </div>
                              {itemSources.craftRecipes.map((recipe) => (
                                <div
                                  key={recipe.id}
                                  className="rounded border border-stone-800/80 bg-stone-950/60 p-2.5 space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2 text-xs">
                                    <span className="font-semibold text-stone-100">
                                      {recipe.name} ({recipe.resultQuantity}x)
                                    </span>
                                    <span className="text-[11px] text-stone-400 tabular-nums">
                                      {PROFESSION_LABELS[recipe.profession] || recipe.profession} ·{' '}
                                      {Math.round(recipe.baseSuccessRate * 100)}% base
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5">
                                    {recipe.ingredients.map((ing) => {
                                      const ingDef = itemsMap[ing.itemId];
                                      return (
                                        <button
                                          key={ing.itemId}
                                          type="button"
                                          onClick={() => jumpToItem(ing.itemId)}
                                          className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-stone-700/80 bg-stone-900 hover:border-amber-500/70 hover:text-amber-200 text-[11px] text-stone-200 transition-colors cursor-pointer tabular-nums"
                                          title="Ver onde conseguir este ingrediente"
                                        >
                                          <span className="font-semibold text-amber-300">{ing.quantity}x</span>
                                          <span>{ingDef?.name || ing.itemId}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* 5. Recompensas de Missões */}
                          {itemSources.questRewards.length > 0 && (
                            <div className="rounded border border-stone-800 bg-stone-900/40 p-3 space-y-1.5">
                              <div className="flex items-center gap-1.5 text-xs font-semibold text-purple-300">
                                <ScrollText className="w-3.5 h-3.5" />
                                <span>Recompensa de Missão</span>
                              </div>
                              <ul className="space-y-1 text-xs text-stone-300 tabular-nums">
                                {itemSources.questRewards.map((qr) => (
                                  <li key={qr.questId}>
                                    • {qr.title} ({qr.quantity}x)
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </section>

                    {/* Usado nas Receitas */}
                    {itemSources.usedInRecipes.length > 0 && (
                      <section className="space-y-2.5">
                        <div className="flex items-center justify-between border-b border-stone-800/80 pb-1.5">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-stone-300">
                            Usado como Ingrediente ({itemSources.usedInRecipes.length})
                          </h4>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {itemSources.usedInRecipes.map(({ recipe, quantity }) => {
                            const resultDef = itemsMap[recipe.resultItemId];
                            return (
                              <button
                                key={recipe.id}
                                type="button"
                                onClick={() => jumpToItem(recipe.resultItemId)}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded border border-stone-800 bg-stone-900/40 hover:border-amber-500/60 hover:bg-stone-900 text-left transition-colors cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-medium text-stone-100 truncate">
                                    {resultDef?.name || recipe.name}
                                  </div>
                                  <div className="text-[11px] text-stone-500 truncate tabular-nums">
                                    Usa {quantity}x · {PROFESSION_LABELS[recipe.profession] || recipe.profession}
                                  </div>
                                </div>
                                <ArrowRight className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                              </button>
                            );
                          })}
                        </div>
                      </section>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        ) : activeTab === 'bestiary' ? (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Filtros do Bestiário */}
            <div className="flex items-center gap-1.5 px-5 py-2 border-b border-stone-800/70 bg-[#151310] overflow-x-auto">
              {BESTIARY_FILTERS.map((flt) => {
                const isActive = bestiaryFilter === flt.id;
                return (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => setBestiaryFilter(flt.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                      isActive
                        ? 'bg-amber-900/40 border-amber-500/60 text-amber-200'
                        : 'bg-transparent border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                    }`}
                  >
                    {flt.label}
                  </button>
                );
              })}
              <span className="ml-auto text-[11px] text-stone-500 whitespace-nowrap tabular-nums">
                {discoveredMobsCount}/{mobsList.length} descobertas · {filteredMobs.length}{' '}
                {filteredMobs.length === 1 ? 'exibida' : 'exibidas'}
              </span>
            </div>

            {/* Split Master-Detail do Bestiário */}
            <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-[310px_1fr]">
              {/* Lista de Criaturas */}
              <div className="border-b md:border-b-0 md:border-r border-stone-800 overflow-y-auto p-2.5 space-y-1 max-h-56 md:max-h-none bg-[#12100e]">
                {filteredMobs.length === 0 ? (
                  <div className="p-6 text-center text-xs text-stone-500">
                    Nenhuma criatura encontrada para &ldquo;{searchQuery}&rdquo;.
                  </div>
                ) : (
                  filteredMobs.map((mob) => {
                    const isBoss = !!(mob.isBoss || mob.isWorldBoss);
                    const isSelected = activeMob?.id === mob.id;
                    const discovered = isMobDiscovered(mob.id);
                    return (
                      <button
                        key={mob.id}
                        type="button"
                        onClick={() => setSelectedMobId(mob.id)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-amber-950/45 border-amber-500/65'
                            : 'bg-stone-900/40 border-stone-800/70 hover:bg-stone-900 hover:border-stone-700'
                        }`}
                      >
                        {discovered ? (
                          <div
                            className="w-8 h-8 rounded border border-stone-700/80 flex items-center justify-center shrink-0 relative"
                            style={{ backgroundColor: mob.spriteColor || '#44403c' }}
                          >
                            <span
                              className="w-2 h-2 rounded-full border border-black/40"
                              style={{ backgroundColor: mob.eyeColor || '#ef4444' }}
                            />
                          </div>
                        ) : (
                          <div className="w-8 h-8 rounded border border-stone-800 bg-stone-950 flex items-center justify-center shrink-0 font-mono text-xs font-bold text-stone-500">
                            ?
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-xs font-semibold truncate ${
                              !discovered
                                ? 'text-stone-400 font-mono tracking-wider'
                                : isBoss
                                  ? 'text-amber-300'
                                  : mob.isAggressive
                                    ? 'text-red-300'
                                    : 'text-stone-100'
                            }`}
                          >
                            {discovered ? mob.name : '???'}
                          </div>
                          <div className="text-[11px] text-stone-400 truncate tabular-nums">
                            {discovered ? `HP ${mob.maxHp} · ${mob.xp} XP` : 'HP ??? · ??? XP'} ·{' '}
                            {isBoss ? 'Chefe' : mob.isAggressive ? 'Hostil' : 'Pacífico'}
                          </div>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Ficha da Criatura + Drops Clicáveis */}
              <div className="overflow-y-auto p-5 space-y-5 bg-[#161411]">
                {!activeMob ? (
                  <div className="h-full flex items-center justify-center text-sm text-stone-500">
                    Selecione uma criatura na lista ao lado para inspecionar seus atributos e drops.
                  </div>
                ) : (() => {
                  const activeDiscovered = isMobDiscovered(activeMob.id);
                  return (
                    <>
                      {/* Cabeçalho da Criatura */}
                      <div className="flex items-start gap-4 pb-4 border-b border-stone-800">
                        {activeDiscovered ? (
                          <div
                            className={`w-14 h-14 rounded-md border ${
                              activeMob.isBoss || activeMob.isWorldBoss
                                ? 'border-amber-500'
                                : activeMob.isAggressive
                                  ? 'border-red-700/80'
                                  : 'border-stone-700'
                            } flex items-center justify-center shrink-0`}
                            style={{ backgroundColor: activeMob.spriteColor || '#44403c' }}
                          >
                            <div className="flex items-center gap-1.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-black/50"
                                style={{ backgroundColor: activeMob.eyeColor || '#ef4444' }}
                              />
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-black/50"
                                style={{ backgroundColor: activeMob.eyeColor || '#ef4444' }}
                              />
                            </div>
                          </div>
                        ) : (
                          <div className="w-14 h-14 rounded-md border border-stone-800 bg-stone-950 flex items-center justify-center shrink-0 font-mono text-2xl font-bold text-stone-600 select-none">
                            ?
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <h3
                            className={`text-lg font-bold leading-tight ${
                              !activeDiscovered
                                ? 'text-stone-300 font-mono tracking-widest'
                                : activeMob.isBoss || activeMob.isWorldBoss
                                  ? 'text-amber-300'
                                  : 'text-stone-100'
                            }`}
                          >
                            {activeDiscovered ? activeMob.name : '???'}
                          </h3>
                          {activeMob.bossTitle && (
                            <p className="text-xs text-amber-400/90 mt-0.5 font-mono">
                              {activeDiscovered ? activeMob.bossTitle : '???'}
                            </p>
                          )}
                          <p className="text-xs text-stone-400 mt-1 tabular-nums">
                            {activeDiscovered ? (
                              <>
                                {activeMob.isWorldBoss
                                  ? 'Chefe Mundial'
                                  : activeMob.isBoss
                                    ? 'Chefe de Zona'
                                    : activeMob.isAggressive
                                      ? 'Criatura Hostil'
                                      : 'Criatura Pacífica'}{' '}
                                · {formatBiomeList(activeMob.allowedBiomes)} ·{' '}
                                {formatPeriodList(activeMob.allowedPeriods)}
                                {typeof activeMob.minZ === 'number' ? ` · Camada Z ${activeMob.minZ}` : ''}
                              </>
                            ) : (
                              <>
                                {activeMob.isWorldBoss
                                  ? 'Chefe Mundial'
                                  : activeMob.isBoss
                                    ? 'Chefe de Zona'
                                    : activeMob.isAggressive
                                      ? 'Criatura Hostil'
                                      : 'Criatura Pacífica'}{' '}
                                · Não encontrada — aviste ou enfrente esta criatura para revelar os dados do Bestiário.
                              </>
                            )}
                          </p>
                        </div>
                      </div>

                      {/* Atributos de Combate */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
                        <div className="px-3 py-2 rounded border border-stone-800 bg-stone-900/50 flex items-center gap-2">
                          <Heart className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-stone-500">Vida Máx</div>
                            <div className="font-semibold text-stone-100">
                              {activeDiscovered ? `${activeMob.maxHp} HP` : '???'}
                            </div>
                          </div>
                        </div>
                        <div className="px-3 py-2 rounded border border-stone-800 bg-stone-900/50 flex items-center gap-2">
                          <Sword className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-stone-500">Dano</div>
                            <div className="font-semibold text-stone-100">
                              {activeDiscovered ? `${activeMob.damage[0]} – ${activeMob.damage[1]}` : '???'}
                            </div>
                          </div>
                        </div>
                        <div className="px-3 py-2 rounded border border-stone-800 bg-stone-900/50 flex items-center gap-2">
                          <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-stone-500">Defesa</div>
                            <div className="font-semibold text-stone-100">
                              {activeDiscovered ? activeMob.defense : '???'}
                            </div>
                          </div>
                        </div>
                        <div className="px-3 py-2 rounded border border-stone-800 bg-stone-900/50 flex items-center gap-2">
                          <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-stone-500">Experiência</div>
                            <div className="font-semibold text-amber-300">
                              {activeDiscovered ? `+${activeMob.xp} XP` : '???'}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Tabela de Drops Clicáveis */}
                      <section className="space-y-2.5">
                        <div className="flex items-center justify-between border-b border-stone-800/80 pb-1.5">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400">
                            Drops da Criatura
                          </h4>
                          <span className="text-[11px] text-stone-500 tabular-nums">
                            {activeDiscovered
                              ? 'Clique em um item para abrir sua página'
                              : 'Registro bloqueado'}
                          </span>
                        </div>

                        {!activeDiscovered ? (
                          <div className="rounded border border-stone-800 bg-stone-900/40 p-4 text-xs text-stone-400 space-y-1">
                            <div className="font-mono font-semibold text-stone-300">???</div>
                            <p>
                              Encontre esta criatura no mundo ou nas profundezas de O Poço para desbloquear sua lista de espólios e taxas de queda.
                            </p>
                          </div>
                        ) : !activeMob.drops || activeMob.drops.length === 0 ? (
                          <p className="text-xs text-stone-400 bg-stone-900/40 border border-stone-800 rounded p-3">
                            Esta criatura não possui drops registrados.
                          </p>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {activeMob.drops.map((drop, idx) => {
                              const dropDef = itemsMap[drop.itemId];
                              const dropRarity = getItemRarity(dropDef);
                              const qtyText =
                                drop.minQty === drop.maxQty ? `${drop.minQty}x` : `${drop.minQty}–${drop.maxQty}x`;
                              return (
                                <button
                                  key={`${drop.itemId}-${idx}`}
                                  type="button"
                                  onClick={() => jumpToItem(drop.itemId)}
                                  className="flex items-center gap-2.5 px-3 py-2 rounded border border-stone-800 bg-stone-900/45 hover:border-amber-500/70 hover:bg-stone-900 text-left transition-colors cursor-pointer group"
                                  title="Ver detalhes e outras fontes deste item"
                                >
                                  <div className="w-8 h-8 rounded border border-stone-700/80 bg-stone-950 flex items-center justify-center shrink-0">
                                    {dropDef ? (
                                      renderFallbackIcon(dropDef)
                                    ) : (
                                      <Package className="w-4 h-4 text-stone-500" />
                                    )}
                                  </div>
                                  <div className="min-w-0 flex-1">
                                    <div
                                      className={`text-xs font-semibold truncate group-hover:underline ${dropRarity.textColor}`}
                                    >
                                      {dropDef?.name || drop.itemId}
                                    </div>
                                    <div className="text-[11px] text-stone-400 tabular-nums">
                                      {Math.round(drop.chance * 100)}% chance · {qtyText}
                                    </div>
                                  </div>
                                  <ArrowRight className="w-3.5 h-3.5 text-stone-500 group-hover:text-amber-400 shrink-0" />
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col">
            {/* Filtros de Profissão da Aba Receitas */}
            <div className="flex items-center gap-1.5 px-5 py-2 border-b border-stone-800/70 bg-[#151310] overflow-x-auto">
              {RECIPE_PROF_FILTERS.map((prof) => {
                const isActive = recipeProfFilter === prof.id;
                return (
                  <button
                    key={prof.id}
                    type="button"
                    onClick={() => setRecipeProfFilter(prof.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer border ${
                      isActive
                        ? 'bg-amber-900/40 border-amber-500/60 text-amber-200'
                        : 'bg-transparent border-stone-800 text-stone-400 hover:text-stone-200 hover:border-stone-700'
                    }`}
                  >
                    {prof.label}
                  </button>
                );
              })}
              <span className="ml-auto text-[11px] text-stone-500 whitespace-nowrap tabular-nums">
                {filteredRecipes.length} {filteredRecipes.length === 1 ? 'receita' : 'receitas'}
              </span>
            </div>

            {/* Grade de Receitas */}
            <div className="flex-1 overflow-y-auto p-4 bg-[#161411]">
              {filteredRecipes.length === 0 ? (
                <div className="p-8 text-center text-xs text-stone-500">
                  Nenhuma receita encontrada para os filtros atuais.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {filteredRecipes.map((recipe) => {
                    const resultDef = itemsMap[recipe.resultItemId];
                    const resultRarity = getItemRarity(resultDef);
                    return (
                      <div
                        key={recipe.id}
                        className="rounded border border-stone-800 bg-stone-900/45 p-3 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => jumpToItem(recipe.resultItemId)}
                            className="flex items-center gap-2.5 min-w-0 text-left group cursor-pointer"
                            title="Ver detalhes do item produzido"
                          >
                            <div
                              className={`w-9 h-9 rounded border ${resultRarity.borderColor} bg-stone-950 flex items-center justify-center shrink-0`}
                            >
                              {resultDef ? (
                                renderFallbackIcon(resultDef)
                              ) : (
                                <Hammer className="w-4 h-4 text-stone-500" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div
                                className={`text-xs font-bold truncate group-hover:underline ${resultRarity.textColor}`}
                              >
                                {recipe.name} ({recipe.resultQuantity}x)
                              </div>
                              <div className="text-[11px] text-stone-400 tabular-nums">
                                {PROFESSION_LABELS[recipe.profession] || recipe.profession} ·{' '}
                                {Math.round(recipe.baseSuccessRate * 100)}% base · +{recipe.xpReward} XP
                              </div>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => jumpToItem(recipe.resultItemId)}
                            className="text-[11px] text-amber-300/90 hover:text-amber-200 flex items-center gap-1 shrink-0 cursor-pointer"
                            title="Abrir item no Grimório"
                          >
                            <span>Item</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>

                        <div className="pt-2 border-t border-stone-800/80 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] uppercase tracking-wider text-stone-500 mr-0.5">
                            Materiais:
                          </span>
                          {recipe.ingredients.map((ing) => {
                            const ingDef = itemsMap[ing.itemId];
                            return (
                              <button
                                key={ing.itemId}
                                type="button"
                                onClick={() => jumpToItem(ing.itemId)}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-stone-700/80 bg-stone-950 hover:border-amber-500/70 hover:text-amber-200 text-[11px] text-stone-200 transition-colors cursor-pointer tabular-nums"
                                title="Onde conseguir este material"
                              >
                                <span className="font-semibold text-amber-300">{ing.quantity}x</span>
                                <span>{ingDef?.name || ing.itemId}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
