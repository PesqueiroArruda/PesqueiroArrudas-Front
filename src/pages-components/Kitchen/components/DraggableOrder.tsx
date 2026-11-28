import React from 'react'
import { CSS } from '@dnd-kit/utilities';
import { useSortable } from '@dnd-kit/sortable';

import { cn } from 'lib/utils';
import { OrderGroup } from '../utils/kitchenOrders';
import { Order } from './Order';

type Props = {
  group: OrderGroup;
};

export function DraggableOrder({ group }: Props) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: group.id });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={{ ...style, touchAction: 'none' }}
      {...attributes}
      className={cn('relative origin-center', isDragging ? 'shadow-lg' : 'shadow-sm')}
    >
      <Order group={group} listeners={listeners} isDragging={isDragging}/>
    </div>
  );
}
