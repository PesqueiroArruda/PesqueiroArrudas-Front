import type { Order } from 'types/Order';
import type { OrderProduct } from 'types/OrderProduct';

// Pedidos seguidos da mesma comanda entram no mesmo card enquanto cada um
// chegar em até 30 minutos do anterior.
export const GROUP_WINDOW_MS = 30 * 60 * 1000;

export interface OrderGroup {
  // id do pedido que está primeiro na fila entre os do grupo
  id: string;
  commandId?: string;
  // pedidos do grupo, do mais antigo para o mais novo
  orders: Order[];
}

// Quantas unidades do item já foram entregues. Pedido antigo (sem o campo)
// conta como tudo entregue se o item estava feito, senão zero.
// Mesma regra do backend (kitchenOrderLogic.js).
export function deliveredOf(product: OrderProduct): number {
  const amount = Number(product.amount) || 0;
  if (typeof product.deliveredAmount === 'number') {
    return Math.min(Math.max(product.deliveredAmount, 0), amount);
  }
  return product.isMade ? amount : 0;
}

function createdAtMs(order: Order): number {
  return Date.parse(order.createdAt ?? '');
}

// Agrupa os pedidos visíveis. `queue` já vem na ordem da fila.
// A posição do card é a do primeiro pedido dele na fila, então um pedido novo
// que entra num card existente não muda o lugar do card.
export function groupOrders(queue: Order[]): OrderGroup[] {
  const queueIndex = new Map(queue.map((order, index) => [order._id, index]));
  const indexOf = (order: Order) => queueIndex.get(order._id) as number;

  const byCommand = new Map<string, Order[]>();
  const groups: Order[][] = [];

  queue.forEach((order) => {
    if (!order.commandId) {
      groups.push([order]);
      return;
    }
    const list = byCommand.get(order.commandId);
    if (list) list.push(order);
    else byCommand.set(order.commandId, [order]);
  });

  byCommand.forEach((list) => {
    const sorted = [...list].sort((a, b) => {
      const diff = createdAtMs(a) - createdAtMs(b);
      // NaN (sem data) cai no desempate pela fila
      return Number.isNaN(diff) || diff === 0 ? indexOf(a) - indexOf(b) : diff;
    });

    let current: Order[] = [];
    let lastMs = Number.NaN;

    sorted.forEach((order) => {
      const ms = createdAtMs(order);
      const joins =
        current.length > 0 &&
        !Number.isNaN(ms) &&
        !Number.isNaN(lastMs) &&
        ms - lastMs <= GROUP_WINDOW_MS;

      if (joins) {
        current.push(order);
      } else {
        if (current.length > 0) groups.push(current);
        current = [order];
      }
      lastMs = ms;
    });
    if (current.length > 0) groups.push(current);
  });

  return groups
    .map((orders) => {
      const first = orders.reduce((a, b) => (indexOf(b) < indexOf(a) ? b : a));
      return { id: first._id, commandId: first.commandId, orders, position: indexOf(first) };
    })
    .sort((a, b) => a.position - b.position)
    .map(({ id, commandId, orders }) => ({ id, commandId, orders }));
}

// Move um grupo para o lugar de outro (mesma regra do arrayMove do dnd-kit).
export function moveGroup(groups: OrderGroup[], activeId: string, overId: string): OrderGroup[] {
  const from = groups.findIndex((group) => group.id === activeId);
  const to = groups.findIndex((group) => group.id === overId);
  if (from === -1 || to === -1 || from === to) return groups;

  const next = [...groups];
  const [moved] = next.splice(from, 1);
  next.splice(to, 0, moved);
  return next;
}

// Lista de ids na ordem dos cards, com os pedidos de cada card juntos.
export function flattenGroups(groups: OrderGroup[]): string[] {
  return groups.flatMap((group) => group.orders.map((order) => order._id));
}

// Aplica a ordem que veio do servidor sobre a lista local: o que o servidor
// citou vem primeiro, na ordem dele. O que só existe aqui (pedido que acabou
// de chegar) fica no fim, na ordem local. O que sumiu daqui é ignorado.
export function mergeServerOrder(serverIds: string[], localIds: string[]): string[] {
  const local = new Set(localIds);
  const kept = serverIds.filter((id) => local.has(id));
  const keptSet = new Set(kept);
  return [...kept, ...localIds.filter((id) => !keptSet.has(id))];
}

export interface MissingItem {
  orderId: string;
  name: string;
  missing: number;
}

// Itens que ainda não foram entregues por completo. Pedido de bar não trava
// a baixa, como já era.
export function missingItems(orders: Order[]): MissingItem[] {
  const result: MissingItem[] = [];
  orders.forEach((order) => {
    if (order.orderCategory === 'bar') return;
    order.products.forEach((product) => {
      if (product.isMade === false) {
        result.push({
          orderId: order._id,
          name: product.name,
          missing: Math.max((Number(product.amount) || 0) - deliveredOf(product), 1),
        });
      }
    });
  });
  return result;
}

// Bebida feita na cozinha (suco, caipirinha...).
export function isDrinkProduct(product: OrderProduct): boolean {
  return String(product.category || '').toLowerCase() === 'bebidas-cozinha';
}

// Separa os itens de um pedido em pratos/porções e bebidas.
export function splitProducts(products: OrderProduct[]): { dishes: OrderProduct[]; drinks: OrderProduct[] } {
  return {
    dishes: products.filter((product) => !isDrinkProduct(product)),
    drinks: products.filter(isDrinkProduct),
  };
}

// Pedidos pendentes que saem pela faixa de bebidas (bebida da cozinha sem
// "junto com a comida"), do mais antigo para o mais novo.
export function pendingDrinkOrders(orders: Order[]): Order[] {
  return orders
    .filter((order) => !order.isMade && order.orderCategory === 'kitchen' && order.isDrink)
    .sort((a, b) => {
      const diff = createdAtMs(a) - createdAtMs(b);
      return Number.isNaN(diff) ? 0 : diff;
    });
}

export interface DrinkTotal {
  name: string;
  amount: number;
}

// Quanto falta fazer de cada bebida, somando todas as mesas.
export function summarizeDrinks(orders: Order[]): DrinkTotal[] {
  const totals = new Map<string, number>();
  orders.forEach((order) => {
    order.products.forEach((product) => {
      const pending = (Number(product.amount) || 0) - deliveredOf(product);
      if (pending > 0) totals.set(product.name, (totals.get(product.name) || 0) + pending);
    });
  });
  return [...totals.entries()]
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name, 'pt-BR'));
}
