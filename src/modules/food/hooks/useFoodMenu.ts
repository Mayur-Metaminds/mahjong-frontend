import { useConfirmation } from '@/lib/confirmation';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { foodApi, type FoodMenuInput } from '../api/foodApi';
import { toFoodMenuItem, type FoodMenuItem } from '@/utils/data/food/foodData';
import { useFoodScope } from './useFoodScope';

export function useFoodMenu() {
  const confirm = useConfirmation();
  const { scope, ready, allows } = useFoodScope();
    const [categoryFilter, setCategoryFilter] = useState('all');

   //for filter
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [dietaryFilter, setDietaryFilter] = useState('all');

const [amountSort, setAmountSort] = useState<'asc' | 'desc' | 'all'>('all');
  // const catalog = foodApi.useFoodMenuQuery(scope, { skip: !ready });
  //filter
  const catalog = foodApi.useFoodMenuQuery(
  {
    ...scope,
    ...(categoryFilter !== 'all'
      ? { categoryId: categoryFilter }
      : {}),
    ...(availabilityFilter !== 'all'
      ? { isAvailable: availabilityFilter === 'available' }
      : {}),
    ...(amountSort !== 'all' ? { amountSort } : {}),
    ...(dietaryFilter !== 'all' ? { dietaryTag: dietaryFilter } : {}),

  },
  { skip: !ready },
);

  const categoryQuery = foodApi.useFoodCategoriesQuery(scope, { skip: !ready });
  const categories = categoryQuery.currentData ?? [];
  const menuItems = (catalog.currentData ?? []).map(toFoodMenuItem);
  const [save, saving] = foodApi.useSaveFoodMenuItemMutation();
  const [remove, deleting] = foodApi.useDeleteFoodMenuItemMutation();
  const busy = saving.isLoading || deleting.isLoading;
  const canUpdate = ready && allows('update', 'FoodMenuItem');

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
      !(await confirm({
        title: 'Delete menu item',
        message: `Delete "${item.name}" from the menu?`,
        confirmLabel: 'Delete item',
        danger: true,
      }))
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
const exportMenuCsv = () => {
  const rows =
    categoryFilter === 'all'
      ? menuItems
      : menuItems.filter((item) => item.categoryId === categoryFilter);

  if (!rows.length) {
    toast.error('No menu items to export');
    return;
  }

  const headers = [
    'Item Name',
    'Description',
    'Category',
    'Price (INR)',
    'Availability',
    'Category Status',
    'Dietary Classification',
  ];

  const escapeCsv = (value: unknown) =>
    `"${String(value ?? '').replace(/"/g, '""')}"`;

  const csvRows = rows.map((item) => [
    item.name,
    item.description,
    item.category,
    item.amountInr,
    item.isAvailable ? 'Available' : 'Out of Stock',
    item.categoryActive ? 'Active' : 'Hidden',
    item.dietaryTags.join(', '),
  ]);

  const csv = [
    headers.map(escapeCsv).join(','),
    ...csvRows.map((row) => row.map(escapeCsv).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csv], {
    type: 'text/csv;charset=utf-8;',
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');

  link.href = url;
  link.download = `food-menu-${new Date().toISOString().slice(0, 10)}.csv`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
  toast.success('Menu exported successfully');
};
  return {
    categories,
    menuItems,
    // categoryFilter,
    // setCategoryFilter,
    modalOpen,
    editingItem,
    busy,
    // visibleItems:
    //   categoryFilter === 'All'
    //     ? menuItems
    //     : menuItems.filter((item) => item.categoryId === categoryFilter),
    //filter
    visibleItems: menuItems,
//     visibleItems: menuItems.filter((item) =>
//   dietaryFilter === 'all'
//     ? true
//     : item.dietaryTags?.includes(dietaryFilter),
// ),
categoryFilter,
setCategoryFilter,
dietaryFilter,
setDietaryFilter,
availabilityFilter,
setAvailabilityFilter,
amountSort,
setAmountSort,
    loading: catalog.isFetching && !catalog.currentData,
    failed: catalog.isError || categoryQuery.isError,
    canCreate: ready && allows('create', 'FoodMenuItem'),
    canUpdate,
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
    async updateItemTax(id: string, taxRuleId: string | null) {
      if (!canUpdate || busy) return;
      try {
        await save({ scope, id, data: { taxRuleId } }).unwrap();
        toast.success('Menu item tax rule updated');
      } catch (error) {
        toast.error(
          (error as { message?: string }).message ?? 'Could not update menu item tax',
        );
      }
    },
    toggleAvailability,
    exportMenuCsv,
  };
}
