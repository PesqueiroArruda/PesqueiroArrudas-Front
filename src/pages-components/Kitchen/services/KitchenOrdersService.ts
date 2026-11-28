import { serverApi } from 'services/serverApi';

interface UpdateOrderFlags {
  orderId: string;
  isMade?: boolean;
  isThawed?: boolean;
}

interface CheckOneOrder {
  orderId: string;
  isMade: boolean;
}

interface DeliverProduct {
  orderId: string;
  productId: string;
  // soma ou subtrai unidades entregues
  delta?: number;
  // marca todas as unidades como entregues
  all?: boolean;
}

interface ThawProduct {
  orderId: string;
  productId: string;
}

class KitchenOrdersService {
  async getAll() {
    const { data } = await serverApi.get('/kitchen/orders');
    return data;
  }

  async getAllMade() {
    const { data } = await serverApi.get('/kitchen/orders', {
      params: { made: true },
    });
    return data;
  }

  async checkOneOrder({ orderId, isMade }: CheckOneOrder) {
    const { data } = await serverApi.put(`/kitchen/orders/${orderId}`, {
      isMade,
    });
    return data;
  }

  // Muda só este item no servidor (sem reescrever os outros itens do pedido),
  // então duas telas mexendo no mesmo pedido não se sobrescrevem.
  async deliverProduct({ orderId, productId, delta, all }: DeliverProduct) {
    const body: Record<string, any> = {};
    if (typeof delta === 'number') body.delta = delta;
    if (all) body.all = true;

    const { data } = await serverApi.patch(
      `/kitchen/orders/${orderId}/products/${encodeURIComponent(productId)}`,
      body
    );
    return data;
  }

  async thawProduct({ orderId, productId }: ThawProduct) {
    const { data } = await serverApi.patch(
      `/kitchen/orders/${orderId}/products/${encodeURIComponent(productId)}`,
      { isThawed: true }
    );
    return data;
  }

  async updateOrderFlags({ orderId, isMade, isThawed }: UpdateOrderFlags) {
    const body: Record<string, any> = {};
    if (typeof isMade === 'boolean') body.isMade = isMade;
    if (typeof isThawed === 'boolean') body.isThawed = isThawed;

    const { data } = await serverApi.put(`/kitchen/orders/${orderId}`, body);
    return data;
  }

  // Grava a ordem da fila para todas as telas. `orderedIds` na ordem de cima
  // para baixo.
  async reorder(orderedIds: string[]) {
    const { data } = await serverApi.post('/kitchen/orders/reorder', {
      orderedIds,
    });
    return data;
  }
}

export default new KitchenOrdersService();
