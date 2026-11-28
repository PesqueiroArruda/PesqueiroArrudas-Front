import { useToast } from '@chakra-ui/react';
import { KitchenContext } from 'pages-components/Kitchen';
import KitchenOrdersService from 'pages-components/Kitchen/services/KitchenOrdersService';
import { Order } from 'types/Order';
import {
  Dispatch,
  SetStateAction,
  useCallback,
  useContext,
  useState,
} from 'react';
import { missingItems } from '../../utils/kitchenOrders';
import { CheckOrderModalLayout } from './layout';

interface Props {
  isModalOpen: boolean;
  setIsModalOpen: Dispatch<SetStateAction<boolean>>;
  // pedidos do card que está sendo baixado (um card pode ter vários)
  orders: Order[];
}

export const CheckOrderModal = ({
  isModalOpen,
  setIsModalOpen,
  orders,
}: Props) => {
  const [isSending, setIsSending] = useState(false);
  const { allOrders, allOrdersDispatch, reloadOrders } = useContext(KitchenContext);

  const toast = useToast();

  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setIsSending(false);
  }, [setIsModalOpen]);

  const handleCheckOrder = useCallback(async () => {
    try {
      // Usa o estado atual da tela, não o de quando o modal abriu: outro
      // computador pode ter mudado os itens nesse meio tempo.
      const current = orders
        .map((order) => allOrders.find(({ _id }) => _id === order._id))
        .filter((order): order is Order => Boolean(order));

      if (current.length === 0) {
        handleCloseModal();
        return;
      }

      const missing = missingItems(current);
      if (missing.length > 0) {
        const list = missing.map(({ missing: qty, name }) => `${qty}x ${name}`).join(', ');
        toast.closeAll();
        toast({
          status: 'error',
          title: `Baixe todos os itens antes de baixar o pedido! Falta: ${list}`,
          duration: 3000,
          isClosable: true,
        });
        handleCloseModal();

        return;
      }
      if (isSending) {
        return;
      }
      setIsSending(true);

      // Um pedido por vez no servidor. Os que deram certo saem da tela mesmo
      // se algum falhar, e o que falhou continua no card.
      const results = await Promise.allSettled(
        current.map((order) =>
          KitchenOrdersService.checkOneOrder({
            orderId: order._id as string,
            isMade: true,
          })
        )
      );

      results.forEach((result, index) => {
        if (result.status === 'fulfilled') {
          allOrdersDispatch({
            type: 'REMOVE-ONE-ORDER',
            payload: { order: { _id: current[index]._id } },
          });
        }
      });

      const failed = results.find(
        (result): result is PromiseRejectedResult => result.status === 'rejected'
      );
      if (failed) {
        throw failed.reason;
      }

      toast.closeAll();
      toast({
        status: 'success',
        title: 'Pedido finalizado!',
        duration: 1000,
        isClosable: true,
      });

      handleCloseModal();
    } catch (error: any) {
      setIsSending(false);
      handleCloseModal();
      // Pode ter ficado parte do card baixada ou uma resposta perdida:
      // busca o estado real no servidor.
      reloadOrders?.().catch(() => undefined);
      toast.closeAll();
      toast({
        status: 'error',
        title:
          error?.response?.data?.message ||
          'Não foi possível baixar todos os pedidos. Confira o que ficou no card.',
        duration: 2000,
      });
    }

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, allOrders, isSending]);

  return (
    <CheckOrderModalLayout
      isModalOpen={isModalOpen}
      handleCloseModal={handleCloseModal}
      handleCheckOrder={handleCheckOrder}
      isSending={isSending}
    />
  );
};
