export interface OrderProduct {
  _id: string;
  name: string;
  category?: string;
  isMade?: boolean;
  isThawed?: boolean;
  amount: number;
  // Unidades já entregues. Ausente em pedido antigo (ver deliveredOf).
  deliveredAmount?: number;
}
