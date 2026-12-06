const assert = require('node:assert/strict');
const test = require('node:test');
const loadTypeScript = require('./loadTypeScript.cjs');

// Os valores vêm de outro contexto do vm: compara só a estrutura.
const eq = (actual, expected) => assert.deepEqual(JSON.parse(JSON.stringify(actual)), expected);

const {
  GROUP_WINDOW_MS,
  deliveredOf,
  groupOrders,
  moveGroup,
  flattenGroups,
  mergeServerOrder,
  missingItems,
} = loadTypeScript('src/pages-components/Kitchen/utils/kitchenOrders.ts');

const min = (n) => n * 60 * 1000;
const base = Date.parse('2026-11-28T19:00:00.000-03:00');
const at = (ms) => new Date(ms).toISOString();

const order = (id, commandId, offsetMs, extra = {}) => ({
  _id: id,
  commandId,
  table: `Mesa ${commandId}`,
  createdAt: at(base + offsetMs),
  orderCategory: 'kitchen',
  products: [],
  ...extra,
});

const ids = (groups) => groups.map((g) => g.orders.map((o) => o._id));

test('janela de agrupamento é de 30 minutos', () => {
  assert.equal(GROUP_WINDOW_MS, min(30));
});

test('dois pedidos da mesma comanda em sequência viram um card', () => {
  const groups = groupOrders([order('a', 'c1', 0), order('b', 'c1', min(3))]);
  eq(ids(groups), [['a', 'b']]);
  assert.equal(groups[0].id, 'a');
});

test('pedido de 45 minutos depois abre um card novo', () => {
  const groups = groupOrders([order('a', 'c1', 0), order('b', 'c1', min(45))]);
  eq(ids(groups), [['a'], ['b']]);
});

test('a janela conta a partir do último pedido do grupo (encadeada)', () => {
  const groups = groupOrders([
    order('a', 'c1', 0),
    order('b', 'c1', min(25)),
    order('c', 'c1', min(50)),
  ]);
  eq(ids(groups), [['a', 'b', 'c']]);
});

test('exatamente 30 minutos ainda junta, 30 minutos e 1 ms não', () => {
  eq(ids(groupOrders([order('a', 'c1', 0), order('b', 'c1', min(30))])), [['a', 'b']]);
  eq(ids(groupOrders([order('a', 'c1', 0), order('b', 'c1', min(30) + 1)])), [['a'], ['b']]);
});

test('comandas diferentes nunca se juntam, mesmo seguidas', () => {
  const groups = groupOrders([order('a', 'c1', 0), order('b', 'c2', min(1))]);
  eq(ids(groups), [['a'], ['b']]);
});

test('pedido da mesma comanda separado na fila por outra comanda ainda junta', () => {
  const groups = groupOrders([order('a', 'c1', 0), order('x', 'c2', min(1)), order('b', 'c1', min(2))]);
  eq(ids(groups), [['a', 'b'], ['x']]);
});

test('o card fica na posição do primeiro pedido dele na fila', () => {
  // fila: x, b (c1, mais novo), a (c1, mais antigo)
  const groups = groupOrders([order('x', 'c2', 0), order('b', 'c1', min(3)), order('a', 'c1', min(1))]);
  eq(ids(groups), [['x'], ['a', 'b']]);
  assert.equal(groups[1].id, 'b');
});

test('dentro do card os pedidos ficam do mais antigo para o mais novo', () => {
  const groups = groupOrders([order('b', 'c1', min(3)), order('a', 'c1', min(1))]);
  eq(ids(groups), [['a', 'b']]);
});

test('pedido novo que entra no fim da fila não muda a posição do card', () => {
  const before = groupOrders([order('a', 'c1', 0), order('x', 'c2', min(1))]);
  const after = groupOrders([order('a', 'c1', 0), order('x', 'c2', min(1)), order('b', 'c1', min(2))]);
  eq(ids(before), [['a'], ['x']]);
  eq(ids(after), [['a', 'b'], ['x']]);
  assert.equal(after[0].id, 'a');
});

test('pedido sem data não é juntado a nada', () => {
  const noDate = { ...order('b', 'c1', 0), createdAt: undefined };
  const groups = groupOrders([order('a', 'c1', 0), noDate]);
  eq(ids(groups), [['a'], ['b']]);
});

test('pedido sem commandId fica sozinho', () => {
  const groups = groupOrders([order('a', undefined, 0), order('b', undefined, min(1))]);
  eq(ids(groups), [['a'], ['b']]);
});

test('iFood (uma comanda por pedido) nunca junta', () => {
  const groups = groupOrders([
    order('i1', 'cmd-ifood-1', 0, { table: 'iFood #1 - Ana' }),
    order('i2', 'cmd-ifood-2', min(1), { table: 'iFood #2 - Bia' }),
  ]);
  eq(ids(groups), [['i1'], ['i2']]);
});

test('lista vazia não gera grupos', () => {
  eq(groupOrders([]), []);
});

test('moveGroup move um card para o lugar de outro', () => {
  const groups = groupOrders([order('a', 'c1', 0), order('b', 'c2', 0), order('c', 'c3', 0)]);
  eq(ids(moveGroup(groups, 'a', 'c')), [['b'], ['c'], ['a']]);
  eq(ids(moveGroup(groups, 'c', 'a')), [['c'], ['a'], ['b']]);
});

