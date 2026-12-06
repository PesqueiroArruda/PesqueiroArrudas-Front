import { useCallback, useContext, useMemo, useState } from 'react';
import { DateTime } from 'luxon';
import { BadgeCheck, GlassWater, Loader2 } from 'lucide-react';
import { useToast } from '@chakra-ui/react';

import { Button } from 'components/ui/button';
import { KitchenContext } from 'pages-components/Kitchen';
import { Order } from 'types/Order';
import KitchenOrdersService from '../../services/KitchenOrdersService';
import { deliveredOf, pendingDrinkOrders, summarizeDrinks } from '../../utils/kitchenOrders';

interface Props {
  orders: Order[];
}

function formatTime(createdAt?: string) {
  return DateTime.fromISO(createdAt as string, { zone: 'pt-BR', setZone: true })
    .setLocale('pt-BR')
    .toLocaleString(DateTime.TIME_24_SIMPLE);
}

// Faixa com as bebidas da cozinha (sucos, caipirinhas...) de todas as mesas.
// Bebida marcada "junto com a comida" não aparece aqui: fica no card do prato.
export const DrinksStrip = ({ orders }: Props) => {
  const { allOrdersDispatch, reloadOrders } = useContext(KitchenContext);
  const toast = useToast();
  const [processingId, setProcessingId] = useState<string | null>(null);

  const drinkOrders = useMemo(() => pendingDrinkOrders(orders), [orders]);
  const totals = useMemo(() => summarizeDrinks(drinkOrders), [drinkOrders]);

  const handleDone = useCallback(
    async (order: Order) => {
      if (processingId) return;
      try {
        setProcessingId(order._id);
        // O servidor só baixa o pedido com tudo entregue: entrega o que falta e baixa.
        // eslint-disable-next-line no-restricted-syntax
        for (const product of order.products) {
          if (deliveredOf(product) < (Number(product.amount) || 0)) {
            // eslint-disable-next-line no-await-in-loop
            await KitchenOrdersService.deliverProduct({
              orderId: order._id,
              productId: product._id,
              all: true,
            });
          }
        }
        await KitchenOrdersService.checkOneOrder({ orderId: order._id, isMade: true });
        allOrdersDispatch({ type: 'REMOVE-ONE-ORDER', payload: { order: { _id: order._id } } });
      } catch (error: any) {
        toast.closeAll();
        toast({
          status: 'error',
          title: error?.response?.data?.message || 'Não foi possível baixar a bebida',
          duration: 3000,
          isClosable: true,
        });
        reloadOrders?.().catch(() => undefined);
      } finally {
        setProcessingId(null);
      }
    },
    [allOrdersDispatch, processingId, reloadOrders, toast]
  );

  if (drinkOrders.length === 0) return null;

  return (
    <section className="flex flex-col gap-3 rounded-card border border-cyan/40 bg-cyan/10 p-3 sm:p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex items-center gap-2 font-heading text-lg font-extrabold text-navy">
          <GlassWater className="h-5 w-5" />
          Bebidas da cozinha
        </span>
        <span className="text-sm font-semibold text-navy">
          {totals.map(({ name, amount }) => `${amount}x ${name}`).join(' · ')}
        </span>
      </div>

      <ul className="flex flex-col gap-2">
        {drinkOrders.map((order) => (
          <li
            key={order._id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-(--radius) border border-border bg-card p-2.5"
          >
            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-semibold text-navy">
                Mesa <span className="font-bold">{order.table}</span>
                <span className="font-normal"> · {formatTime(order.createdAt)}</span>
              </span>
              <span className="text-base font-bold text-navy">
                {order.products.map((product) => `${product.amount}x ${product.name}`).join(', ')}
              </span>
              {order.observation && (
                <span className="text-sm font-semibold text-destructive">{order.observation}</span>
              )}
            </div>
            <Button size="sm" disabled={processingId === order._id} onClick={() => handleDone(order)}>
              {processingId === order._id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <BadgeCheck className="h-4 w-4" />
              )}
              Pronto
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
};
