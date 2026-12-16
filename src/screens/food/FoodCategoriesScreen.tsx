import { Edit2, Plus, Tag, Trash2 } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  type DataTableColumn,
  type DataTableFilter,
} from '@/components';
import { CategoryModal, useFoodCategories } from '@/modules/food';
import type { FoodCategoryRecord } from '@/utils/data/food/foodData';

export default function FoodCategoriesScreen() {
  const vm = useFoodCategories();
  const filters: DataTableFilter<FoodCategoryRecord>[] = [
  {
    key: 'name',
    label: 'Category',
    value: vm.name ?? 'all',
    options: [
      { label: 'Snacks', value: 'Snacks' },
      { label: 'Beverages', value: 'Beverages' },
      { label: 'Meals', value: 'Meals' },
      { label: 'Desserts', value: 'Desserts' },
    ],
    showInToolbar: false,
    onChange: (value) =>
      vm.setName(value === 'all' ? undefined : value),
  },
  {
    key: 'items',
    label: 'Menu Items',
    value: vm.menuItemCountSort ?? 'all',
    options: [
      { label: 'Low to High', value: 'asc' },
      { label: 'High to Low', value: 'desc' },
    ],
    showInToolbar: false,
    onChange: (value) =>
      vm.setMenuItemCountSort(
        value === 'all' ? undefined : (value as 'asc' | 'desc'),
      ),
  },
  {
    key: 'sortOrder',
    label: 'Order',
    value: vm.sortOrderSort ?? 'all',
    options: [
      { label: 'Low to High', value: 'asc' },
      { label: 'High to Low', value: 'desc' },
    ],
    showInToolbar: false,
    onChange: (value) =>
      vm.setSortOrderSort(
        value === 'all' ? undefined : (value as 'asc' | 'desc'),
      ),
  },
  {
    key: 'status',
    label: 'Menu Visibility',
    value:
      vm.activeOnly === undefined
        ? 'all'
        : vm.activeOnly
          ? 'active'
          : 'hidden',
    options: [
      { label: 'Active', value: 'active' },
      { label: 'Hidden', value: 'hidden' },
    ],
    showInToolbar: false,
    onChange: (value) =>
      vm.setActiveOnly(
        value === 'all' ? undefined : value === 'active',
      ),
  },
];

  const columns: DataTableColumn<FoodCategoryRecord>[] = [
    {
      key: 'name',
      header: 'Category',
      // sortValue: (c) => c.name,
      render: (c) => (
        <div className="flex items-start gap-2.5">
          <Tag className="mt-0.5 h-4 w-4 shrink-0 text-[var(--icon-accent)]" />
          <div>
            <p className="font-medium !text-left">{c.name}</p>
            {c.description && (
              <p className="typo-caption max-w-md">{c.description}</p>
            )}
          </div>
        </div>
      ),
    },
    {
  key: 'items',
  header: 'Menu Items',
  render: (c) => <Badge tone="neutral">{c.menuItemCount} item(s)</Badge>,
},
    {
      key: 'sortOrder',
      header: 'Order',
      // sortValue: (c) => c.sortOrder,
      render: (c) => <span className="typo-mono text-xs">{c.sortOrder}</span>,
    },
    {
      key: 'status',
      header: 'Menu Visibility',
      render: (c) => (
        <button
          type="button"
          disabled={!vm.canUpdate || vm.busy}
          onClick={() => void vm.toggleActive(c.id)}
          className="cursor-pointer"
          title="Click to toggle Active / Hidden on menu"
        >
          <Badge tone={c.isActive ? 'success' : 'neutral'}>
            {c.isActive ? 'Active' : 'Hidden'}
          </Badge>
        </button>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      sticky: 'right',
      render: (c) => (
        <div className="flex items-center justify-between mx-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={!vm.canUpdate || vm.busy}
            onClick={() => vm.openEdit(c)}
          >
            <Edit2 className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!vm.canDelete || vm.busy}
            onClick={() => void vm.removeCategory(c)}
            title="Delete category"
          >
            <Trash2 className="h-3.5 w-3.5 text-[var(--color-danger)]" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Food Categories"
        subtitle="Create and organize categories for your food & beverage menu."
        actions={
          <Button
            size="sm"
            disabled={!vm.canCreate || vm.busy}
            onClick={vm.openCreate}
          >
            <Plus className="h-3.5 w-3.5" />
            Create Category
          </Button>
        }
      />

      <DataTable
        columns={columns}
        data={vm.categories}
        filters={filters}
        emptyTitle={
          vm.loading
            ? 'Loading categories…'
            : vm.failed
              ? 'Could not load categories'
              : 'No categories found'
        }
        rowKey={(c) => c.id}
        stickyHeader
        pageSize={10}
        searchPlaceholder="Search category name..."
        searchKeys={['name', 'description']}
      />

      {vm.modalOpen && (
        <CategoryModal
          key={vm.editingCategory?.id}
          open
          busy={vm.busy}
          editingCategory={vm.editingCategory}
          nextSortOrder={vm.categories.length + 1}
          onClose={vm.closeModal}
          onSave={vm.saveCategory}
        />
      )}
    </div>
  );
}
