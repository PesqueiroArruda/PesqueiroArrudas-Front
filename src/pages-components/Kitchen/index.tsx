/* eslint-disable react/jsx-no-constructed-context-values */
import { useToast } from '@chakra-ui/react';
import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useState,
  useCallback,
  useMemo,
  useRef,
} from 'react';
import useSound from 'use-sound';
import { SocketContext } from 'pages/_app';

import { Order } from 'types/Order';
import { animateScroll } from 'react-scroll';
import { useRouter } from 'next/router';
import { KitchenLayout } from './layout';
import { allOrdersReducer } from './reducers/allOrdersReducer';
import KitchenOrdersService from './services/KitchenOrdersService';
import { KitchenContextProps } from './types/KitchenContext';
import { mergeServerOrder } from './utils/kitchenOrders';

import NotifySound from '../../../public/kitchenalarm.mp3';
import { CheckOrderModal } from './components/CheckOrderModal';

export const KitchenContext = createContext({} as KitchenContextProps);

function reconcileOrder(idsLocal: string[], idsAtuais: string[]) {
  const setAtuais = new Set(idsAtuais);
  // 1) remove o que não existe mais
  const filtrado = idsLocal.filter((id) => setAtuais.has(id));
  // 2) adiciona os novos ao final
  const novos = idsAtuais.filter((id) => !idsLocal.includes(id));
  return [...filtrado, ...novos];
}

