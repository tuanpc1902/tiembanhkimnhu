'use client';

import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useState, useTransition, type ReactNode } from 'react';

type Item = { id: number; content: ReactNode };

function Row({ item, disabled }: { item: Item; disabled: boolean }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: item.id, disabled });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className="flex items-center gap-3 rounded-xl border border-cocoa/10 bg-white p-3"
    >
      {!disabled && (
        <button type="button" aria-label="Kéo để sắp xếp" {...attributes} {...listeners} className="cursor-grab touch-none px-1 text-cocoa/60">
          ⋮⋮
        </button>
      )}
      <div className="min-w-0 flex-1">{item.content}</div>
    </li>
  );
}

export function SortableList({
  items, onReorder, disabled = false,
}: {
  items: Item[]; onReorder: (ids: number[]) => Promise<unknown>; disabled?: boolean;
}) {
  const [order, setOrder] = useState(items);
  const [, startTransition] = useTransition();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const next = arrayMove(order, order.findIndex((i) => i.id === active.id), order.findIndex((i) => i.id === over.id));
    setOrder(next);
    startTransition(async () => {
      await onReorder(next.map((i) => i.id));
    });
  }

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
      <SortableContext items={order.map((i) => i.id)} strategy={verticalListSortingStrategy}>
        <ul className="space-y-2">
          {order.map((i) => (
            <Row key={i.id} item={i} disabled={disabled} />
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
