export interface AllOrdersReducerAction {
  type:
  | 'ADD-ORDERS'
  | 'UPDATE-ONE-PRODUCT'
  | 'REMOVE-ONE-ORDER'
  | 'ADD-ONE-ORDER'
  | 'REMOVE-COMMAND-ORDERS';
  payload: any;
}
