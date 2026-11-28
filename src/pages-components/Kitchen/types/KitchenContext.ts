import { Dispatch, SetStateAction } from 'react';
import { Order } from '../../../types/Order';
import { AllOrdersReducerAction as Action } from './AllOrdersReducerAction';

export interface KitchenContextProps {
  allOrders: Order[];
  allOrdersDispatch: Dispatch<Action>;
  setIsCheckOrderModalOpen: Dispatch<SetStateAction<boolean>>;
  // pedidos do card que o usuário vai baixar (um card pode ter vários)
  setOrdersToCheck: Dispatch<SetStateAction<Order[]>>;
  reloadOrders: any;
  frontOrderIds: string[];
  setFrontOrderIds: Dispatch<SetStateAction<string[]>>;
}