export const Kitchen = () => {
  const router = useRouter();
  const [isCheckOrderModalOpen, setIsCheckOrderModalOpen] = useState(false);
  const [ordersToCheck, setOrdersToCheck] = useState<Order[]>([]);

  const [allOrders, allOrdersDispatch] = useReducer(allOrdersReducer, {
    value: [] as Order[],
  });

  const latestOrdersRef = useRef<Order[]>([]);
  useEffect(() => {
    latestOrdersRef.current = allOrders.value;
  }, [allOrders.value]);

  const [playSound, setPlaySound] = useState(false);

  const [orderStatusFilter, setOrderStatusFilter] = useState<
    'Pendentes' | 'Concluídos'
  >('Pendentes');
  const [completedOrders, setCompletedOrders] = useState<Order[]>([]);
  const [isLoadingCompleted, setIsLoadingCompleted] = useState(false);

  const { socket } = useContext(SocketContext);
  const toast = useToast();
  const [playNotify] = useSound<any>(NotifySound);

  // Ordem dos pedidos pendentes. Quem manda é o servidor (campo position),
  // igual para todas as telas. Aqui fica a cópia que a tela usa, atualizada
  // na hora quando o usuário arrasta um card.
  const [frontOrderIds, setFrontOrderIds] = useState<string[]>([]);

  const getPendingIds = useCallback(
    (orders: Order[]) => orders.filter((o) => !o.isMade).map((o) => o._id),
    []
  );

  const applyReconcile = useCallback(
    (orders: Order[]) => {
      const idsAtuais = getPendingIds(orders);
      setFrontOrderIds((prev) => reconcileOrder(prev, idsAtuais));
    },
    [getPendingIds]
  );

  // << refetch centralizado
  const reloadOrders = useCallback(async () => {
    const orders = await KitchenOrdersService.getAll();
    allOrdersDispatch({ type: 'ADD-ORDERS', payload: orders });
    // O servidor já devolve os pedidos na ordem da fila.
    setFrontOrderIds(getPendingIds(orders));
  }, [getPendingIds]);

  useEffect(() => {
    const hasCleanedAuthStorage = localStorage.getItem(
      'hasCleanedAuthStorage_v1'
    );

    if (!hasCleanedAuthStorage) {
      localStorage.removeItem('isLogged');
      localStorage.removeItem('isUser');

      localStorage.setItem('hasCleanedAuthStorage_v1', 'true');

      window.location.href = '/login';
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await reloadOrders(); // << usa o refetch centralizado
      } catch (error: any) {
        toast({
          status: 'error',
          title: 'Recarregue a página',
          duration: 2000,
          isClosable: true,
        });
        console.error('reloadOrders (initial) failed:', error);
      }
    })();
  }, [reloadOrders, toast]);

  useEffect(() => {
    if (orderStatusFilter !== 'Concluídos') return;

    let active = true;
    (async () => {
      try {
        setIsLoadingCompleted(true);
        const orders = await KitchenOrdersService.getAllMade();
        if (active) setCompletedOrders(orders);
      } catch (error: any) {
        if (active) {
          toast({
            status: 'error',
            title: 'Não foi possível carregar os pedidos concluídos.',
            duration: 2000,
            isClosable: true,
          });
        }
      } finally {
        if (active) setIsLoadingCompleted(false);
      }
    })();

    // eslint-disable-next-line consistent-return
    return () => {
      active = false;
    };
  }, [orderStatusFilter, toast]);

  useEffect(() => {
    const onKitchenOrderCreated = (payload: Order) => {
      allOrdersDispatch({
        type: 'ADD-ONE-ORDER',
        payload: { order: payload },
      });
      applyReconcile([...latestOrdersRef.current, payload]);
      animateScroll.scrollToBottom();
      if (payload.orderCategory === 'kitchen') setPlaySound(true);
    };

    const refreshOrders = () => {
      reloadOrders().catch(() => {
        toast({
          status: 'error',
          title: 'Unable to refresh kitchen orders.',
          isClosable: true,
        });
      });
    };

    const onKitchenOrderUpdated = (payload: Order[]) => {
      const updated = payload?.[0];
      if (updated) {
        allOrdersDispatch({
          type: updated.isMade ? 'REMOVE-ONE-ORDER' : 'UPDATE-ONE-PRODUCT',
          payload: { order: updated },
        });
      }
    };

    const onKitchenOrderDeleted = (payload: { commandId: string }) => {
      allOrdersDispatch({
        type: 'REMOVE-COMMAND-ORDERS',
        payload: { commandId: payload.commandId },
      });
    };

    // Outra tela mudou a ordem: aplica a lista que veio no evento. Sem lista
    // (servidor antigo), busca tudo de novo.
    const onKitchenOrdersReordered = (payload?: { orderedIds?: string[] }) => {
      const serverIds = payload?.orderedIds;
      if (!Array.isArray(serverIds)) {
        refreshOrders();
        return;
      }
      setFrontOrderIds((prev) => mergeServerOrder(serverIds, prev));
    };

    socket.on('kitchen-order-created', onKitchenOrderCreated);
    socket.on('kitchen-order-updated', onKitchenOrderUpdated);
    socket.on('kitchen-order-deleted', onKitchenOrderDeleted);
    socket.on('kitchen-orders-reordered', onKitchenOrdersReordered);

    return () => {
      socket.off('kitchen-order-created', onKitchenOrderCreated);
      socket.off('kitchen-order-updated', onKitchenOrderUpdated);
      socket.off('kitchen-order-deleted', onKitchenOrderDeleted);
      socket.off('kitchen-orders-reordered', onKitchenOrdersReordered);
    };
  }, [socket, toast, reloadOrders, applyReconcile]);

  useEffect(() => {
    if (playSound) {
      playNotify();
      setPlaySound(false);
    }
  }, [playSound, playNotify]);

  useEffect(() => {
    const isAdmin = localStorage.getItem('isAdmin') === 'true';
    if (!isAdmin) {
      router.push('/commands');
    }
  }, [router]);

  // 🔸 useMemo para não recriar o objeto do Provider a cada render
  const contextValue = useMemo(
    () => ({
      allOrders: allOrders.value,
      allOrdersDispatch, // dispatch é estável
      setIsCheckOrderModalOpen,
      setOrdersToCheck,
      reloadOrders,
      frontOrderIds,
      setFrontOrderIds,
    }),
    [
      allOrders.value,
      reloadOrders,
      frontOrderIds,
      // setters/dispatch são estáveis, não precisariam entrar nas deps
      allOrdersDispatch,
      setIsCheckOrderModalOpen,
      setOrdersToCheck,
      setFrontOrderIds,
    ]
  );

  return (
    <KitchenContext.Provider value={contextValue}>
      <KitchenLayout
        orders={allOrders.value}
        orderStatusFilter={orderStatusFilter}
        setOrderStatusFilter={setOrderStatusFilter}
        completedOrders={completedOrders}
        isLoadingCompleted={isLoadingCompleted}
      />
      <CheckOrderModal
        isModalOpen={isCheckOrderModalOpen}
        setIsModalOpen={setIsCheckOrderModalOpen}
        orders={ordersToCheck}
      />
    </KitchenContext.Provider>
  );
};
