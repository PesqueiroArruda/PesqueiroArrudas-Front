import { useEffect, useState } from 'react';
import { DateTime } from 'luxon';
import { BadgeCheck, GripVertical, MoreVertical, Snowflake } from 'lucide-react';

import { Button } from 'components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from 'components/ui/dropdown-menu';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from 'components/ui/table';
import { cn } from 'lib/utils';
import { OrderProduct } from 'types/OrderProduct';
import { Order } from '../../../../types/Order';
import { OrderGroup, deliveredOf, splitProducts } from '../../utils/kitchenOrders';

const productColumns = [
  { text: 'Quantidade', prop: 'amount' },
  { text: 'Nome', prop: 'name' },
  { text: '', prop: '*' },
];

// Por quanto tempo o selo "novo" aparece num pedido que entrou num card já aberto.
const NEW_BADGE_MS = 60 * 1000;

interface Props {
  group: OrderGroup;
  handleDeliverProduct: (
    order: Order,
    product: OrderProduct,
    change: { delta?: number; all?: boolean }
  ) => void;
  handleDefrostOneProduct: (order: Order, product: OrderProduct) => void;
  handleOpenCheckOrderModal: () => void;
  listeners: any;
  isDragging: boolean;
}

function formatTime(createdAt?: string) {
  return DateTime.fromISO(createdAt as string, {
    zone: 'pt-BR',
    setZone: true,
  })
    .setLocale('pt-BR')
    .toLocaleString(DateTime.TIME_24_SIMPLE);
}

// Selo "novo": aparece por um minuto e some sozinho.
function msLeftAsNew(created: number) {
  return Number.isNaN(created) ? 0 : NEW_BADGE_MS - (Date.now() - created);
}

function NewBadge({ createdAt }: { createdAt?: string }) {
  const created = Date.parse(createdAt ?? '');
  const [visible, setVisible] = useState(() => msLeftAsNew(created) > 0);

  useEffect(() => {
    const remaining = msLeftAsNew(created);
    if (remaining <= 0) {
      setVisible(false);
      return undefined;
    }
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), remaining);
    return () => clearTimeout(timer);
  }, [created]);

  if (!visible) return null;
  return (
    <span className="rounded-(--radius) bg-destructive px-1.5 py-0.5 text-xs font-bold uppercase text-white">
      novo
    </span>
  );
}

interface OrderItemsProps {
  order: Order;
  handleDeliverProduct: Props['handleDeliverProduct'];
  handleDefrostOneProduct: Props['handleDefrostOneProduct'];
}

interface ProductsTableProps extends OrderItemsProps {
  products: OrderProduct[];
}

