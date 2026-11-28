import { useToast } from '@chakra-ui/react';
import { KitchenContext } from 'pages-components/Kitchen';
import KitchenOrdersService from 'pages-components/Kitchen/services/KitchenOrdersService';
import { OrderProduct } from 'types/OrderProduct';
import { useContext, useCallback, memo } from 'react';
import { Order as OrderProps } from '../../../../types/Order';
import { OrderGroup } from '../../utils/kitchenOrders';
import { OrderLayout } from './layout';

interface Props {
  group: OrderGroup;
  listeners: any;
  isDragging: boolean;
}

interface DeliveryChange {
  delta?: number;
  all?: boolean;
}

export const Order = memo(({ group, listeners, isDragging }: Props) => {
  const { allOrdersDispatch, setIsCheckOrderModalOpen, setOrdersToCheck } =
    useContext(KitchenContext);

  const toast = useToast();

  const showError = useCallback(
    (error: any) => {
      toast.closeAll();
      toast({
        status: 'error',
        title: error?.response?.data?.message || 'Não foi possível atualizar o item',
      });
    },
    [toast]
  );

  // O servidor devolve o pedido já atualizado: troca na tela pelo que veio.
  const applyUpdatedOrder = useCallback(
    (kitchenOrder?: OrderProps) => {
      if (!kitchenOrder) return;
      allOrdersDispatch({
        type: 'UPDATE-ONE-PRODUCT',
        payload: { order: kitchenOrder },
      });
    },
    [allOrdersDispatch]
  );

  // Soma ou desfaz unidades entregues. O servidor altera só este item, então
  // outra tela mexendo no mesmo pedido não é sobrescrita.
  const handleDeliverProduct = useCallback(
    async (order: OrderProps, product: OrderProduct, change: DeliveryChange) => {
      try {
        const data = await KitchenOrdersService.deliverProduct({
          orderId: order._id,
          productId: product._id,
          ...change,
        });
        applyUpdatedOrder(data.kitchenOrder);
      } catch (error: any) {
        showError(error);
      }
    },
    [applyUpdatedOrder, showError]
  );

  const handleDefrostOneProduct = useCallback(
    async (order: OrderProps, product: OrderProduct) => {
      try {
        const data = await KitchenOrdersService.thawProduct({
          orderId: order._id,
          productId: product._id,
        });
        applyUpdatedOrder(data.kitchenOrder);
      } catch (error: any) {
        showError(error);
      }
    },
    [applyUpdatedOrder, showError]
  );

  const handleOpenCheckOrderModal = useCallback(() => {
    setOrdersToCheck(group.orders);
    setIsCheckOrderModalOpen(true);
  }, [group, setIsCheckOrderModalOpen, setOrdersToCheck]);

  return (
    <OrderLayout
      group={group}
      handleDeliverProduct={handleDeliverProduct}
      handleDefrostOneProduct={handleDefrostOneProduct}
      handleOpenCheckOrderModal={handleOpenCheckOrderModal}
      listeners={listeners}
      isDragging={isDragging}
    />
  );
});

Order.displayName = 'Order';
