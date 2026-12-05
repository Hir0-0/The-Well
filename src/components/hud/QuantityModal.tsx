/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * QuantityModal.tsx - Modal reutilizável de seleção de quantidade (Patch 5.2 - Etapa A.3).
 * Usado para Dropar, Vender e Comprar itens com input numérico e botões rápidos [1], [10], [Metade], [Tudo].
 */

import React, { useEffect, useRef, useState } from 'react';
import { X, PackageMinus, Coins, ShoppingBag } from 'lucide-react';
import { formatCurrency } from '../../renderCommon/game/data/economy';

export type QuantityActionMode = 'drop' | 'sell' | 'buy';

export interface QuantityModalProps {
  isOpen: boolean;
  mode: QuantityActionMode;
  itemName: string;
  maxQty: number;
  unitPriceCopper?: number;
  unitWeight?: number;
  maxAffordableQty?: number;
  cannotPayReason?: string;
  onConfirm: (qty: number) => void;
  onClose: () => void;
}

export const QuantityModal: React.FC<QuantityModalProps> = ({
  isOpen,
  mode,
  itemName,
  maxQty,
  unitPriceCopper = 0,
  unitWeight = 0,
  maxAffordableQty,
  cannotPayReason,
  onConfirm,
  onClose,
}) => {
  const safeMax = Math.max(1, Math.floor(maxQty));
  const [rawValue, setRawValue] = useState<string>('1');
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setRawValue('1');
      const id = window.setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 20);
      return () => window.clearTimeout(id);
    }
  }, [isOpen, mode, itemName, safeMax]);

  if (!isOpen) return null;

  const parsed = Number.parseInt(rawValue, 10);
  const clampedQty = Number.isFinite(parsed)
    ? Math.max(1, Math.min(safeMax, parsed))
    : 1;

  const halfQty = Math.max(1, Math.floor(safeMax / 2));
  const tenQty = Math.min(10, safeMax);
  const totalCopper = unitPriceCopper * clampedQty;
  const totalWeight = unitWeight * clampedQty;
  const overAffordable =
    typeof maxAffordableQty === 'number' && clampedQty > maxAffordableQty;

  const modeMeta =
    mode === 'drop'
      ? {
          title: 'Dropar Item',
          actionLabel: 'Confirmar Drop',
          accentText: 'text-rose-300',
          borderAccent: 'border-rose-500/70',
          btnClass:
            'border-rose-500 bg-rose-950/70 hover:bg-rose-900/80 text-rose-200',
          icon: <PackageMinus className="w-4 h-4 text-rose-400" />,
        }
      : mode === 'sell'
      ? {
          title: 'Vender Item',
          actionLabel: 'Confirmar Venda',
          accentText: 'text-emerald-300',
          borderAccent: 'border-emerald-500/70',
          btnClass:
            'border-emerald-500 bg-emerald-950/70 hover:bg-emerald-900/80 text-emerald-200',
          icon: <Coins className="w-4 h-4 text-emerald-400" />,
        }
      : {
          title: 'Comprar Item',
          actionLabel: 'Confirmar Compra',
          accentText: 'text-amber-300',
          borderAccent: 'border-amber-500/70',
          btnClass:
            'border-amber-500 bg-amber-950/70 hover:bg-amber-900/80 text-amber-200',
          icon: <ShoppingBag className="w-4 h-4 text-amber-400" />,
        };

  const handleConfirm = () => {
    if (overAffordable) return;
    onConfirm(clampedQty);
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 backdrop-blur-xs p-4"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div
        className={`w-full max-w-sm rounded-lg rpg-panel ${modeMeta.borderAccent} p-4 shadow-2xl space-y-3.5 text-slate-100`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-neutral-800 pb-2.5">
          <div className="flex items-center gap-2">
            {modeMeta.icon}
            <h3 className={`text-sm font-bold ${modeMeta.accentText}`}>
              {modeMeta.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-neutral-400 hover:text-white cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Nome e Máximo */}
        <div className="bg-black/50 border border-neutral-800 rounded p-2.5 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-100 truncate">
            {itemName}
          </span>
          <span className="text-[11px] font-mono text-neutral-400 shrink-0">
            Máx: {safeMax}x
          </span>
        </div>

        {/* Input Numérico */}
        <div className="space-y-2">
          <label className="block text-[11px] text-neutral-300 font-medium">
            Quantidade desejada:
          </label>
          <input
            ref={inputRef}
            type="number"
            min={1}
            max={safeMax}
            value={rawValue}
            onChange={(e) => setRawValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                e.stopPropagation();
                handleConfirm();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                e.stopPropagation();
                onClose();
              }
            }}
            className="w-full px-3 py-2 rounded bg-[#070a12] border border-neutral-700 focus:border-amber-400 outline-none font-mono text-sm text-white tabular-nums"
          />

          {/* Botões rápidos: [1], [10], [Metade], [Tudo] */}
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={() => setRawValue('1')}
              className={`py-1.5 rounded text-xs font-mono font-bold border cursor-pointer transition-colors ${
                clampedQty === 1
                  ? 'border-amber-400 bg-amber-950/60 text-amber-200'
                  : 'border-neutral-700 bg-black/50 text-neutral-300 hover:border-neutral-500'
              }`}
            >
              [1]
            </button>
            <button
              type="button"
              onClick={() => setRawValue(String(tenQty))}
              className={`py-1.5 rounded text-xs font-mono font-bold border cursor-pointer transition-colors ${
                clampedQty === tenQty && tenQty > 1
                  ? 'border-amber-400 bg-amber-950/60 text-amber-200'
                  : 'border-neutral-700 bg-black/50 text-neutral-300 hover:border-neutral-500'
              }`}
            >
              [10]
            </button>
            <button
              type="button"
              onClick={() => setRawValue(String(halfQty))}
              className={`py-1.5 rounded text-xs font-mono font-bold border cursor-pointer transition-colors ${
                clampedQty === halfQty && halfQty !== 1 && halfQty !== safeMax
                  ? 'border-amber-400 bg-amber-950/60 text-amber-200'
                  : 'border-neutral-700 bg-black/50 text-neutral-300 hover:border-neutral-500'
              }`}
            >
              [Metade]
            </button>
            <button
              type="button"
              onClick={() => setRawValue(String(safeMax))}
              className={`py-1.5 rounded text-xs font-mono font-bold border cursor-pointer transition-colors ${
                clampedQty === safeMax && safeMax > 1
                  ? 'border-amber-400 bg-amber-950/60 text-amber-200'
                  : 'border-neutral-700 bg-black/50 text-neutral-300 hover:border-neutral-500'
              }`}
            >
              [Tudo]
            </button>
          </div>
        </div>

        {/* Resumo Financeiro e Peso */}
        <div className="bg-black/40 border border-neutral-800/80 rounded p-2.5 space-y-1 text-[11px] font-mono">
          {unitWeight > 0 && (
            <div className="flex justify-between text-neutral-300">
              <span>Peso ({clampedQty}x):</span>
              <span>
                {mode === 'buy' ? '+' : '-'}
                {totalWeight.toFixed(1)} kg
              </span>
            </div>
          )}
          {mode !== 'drop' && unitPriceCopper > 0 && (
            <div className="flex justify-between text-neutral-200">
              <span>{mode === 'buy' ? 'Custo Total:' : 'Você Receberá:'}</span>
              <span
                className={
                  mode === 'buy'
                    ? overAffordable
                      ? 'text-rose-400 font-bold'
                      : 'text-amber-300 font-bold'
                    : overAffordable
                    ? 'text-rose-400 font-bold'
                    : 'text-emerald-400 font-bold'
                }
              >
                {mode === 'sell' ? '+' : ''}
                {formatCurrency(totalCopper)}
              </span>
            </div>
          )}
          {overAffordable && (
            <div className="text-[10px] text-rose-400 font-semibold pt-0.5">
              {cannotPayReason ||
                (mode === 'buy'
                  ? `Saldo insuficiente (máx comprável: ${maxAffordableQty}x).`
                  : `Lojista sem fundos suficientes (máx pagável: ${maxAffordableQty}x).`)}
            </div>
          )}
        </div>

        {/* Ações */}
        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded rpg-button text-xs text-neutral-300 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={overAffordable}
            onClick={handleConfirm}
            className={`px-4 py-1.5 rounded border text-xs font-bold cursor-pointer transition-colors ${
              overAffordable
                ? 'border-neutral-700 bg-neutral-900 text-neutral-500 cursor-not-allowed'
                : modeMeta.btnClass
            }`}
          >
            {modeMeta.actionLabel} ({clampedQty}x)
          </button>
        </div>
      </div>
    </div>
  );
};
