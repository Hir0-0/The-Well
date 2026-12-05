/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * DraggableHudWidget.tsx - Container arrastável (react-draggable com nodeRef para React 19)
 * para widgets da HUD retrô. Suporta trava de layout, escala e retorno seguro dentro da tela.
 */

import React, { useRef } from 'react';
import Draggable, { DraggableData, DraggableEvent } from 'react-draggable';
import { GripHorizontal } from 'lucide-react';
import type { HudPosition, HudWidgetId } from '../../services/gameSettings';

interface DraggableHudWidgetProps {
  widgetId: HudWidgetId;
  label: string;
  anchorClassName: string;
  position?: HudPosition;
  hudLocked: boolean;
  hudScaleFactor?: number;
  scaleOrigin?: string;
  highContrast?: boolean;
  onPositionChange: (id: HudWidgetId, pos: HudPosition) => void;
  children: React.ReactNode;
}

export const DraggableHudWidget: React.FC<DraggableHudWidgetProps> = ({
  widgetId,
  label,
  anchorClassName,
  position,
  hudLocked,
  hudScaleFactor = 1,
  scaleOrigin = 'top left',
  highContrast = false,
  onPositionChange,
  children,
}) => {
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const currentPos: HudPosition = position ?? { x: 0, y: 0 };

  const handleStop = (_e: DraggableEvent, data: DraggableData) => {
    let nextX = Math.round(data.x);
    let nextY = Math.round(data.y);

    const el = nodeRef.current;
    if (el && typeof window !== 'undefined') {
      const rect = el.getBoundingClientRect();
      const pad = 8;
      if (rect.left < pad) nextX += pad - rect.left;
      if (rect.right > window.innerWidth - pad) nextX -= rect.right - (window.innerWidth - pad);
      if (rect.top < pad) nextY += pad - rect.top;
      if (rect.bottom > window.innerHeight - pad) nextY -= rect.bottom - (window.innerHeight - pad);
    }

    onPositionChange(widgetId, { x: Math.round(nextX), y: Math.round(nextY) });
  };

  return (
    <div className={`${anchorClassName} pointer-events-none`}>
      <Draggable
        nodeRef={nodeRef}
        position={currentPos}
        disabled={hudLocked}
        handle=".hud-drag-handle"
        onStop={handleStop}
      >
        <div
          ref={nodeRef}
          className={`pointer-events-auto relative ${
            !hudLocked
              ? 'ring-1 ring-amber-400/75 shadow-[0_0_16px_rgba(245,158,11,0.25)]'
              : ''
          }`}
        >
          {!hudLocked && (
            <div
              className={`hud-drag-handle flex items-center justify-between gap-2 px-2 py-0.5 text-[10px] font-pixel cursor-grab active:cursor-grabbing border-b ${
                highContrast
                  ? 'bg-amber-400 text-black border-black'
                  : 'bg-[#1a2030] text-amber-300 border-amber-500/60'
              }`}
            >
              <span className="truncate">{label}</span>
              <GripHorizontal className="w-3.5 h-3.5 shrink-0" />
            </div>
          )}
          <div
            style={
              hudScaleFactor !== 1
                ? { transform: `scale(${hudScaleFactor})`, transformOrigin: scaleOrigin }
                : undefined
            }
          >
            {children}
          </div>
        </div>
      </Draggable>
    </div>
  );
};
