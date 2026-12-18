import { useConfirmation } from '@/lib/confirmation';
import { useState } from 'react';
import toast from 'react-hot-toast';
import {
  foodApi,
  type FoodCategoryInput,
  type FoodCategoryRecord,
} from '../api/foodApi';
import { useFoodScope } from './useFoodScope';

export function useFoodCategories() {
  const confirm = useConfirmation();
  const { scope, ready, allows } = useFoodScope();
  const [activeOnly, setActiveOnly] = useState<boolean | undefined>(undefined);
  // const query = foodApi.useFoodCategoriesQuery(scope, { skip: !ready });
  //filter

const [name, setName] = useState<string | undefined>();
const [menuItemCountSort, setMenuItemCountSort] = useState<
  'asc' | 'desc' | undefined
>();
const [sortOrderSort, setSortOrderSort] = useState<
  'asc' | 'desc' | undefined
>();
const query = foodApi.useFoodCategoriesQuery(
  {
    ...scope,
    activeOnly,
    name,
    menuItemCountSort,
    sortOrderSort,
  },
  { skip: !ready },
);
  const categories = query.currentData ?? [];
  const [save, saving] = foodApi.useSaveFoodCategoryMutation();
  const [remove, deleting] = foodApi.useDeleteFoodCategoryMutation();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] =
    useState<FoodCategoryRecord | null>(null);
  const busy = saving.isLoading || deleting.isLoading;



  const closeModal = () => {
    setModalOpen(false);
    setEditingCategory(null);
  };

  const saveCategory = async (data: FoodCategoryInput) => {
    if (!ready || busy) return;
    try {
      const saved = await save({
        scope,
        id: editingCategory?.id,
        data,
      }).unwrap();
      toast.success(
        editingCategory ? `Updated "${saved.name}"` : `Created "${saved.name}"`,
      );
      closeModal();
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not save category',
      );
    }
  };

  const removeCategory = async (category: FoodCategoryRecord) => {
    if (!ready || busy) return;
    if (category.menuItemCount) {
      toast.error(
        'Move or remove this category’s menu items before deleting it',
      );
      return;
    }
    if (!(await confirm({
      title: 'Delete category',
      message: `Delete category "${category.name}"?`,
      confirmLabel: 'Delete category',
      danger: true,
    }))) return;
    try {
      await remove({ scope, id: category.id }).unwrap();
      toast.success(`Deleted "${category.name}"`);
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not delete category',
      );
    }
  };

  const toggleActive = async (id: string) => {
    const category = categories.find((item) => item.id === id);
    if (!ready || busy || !category) return;
    try {
      await save({
        scope,
        id,
        data: { isActive: !category.isActive },
      }).unwrap();
    } catch (error) {
      toast.error(
        (error as { message?: string }).message ?? 'Could not update category',
      );
    }
  };

  return {
    categories,
    activeOnly,
    setActiveOnly,
    modalOpen,
    editingCategory,
    busy,
    closeModal,
    saveCategory,
    removeCategory,
    //filter
   // Filters
name,
setName,
menuItemCountSort,
setMenuItemCountSort,
sortOrderSort,
setSortOrderSort,
    toggleActive,
    loading: query.isFetching && !query.currentData,
    failed: query.isError,
    canCreate: ready && allows('create', 'FoodCategory'),
    canUpdate: ready && allows('update', 'FoodCategory'),
    canDelete: ready && allows('delete', 'FoodCategory'),
    openCreate() {
      setEditingCategory(null);
      setModalOpen(true);
    },
    openEdit(category: FoodCategoryRecord) {
      setEditingCategory(category);
      setModalOpen(true);
    },
  };
}
