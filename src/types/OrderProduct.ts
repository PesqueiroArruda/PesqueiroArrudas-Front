export interface OrderProduct {
  _id: string;
  name: string;
  category?: string;
  // Bebida marcada para sair junto com a comida.
  withMeal?: boolean;
  isMade?: boolean;
  isThawed?: boolean;
  amount: number;
  // Unidades já entregues. Ausente em pedido antigo (ver deliveredOf).
  deliveredAmount?: number;
}
