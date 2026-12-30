import { Edit2, Plus, Trash2, UtensilsCrossed, Download } from 'lucide-react';
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  type DataTableColumn,
} from '@/components';
import { TaxRuleField } from '@/modules/taxes/TaxRuleField';
import { MenuItemModal, useFoodMenu } from '@/modules/food';
import type { FoodMenuItem } from '@/utils/data/food/foodData';

import { dietaryTagTones } from './FoodOrdersScreen';

export default function FoodMenuScreen() {
  const vm = useFoodMenu();
  const { categories } = vm;

const dietaryTagLabels: Record<string, string> = {
  VEGETARIAN: 'Vegetarian',
  CONTAINS_EGG: 'Contains egg',
  MEAT_POULTRY: 'Meat / poultry',
  JAIN_FRIENDLY: 'Jain-friendly',
};

  const columns: DataTableColumn<FoodMenuItem>[] = [
    {
      key: 'name',
      header: 'Item',
      sortValue: (i) => i.name,
      render: (i) => (
        <div className="flex items-start gap-2.5">
          <UtensilsCrossed className="mt-0.5 h-4 w-4 shrink-0 text-[var(--icon-accent)]" />
          <div>
            <p className="font-medium text-left">{i.name}</p>
            {i.description && (
              <p className="typo-caption max-w-md text-left">{i.description}</p>
            )}
          </div>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      sortValue: (i) => i.category,
      render: (i) => {
        const hidden = !i.categoryActive;
        return (
          <div className="flex items-center gap-1.5">
            <Badge tone="accent">{i.category}</Badge>
            {hidden && <Badge tone="neutral">Hidden</Badge>}
          </div>
        );
      },
    },
    {
  key: 'dietary',
  header: 'Dietary',
  render: (item) => (
    <div className="flex flex-wrap gap-1.5 justify-center">
      {item.dietaryTags.length > 0 ? (
        item.dietaryTags.map((tag) => (
          // <Badge key={tag} tone="neutral">
          <Badge key={tag} tone={dietaryTagTones[tag] ?? "neutral"}>
            {dietaryTagLabels[tag] ?? tag}
          </Badge>
        ))
      ) : (
        <span className="typo-caption">—</span>
      )}
    </div>
  ),
},
    {
      key: 'amount',
      header: 'Amount',
      sortValue: (i) => i.amountInr,
      render: (item) => (
        <span className="typo-mono font-semibold">₹{item.amountInr}</span>
      ),
    },
    {
      key: 'tax',
      header: 'Tax rule',
      className: 'min-w-44',
      render: (item) => (
        <TaxRuleField
          target="food"
          rowName={item.name}
          value={item.taxRuleId}
          categoryTaxId={categories.find(({ id }) => id === item.categoryId)?.taxRuleId}
          disabled={!vm.canUpdate || vm.busy}
          onChange={(id) => void vm.updateItemTax(item.id, id)}
        />
      ),
    },
    {
      key: 'status',
      header: 'Availability',
      render: (i) => (
        <button
          type="button"
          disabled={!vm.canUpdate || vm.busy}
          onClick={() => void vm.toggleAvailability(i.id)}
          className="cursor-pointer"
          title="Click to toggle availability"
        >
          <Badge tone={i.isAvailable ? 'success' : 'danger'}>
            {i.isAvailable ? 'Available' : 'Out of Stock'}
          </Badge>
        </button>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      sticky: 'right',
      render: (i) => (
        <div className="flex items-center justify-between px-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={!vm.canUpdate || vm.busy}
            onClick={() => vm.openEdit(i)}
          >
            <Edit2 className="h-3.5 w-3.5" />
            Edit
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={!vm.canDelete || vm.busy}
            onClick={() => void vm.removeItem(i)}
            title="Delete item"
          >
            <Trash2 className="h-3.5 w-3.5 text-[var(--color-danger)]" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {/* <PageHeader
        title="Food & Beverage Menu"
        subtitle="Create, edit, and manage menu items, descriptions, categories, and pricing."
        actions={
          <Button
            size="sm"
            disabled={!vm.canCreate || vm.busy}
            onClick={vm.openCreate}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Item
          </Button>
        }
      /> */}
      <PageHeader
  title="Food & Beverage Menu"
  subtitle="Create, edit, and manage menu items, descriptions, categories, and pricing."
  actions={
    <>
      <Button
        size="sm"
        variant="secondary"
        disabled={vm.loading || vm.busy}
        onClick={vm.exportMenuCsv}
      >
        <Download className="h-3.5 w-3.5" />
        Export CSV
      </Button>

      <Button
        size="sm"
        disabled={!vm.canCreate || vm.busy}
        onClick={vm.openCreate}
      >
        <Plus className="h-3.5 w-3.5" />
        Add Item
      </Button>
    </>
  }
/>


      {/* <Tabs
        value={vm.categoryFilter}
        onChange={vm.setCategoryFilter}
        options={[
          { id: 'All', label: 'All Items', badge: vm.menuItems.length },
          ...categories.map((c) => ({
            id: c.id,
            label: c.name,
            badge: vm.menuItems.filter((i) => i.categoryId === c.id).length,
          })),
        ]}
      /> */}

      <DataTable
        columns={columns}
        data={vm.visibleItems}
        filters={[
    {
      key: 'category',
      label: 'Category',
      value: vm.categoryFilter,
      onChange: vm.setCategoryFilter,
      options: vm.categories.map((category) => ({
        label: category.name,
        value: category.id,
      })),
      showInToolbar: false,
    },
    {
  key: 'dietary',
  label: 'Dietary Classification',
  value: vm.dietaryFilter,
  onChange: vm.setDietaryFilter,
  options: [
    { label: 'Vegetarian', value: 'VEGETARIAN' },
    { label: 'Contains egg', value: 'CONTAINS_EGG' },
    { label: 'Meat / poultry', value: 'MEAT_POULTRY' },
    { label: 'Jain-friendly', value: 'JAIN_FRIENDLY' },
  ],
  showInToolbar: false,
},
    {
      key: 'amount',
      label: 'Amount',
      value: vm.amountSort,
      onChange: (value) =>
        vm.setAmountSort(value as 'asc' | 'desc' | 'all'),
      options: [
        { label: 'Low to High', value: 'asc' },
        { label: 'High to Low', value: 'desc' },
      ],
      showInToolbar: false,
    },
    {
      key: 'status',
      label: 'Availability',
      value: vm.availabilityFilter,
      onChange: vm.setAvailabilityFilter,
      options: [
        { label: 'Available', value: 'available' },
        { label: 'Unavailable', value: 'unavailable' },
      ],
      showInToolbar: false,
    },
  ]}
        emptyTitle={
          vm.loading
            ? 'Loading menu…'
            : vm.failed
              ? 'Could not load the menu'
              : 'No menu items found'
        }
        rowKey={(i) => i.id}
        stickyHeader
        pageSize={10}
        searchPlaceholder="Search item name or description..."
        searchKeys={['name', 'description', 'category']}
      />

      {vm.modalOpen && (
        <MenuItemModal
          key={vm.editingItem?.id}
          open
          categories={categories}
          busy={vm.busy}
          editingItem={vm.editingItem}
          onClose={vm.closeModal}
          onSave={vm.saveItem}
        />
      )}
    </div>
  );
}
