import { OrderProduct } from './OrderProduct';

export interface Order {
  commandId?: string;
  _id: string;
  table: string;
  waiter: string;
  observation: string;
  products: OrderProduct[];
  createdAt?: string;
  orderCategory: string;
  // Só bebida da cozinha que sai separada da comida (faixa de bebidas).
  isDrink?: boolean;
  orderWaiter: string;
  isMade?: boolean;
  peopleCount?: number;
  // Ordem na fila da cozinha, definida pelo servidor.
  position?: number;
  // Sobe a cada alteração no servidor; serve para ignorar respostas atrasadas.
  revision?: number;
}