test('moveGroup com id desconhecido ou igual não muda nada', () => {
  const groups = groupOrders([order('a', 'c1', 0), order('b', 'c2', 0)]);
  assert.equal(moveGroup(groups, 'a', 'zzz'), groups);
  assert.equal(moveGroup(groups, 'a', 'a'), groups);
});

test('flattenGroups mantém os pedidos de cada card juntos', () => {
  const groups = groupOrders([order('a', 'c1', 0), order('x', 'c2', min(1)), order('b', 'c1', min(2))]);
  eq(flattenGroups(groups), ['a', 'b', 'x']);
});

test('mergeServerOrder: servidor manda, o que só existe aqui vai para o fim', () => {
  eq(mergeServerOrder(['c', 'a', 'b'], ['a', 'b', 'c', 'd']), ['c', 'a', 'b', 'd']);
});

test('mergeServerOrder ignora ids que não existem mais aqui', () => {
  eq(mergeServerOrder(['z', 'b', 'a'], ['a', 'b']), ['b', 'a']);
});

test('deliveredOf segue a mesma regra do backend', () => {
  assert.equal(deliveredOf({ amount: 2 }), 0);
  assert.equal(deliveredOf({ amount: 3, isMade: true }), 3);
  assert.equal(deliveredOf({ amount: 3, deliveredAmount: 1, isMade: false }), 1);
  assert.equal(deliveredOf({ amount: 2, deliveredAmount: 9 }), 2);
});

test('missingItems lista o que falta entregar em cada pedido do card', () => {
  const orders = [
    order('a', 'c1', 0, {
      products: [
        { _id: 'p1', name: 'Isca', amount: 2, deliveredAmount: 1, isMade: false },
        { _id: 'p2', name: 'Coca', amount: 1, isMade: true },
      ],
    }),
    order('b', 'c1', min(2), { products: [{ _id: 'p3', name: 'Porção', amount: 1, isMade: false }] }),
  ];
  eq(missingItems(orders), [
    { orderId: 'a', name: 'Isca', missing: 1 },
    { orderId: 'b', name: 'Porção', missing: 1 },
  ]);
});

test('missingItems não trava pedido de bar nem item com isMade ausente (pedido antigo)', () => {
  const orders = [
    order('a', 'c1', 0, { orderCategory: 'bar', products: [{ _id: 'p', name: 'Cerveja', amount: 1, isMade: false }] }),
    order('b', 'c1', 0, { products: [{ _id: 'q', name: 'Isca', amount: 1 }] }),
  ];
  eq(missingItems(orders), []);
});

test('pedido todo entregue pode ser baixado', () => {
  const orders = [order('a', 'c1', 0, { products: [{ _id: 'p', name: 'Isca', amount: 2, deliveredAmount: 2, isMade: true }] })];
  eq(missingItems(orders), []);
});

const { isDrinkProduct, splitProducts, pendingDrinkOrders, summarizeDrinks } = loadTypeScript(
  'src/pages-components/Kitchen/utils/kitchenOrders.ts',
);

const item = (name, category, amount = 1, extra = {}) => ({ _id: name, name, category, amount, ...extra });

test('bebida da cozinha é reconhecida pela categoria', () => {
  assert.equal(isDrinkProduct(item('Suco', 'Bebidas-Cozinha')), true);
  assert.equal(isDrinkProduct(item('Tilápia', 'Pratos')), false);
  assert.equal(isDrinkProduct({ _id: 'x', name: 'Antigo', amount: 1 }), false);
});

test('splitProducts separa pratos e bebidas', () => {
  const { dishes, drinks } = splitProducts([
    item('Tilápia', 'Pratos'),
    item('Suco', 'Bebidas-Cozinha'),
    item('Batata', 'Porções'),
  ]);
  eq(dishes.map((p) => p.name), ['Tilápia', 'Batata']);
  eq(drinks.map((p) => p.name), ['Suco']);
});

test('faixa de bebidas só pega pedido isDrink pendente, do mais antigo ao mais novo', () => {
  const orders = [
    order('d2', 'c2', min(5), { isDrink: true }),
    order('prato', 'c1', 0),
    order('d1', 'c1', min(1), { isDrink: true }),
    order('feito', 'c3', 0, { isDrink: true, isMade: true }),
    order('bar', 'c4', 0, { isDrink: true, orderCategory: 'bar' }),
  ];
  eq(pendingDrinkOrders(orders).map((o) => o._id), ['d1', 'd2']);
});

test('summarizeDrinks soma o que falta de cada bebida entre as mesas', () => {
  const orders = [
    order('a', 'c1', 0, { isDrink: true, products: [item('Caipirinha', 'Bebidas-Cozinha', 2)] }),
    order('b', 'c2', 0, {
      isDrink: true,
      products: [item('Caipirinha', 'Bebidas-Cozinha', 3, { deliveredAmount: 1 }), item('Suco de laranja', 'Bebidas-Cozinha', 1)],
    }),
  ];
  eq(summarizeDrinks(orders), [
    { name: 'Caipirinha', amount: 4 },
    { name: 'Suco de laranja', amount: 1 },
  ]);
});
