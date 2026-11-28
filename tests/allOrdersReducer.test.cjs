const assert = require('node:assert/strict');
const test = require('node:test');
const loadTypeScript = require('./loadTypeScript.cjs');

const { allOrdersReducer } = loadTypeScript('src/pages-components/Kitchen/reducers/allOrdersReducer.ts');

const order = (revision, delivered) => ({
  _id: 'o1',
  revision,
  products: [{ _id: 'p1', name: 'Isca', amount: 2, deliveredAmount: delivered }],
});

const update = (state, incoming) =>
  allOrdersReducer(state, { type: 'UPDATE-ONE-PRODUCT', payload: { order: incoming } });

test('resposta mais nova substitui o pedido na tela', () => {
  const next = update({ value: [order(1, 1)] }, order(2, 2));
  assert.equal(next.value[0].products[0].deliveredAmount, 2);
});

test('resposta atrasada, com revisão menor, é ignorada', () => {
  const next = update({ value: [order(3, 2)] }, order(2, 1));
  assert.equal(next.value[0].products[0].deliveredAmount, 2);
});

test('mesma revisão é aceita (ex.: pedido alterado por rota antiga)', () => {
  const next = update({ value: [order(2, 1)] }, order(2, 2));
  assert.equal(next.value[0].products[0].deliveredAmount, 2);
});

test('pedido sem revisão (antigo) é aceito normalmente', () => {
  const next = update({ value: [order(undefined, 0)] }, order(undefined, 1));
  assert.equal(next.value[0].products[0].deliveredAmount, 1);
});
