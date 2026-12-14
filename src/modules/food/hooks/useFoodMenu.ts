import { useState } from 'react';
import toast from 'react-hot-toast';
import { foodApi, type FoodMenuInput } from '../api/foodApi';
import { toFoodMenuItem, type FoodMenuItem } from '@/utils/data/food/foodData';
import { useFoodScope } from './useFoodScope';

export function useFoodMenu() {
  const { scope, ready, allows } = useFoodScope();
  const catalog = foodApi.useFoodMenuQuery(scope, { skip: !ready });
  const categoryQuery = foodApi.useFoodCategoriesQuery(scope, { skip: !ready });
  const categories = categoryQuery.currentData ?? [];
  const menuItems = (catalog.currentData ?? []).map(toFoodMenuItem);
  const [save, saving] = foodApi.useSaveFoodMenuItemMutation();
  const [remove, deleting] = foodApi.useDeleteFoodMenuItemMutation();
  const busy = saving.isLoading || deleting.isLoading;
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<FoodMenuItem | null>(null);

  const closeModal = () => {
    setModalOpen(false);
    setEditingItem(null);
  };

  const saveItem = async (data: FoodMenuInput) => {
    if (!ready || busy) return;
    try {
      const saved = await save({ scope, id: editingItem?.id, data }).unwrap();
      toast.success(
        editingItem
          ? `Updated "${saved.name}"`
          : `Added "${saved.name}" to menu`,
      );
      closeModal();
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not save menu item',
      );
    }
  };

  const removeItem = async (item: FoodMenuItem) => {
    if (
      !ready ||
      busy ||
      !window.confirm(`Delete "${item.name}" from the menu?`)
    )
      return;
    try {
      await remove({ scope, id: item.id }).unwrap();
      toast.success(`Deleted "${item.name}"`);
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not delete menu item',
      );
    }
  };

  const toggleAvailability = async (id: string) => {
    const item = menuItems.find((entry) => entry.id === id);
    if (!ready || busy || !item) return;
    try {
      await save({
        scope,
        id,
        data: { isAvailable: !item.isAvailable },
      }).unwrap();
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ??
          'Could not update menu availability',
      );
    }
  };

  return {
    categories,
    menuItems,
    categoryFilter,
    setCategoryFilter,
    modalOpen,
    editingItem,
    busy,
    visibleItems:
      categoryFilter === 'All'
        ? menuItems
        : menuItems.filter((item) => item.categoryId === categoryFilter),
    loading: catalog.isFetching && !catalog.currentData,
    failed: catalog.isError || categoryQuery.isError,
    canCreate: ready && allows('create', 'FoodMenuItem'),
    canUpdate: ready && allows('update', 'FoodMenuItem'),
    canDelete: ready && allows('delete', 'FoodMenuItem'),
    openCreate() {
      setEditingItem(null);
      setModalOpen(true);
    },
    openEdit(item: FoodMenuItem) {
      setEditingItem(item);
      setModalOpen(true);
    },
    closeModal,
    saveItem,
    removeItem,
    toggleAvailability,
  };
}
