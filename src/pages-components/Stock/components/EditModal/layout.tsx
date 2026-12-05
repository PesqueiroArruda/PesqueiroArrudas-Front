import { Loader2 } from 'lucide-react';

import { Modal } from 'components/Modal';
import { Button } from 'components/ui/button';
import { Input } from 'components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from 'components/ui/tabs';
import { ProductCombobox } from 'components/ProductCombobox';
import type { Product } from 'types/Product';
import { MENU_CATEGORIES } from '../../types/Product';
import type { Item } from '../../types/Item';
import { MenuImageUpload } from './components/MenuImageUpload';

interface Props {
  isEditModalOpen: boolean;
  onClose: any;
  title: any;
  itemInfos: Item;
  handleSubmit: any;
  handleChangeUnitPrice: any;
  isSubmitting: boolean;
  handleMenuImageChange: (file: File) => void;
  handleRemoveMenuImage: () => void;
  isUploadingImage: boolean;
  localPreviewUrl: string;
  stockSourceOptions: Product[];
  isStockSource: boolean;
  suggestedSourceId: string | null;
  handleChangeStockSource: (productId: string) => void;
}

const categories = [
  'Pesca',
  'Peixes',
  'Pratos',
  'Bebidas',
  'Bebidas-Cozinha',
  'Doses',
  'Sobremesas',
  'Porções',
  'Misturas Congeladas',
];

const selectClassName =
  'h-10 w-full rounded-(--radius) border border-input bg-card px-3 text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

export const EditModalLayout = ({
  isEditModalOpen,
  onClose,
  title,
  itemInfos,
  handleSubmit,
  handleChangeUnitPrice,
  isSubmitting,
  handleMenuImageChange,
  handleRemoveMenuImage,
  isUploadingImage,
  localPreviewUrl,
  stockSourceOptions,
  isStockSource,
  suggestedSourceId,
  handleChangeStockSource,
}: Props) => {
  const currentImageUrl =
    localPreviewUrl ||
    (itemInfos.menu?.imageKey
      ? `${process.env.NEXT_PUBLIC_R2_PUBLIC_BASE_URL}/${itemInfos.menu.imageKey}`
      : '');

  return (
    <Modal isOpen={isEditModalOpen} onClose={onClose} title={title}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <Tabs defaultValue="produto">
          <TabsList>
            <TabsTrigger value="produto">Produto</TabsTrigger>
            <TabsTrigger value="cardapio">Cardápio Digital</TabsTrigger>
          </TabsList>

          <TabsContent value="produto" className="flex flex-col gap-3">
            <span className="text-sm font-semibold text-navy">Nome</span>
            <Input
              placeholder="Nome"
              capitalize="words"
              value={itemInfos.name}
              onChange={(e) => itemInfos.setName(e.target.value)}
            />

            <span className="text-sm font-semibold text-navy">Categoria</span>
            <select
              value={itemInfos.category || ''}
              onChange={(e) => itemInfos.setCategory(e.target.value)}
              className={selectClassName}
            >
              {categories.map((categorie) => (
                <option key={`edit-categorie-${categorie}`}>{categorie}</option>
              ))}
            </select>

            <span className="text-sm font-semibold text-navy">
              Preço da unidade
            </span>
            <Input
              placeholder="Preço da Unidade"
              value={itemInfos.unitPrice || ''}
              onChange={(e) => handleChangeUnitPrice(e)}
            />

            <span className="text-sm font-semibold text-navy">Quantidade</span>
            <Input
              type="number"
              placeholder="Quantidade"
              value={itemInfos.amount || ''}
              onChange={(e) => itemInfos.setAmount(Number(e.target.value))}
            />

            {isStockSource ? (
              <p className="text-xs text-text-muted">
                Outros itens (como os do iFood) usam o estoque deste produto, então a quantidade vale para todos.
              </p>
            ) : (
              <>
                <span className="text-sm font-semibold text-navy">Usa o estoque de</span>
                <ProductCombobox
                  products={stockSourceOptions}
                  value={itemInfos.stockSourceId}
                  onChange={handleChangeStockSource}
                  placeholder="Estoque próprio (sem vínculo)"
                />
                {itemInfos.stockSourceId && (
                  <p className="text-xs text-text-muted">
                    {suggestedSourceId === itemInfos.stockSourceId
                      ? 'Sugerido pelo nome. Confira antes de salvar. '
                      : ''}
                    A quantidade acima é a do produto escolhido e muda para os dois.
                  </p>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="cardapio" className="flex flex-col gap-3">
            <span className="text-sm font-semibold text-navy">
              Categoria no cardápio digital
            </span>
            <select
              value={
                itemInfos.menu?.enabled ? itemInfos.menu.category || '' : ''
              }
              onChange={(e) => {
                const { value } = e.target;
                if (!value) {
                  itemInfos.setMenu((prev) => ({ ...prev, enabled: false }));
                  return;
                }
                itemInfos.setMenu((prev) => ({
                  ...prev,
                  enabled: true,
                  category: value,
                }));
              }}
              className={selectClassName}
            >
              <option value="">Não exibir no cardápio</option>
              {MENU_CATEGORIES.map((menuCategory) => (
                <option
                  key={`edit-menu-categorie-${menuCategory}`}
                  value={menuCategory}
                >
                  {menuCategory}
                </option>
              ))}
            </select>
            <p className="text-xs text-text-muted">
              A posição do item dentro da categoria é definida na tela de
              Organização do Cardápio.
            </p>

            <span className="text-sm font-semibold text-navy">
              Descrição do cardápio
            </span>
            <Input
              placeholder="Descrição pro cliente final"
              capitalize="sentence"
              value={itemInfos.menu?.description || ''}
              onChange={(e) =>
                itemInfos.setMenu((prev) => ({
                  ...prev,
                  description: e.target.value,
                }))
              }
            />

            <span className="text-sm font-semibold text-navy">
              Foto do cardápio
            </span>
            <MenuImageUpload
              imageUrl={currentImageUrl}
              isUploading={isUploadingImage}
              onFileSelected={handleMenuImageChange}
              onRemove={handleRemoveMenuImage}
            />
            <p className="text-xs text-text-muted">
              JPEG, PNG ou WebP, até 5MB.
            </p>
          </TabsContent>
        </Tabs>

        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSubmitting ? 'Atualizando' : 'Atualizar Item'}
        </Button>
      </form>
    </Modal>
  );
};
