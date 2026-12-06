// OrdersListLayout.tsx
import { useContext, useMemo } from 'react';
import { Moon } from 'lucide-react';
import { useToast } from '@chakra-ui/react';
import { KitchenContext } from 'pages-components/Kitchen';

// dnd-kit
import { DndContext, DragEndEvent } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';

import { DraggableOrder } from '../DraggableOrder';
import KitchenOrdersService from '../../services/KitchenOrdersService';
import { flattenGroups, groupOrders, moveGroup } from '../../utils/kitchenOrders';
import { Order as OrderProps } from '../../../../types/Order';

interface Props {
  orders: OrderProps[];
}

export const OrdersListLayout = ({ orders }: Props) => {
  const { frontOrderIds, setFrontOrderIds, reloadOrders } = useContext(KitchenContext);
  const toast = useToast();

  // Pedidos da cozinha ainda pendentes, na ordem da fila (igual em todas as telas).
  const visibleOrders = useMemo(() => {
    const indexMap = new Map(frontOrderIds.map((id, i) => [id, i]));
    const indexOf = (id: string) =>
      indexMap.has(id) ? (indexMap.get(id) as number) : Number.MAX_SAFE_INTEGER;

    return orders
      .filter((o) => !o.isMade && o.orderCategory === 'kitchen' && !o.isDrink)
      .sort((a, b) => indexOf(a._id) - indexOf(b._id));
  }, [orders, frontOrderIds]);

  // Pedidos seguidos da mesma comanda aparecem juntos num card só.
  const groups = useMemo(() => groupOrders(visibleOrders), [visibleOrders]);
  const groupIds = useMemo(() => groups.map((group) => group.id), [groups]);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const moved = moveGroup(groups, String(active.id), String(over.id));
    if (moved === groups) return;

    // Cada card leva consigo todos os pedidos dele. Quem não está visível
    // (ex.: bar) continua depois, como estava.
    const orderedIds = flattenGroups(moved);
    const inList = new Set(orderedIds);
    const previousIds = frontOrderIds;
    setFrontOrderIds([...orderedIds, ...frontOrderIds.filter((id) => !inList.has(id))]);

    try {
      await KitchenOrdersService.reorder(orderedIds);
    } catch (error: any) {
      // Volta para a ordem de antes na hora; depois tenta buscar a do servidor.
      setFrontOrderIds(previousIds);
      toast.closeAll();
      toast({
        status: 'error',
        title: 'Não foi possível salvar a nova ordem. Voltando à ordem anterior.',
        duration: 2000,
        isClosable: true,
      });
      reloadOrders().catch(() => undefined);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <DndContext onDragEnd={handleDragEnd}>
        <SortableContext items={groupIds} strategy={verticalListSortingStrategy}>
          <div className="flex flex-col gap-3">
            {groups.map((group) => (
              <DraggableOrder group={group} key={group.id} />
            ))}

            {groups.length === 0 && (
              <div className="mt-2 flex items-center justify-center gap-2 rounded-card bg-secondary p-4 shadow-sm">
                <Moon className="h-6 w-6 text-navy" />
                <span className="text-center font-heading text-lg font-extrabold text-navy sm:text-xl">
                  Nenhum pedido a ser preparado
                </span>
              </div>
            )}
          </div>
        </SortableContext>
      </DndContext>
    </div>
  );
};