// Pratos e porções numa tabela e, se o pedido tiver bebida da cozinha, as
// bebidas numa segunda tabela com título, para a cozinha não misturar.
function OrderItems({ order, handleDeliverProduct, handleDefrostOneProduct }: OrderItemsProps) {
  const { dishes, drinks } = splitProducts(order.products);

  if (drinks.length === 0 || dishes.length === 0) {
    return (
      <ProductsTable
        order={order}
        products={order.products}
        handleDeliverProduct={handleDeliverProduct}
        handleDefrostOneProduct={handleDefrostOneProduct}
      />
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <span className="text-xs font-bold uppercase tracking-wide text-text-muted">Pratos e porções</span>
      <ProductsTable
        order={order}
        products={dishes}
        handleDeliverProduct={handleDeliverProduct}
        handleDefrostOneProduct={handleDefrostOneProduct}
      />
      <span className="text-xs font-bold uppercase tracking-wide text-text-muted">Bebidas, junto com a comida</span>
      <ProductsTable
        order={order}
        products={drinks}
        handleDeliverProduct={handleDeliverProduct}
        handleDefrostOneProduct={handleDefrostOneProduct}
      />
    </div>
  );
}

function ProductsTable({ order, products, handleDeliverProduct, handleDefrostOneProduct }: ProductsTableProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {productColumns.map((column) => (
            <TableHead key={`kitchen-order-product-column-${column.prop}`}>{column.text}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {products.map((product) => {
          const { _id, name, amount, isMade, isThawed } = product;
          const delivered = deliveredOf(product);
          const hasMany = amount > 1;
          const isPartial = hasMany && delivered > 0 && delivered < amount;

          return (
            <TableRow key={`${order._id}${_id}`}>
              <TableCell>
                {isPartial ? (
                  <span className="font-bold text-cyan">
                    {delivered}/{amount}
                  </span>
                ) : (
                  amount
                )}
              </TableCell>
              <TableCell>{name}</TableCell>
              <TableCell>
                <div className="flex items-center justify-end gap-2">
                  {isMade && (
                    <span className="flex items-center gap-1.5 rounded-(--radius) bg-success px-2 py-1 text-sm font-bold text-white">
                      <BadgeCheck className="h-4 w-4" />
                      Feito
                    </span>
                  )}

                  {isThawed && (
                    <span className="flex items-center gap-1.5 rounded-(--radius) bg-cyan px-2 py-1 text-sm font-bold text-white">
                      <Snowflake className="h-4 w-4" />
                      Descongelado
                    </span>
                  )}

                  <DropdownMenu>
                    <DropdownMenuTrigger className="rounded-(--radius) p-1 text-navy hover:bg-card">
                      <MoreVertical className="h-5 w-5" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {hasMany ? (
                        <>
                          <DropdownMenuItem
                            disabled={delivered >= amount}
                            onSelect={() => handleDeliverProduct(order, product, { delta: 1 })}
                          >
                            <BadgeCheck className="h-4 w-4" />
                            Marcar 1 como entregue ({delivered}/{amount})
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={delivered >= amount}
                            onSelect={() => handleDeliverProduct(order, product, { all: true })}
                          >
                            <BadgeCheck className="h-4 w-4" />
                            Marcar todos como entregues
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            disabled={delivered <= 0}
                            onSelect={() => handleDeliverProduct(order, product, { delta: -1 })}
                          >
                            <BadgeCheck className="h-4 w-4" />
                            Desfazer 1 entregue
                          </DropdownMenuItem>
                        </>
                      ) : (
                        <DropdownMenuItem
                          onSelect={() =>
                            handleDeliverProduct(order, product, { delta: isMade ? -1 : 1 })
                          }
                        >
                          <BadgeCheck className="h-4 w-4" />
                          {isMade ? 'Desfazer item feito' : 'Marcar item como feito'}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem onSelect={() => handleDefrostOneProduct(order, product)}>
                        <Snowflake className="h-4 w-4" />
                        Marcar item como descongelado
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export const OrderLayout = ({
  group,
  handleDeliverProduct,
  handleDefrostOneProduct,
  handleOpenCheckOrderModal,
  listeners,
  isDragging,
}: Props) => {
  const [first] = group.orders;
  const isMerged = group.orders.length > 1;

  const peopleCount = group.orders.find((order) => order.peopleCount)?.peopleCount;
  const isFromIfood = group.orders.some((order) => order.table?.startsWith('iFood #'));

  return (
    <div
      className={cn(
        'flex flex-col gap-2 rounded-card border p-3 sm:p-4',
        isFromIfood ? 'border-destructive/40 bg-destructive/10' : 'border-border bg-secondary',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-base font-semibold text-navy sm:text-lg">
          Mesa: <span className="font-bold">{first?.table}</span>
        </span>
        {peopleCount ? (
          <span className="text-base font-semibold text-navy sm:text-lg">
            Pessoas: <span className="font-bold">{peopleCount}</span>
          </span>
        ) : null}
        {!isMerged && (
          <>
            <span className="text-base font-semibold text-navy sm:text-lg">
              Pedido por: <span className="font-bold">{first?.orderWaiter}</span>
            </span>
            <span className="text-sm text-navy">
              Criado: <span className="font-semibold">{formatTime(first?.createdAt)}</span>
            </span>
          </>
        )}
        <button
          type="button"
          aria-label="Arrastar para reordenar"
          {...listeners}
          tabIndex={0}
          className={cn(
            'rounded-(--radius) p-1.5 text-navy hover:bg-border',
            isDragging ? 'cursor-grabbing' : 'cursor-grab',
          )}
        >
          <GripVertical className="h-5 w-5" />
        </button>
      </div>

      {group.orders.map((order, index) => (
        <div
          key={order._id}
          className={cn(
            'flex flex-col gap-2',
            isMerged && 'rounded-(--radius) border border-border bg-card p-2.5',
          )}
        >
          {isMerged && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-navy">
                Pedido {index + 1} por <span className="font-bold">{order.orderWaiter}</span>
              </span>
              <span className="flex items-center gap-2 text-sm text-navy">
                {index > 0 && <NewBadge createdAt={order.createdAt} />}
                Criado: <span className="font-semibold">{formatTime(order.createdAt)}</span>
              </span>
            </div>
          )}

          {order.observation && (
            <div className="rounded-(--radius) bg-destructive px-2.5 py-1.5 text-sm font-semibold text-white">
              {order.observation}
            </div>
          )}

          <OrderItems
            order={order}
            handleDeliverProduct={handleDeliverProduct}
            handleDefrostOneProduct={handleDefrostOneProduct}
          />
        </div>
      ))}

      <Button onClick={handleOpenCheckOrderModal}>
        {isMerged ? 'Baixar pedidos' : 'Baixar pedido'}
      </Button>
    </div>
  );
};
