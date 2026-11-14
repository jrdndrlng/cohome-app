import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { supabase } from '../lib/supabase';

type InventoryItem = {
  id: string;
  household_id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  low_stock_threshold: number;
  notes: string | null;
  created_at: string;
  updated_at: string;
};

type ShoppingItem = {
  id: string;
  household_id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  is_purchased: boolean;
  created_at: string;
  purchased_at: string | null;
  purchased_by: string | null;
  purchased_by_name: string | null;
};

type PurchaseHistoryItem = {
  id: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  purchased_at: string;
  purchased_by_name: string | null;
};

const CATEGORIES = [
  'Kitchen',
  'Pantry',
  'Bathroom',
  'Cleaning',
  'Laundry',
  'Other',
];

const BLUE = '#2563EB';

export default function InventoryScreen({
  householdId,
}: {
  householdId: string | null;
}) {
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [shoppingList, setShoppingList] = useState<ShoppingItem[]>([]);
  const [purchaseHistory, setPurchaseHistory] = useState<PurchaseHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingShopping, setSavingShopping] = useState(false);
  const [message, setMessage] = useState('');

  const [itemName, setItemName] = useState('');
  const [itemCategory, setItemCategory] = useState('Other');
  const [itemQuantity, setItemQuantity] = useState('1');
  const [itemUnit, setItemUnit] = useState('each');
  const [itemThreshold, setItemThreshold] = useState('1');
  const [itemNotes, setItemNotes] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);

  const [shoppingName, setShoppingName] = useState('');
  const [shoppingCategory, setShoppingCategory] = useState('Other');
  const [shoppingQuantity, setShoppingQuantity] = useState('1');
  const [shoppingUnit, setShoppingUnit] = useState('each');

  const [filter, setFilter] = useState('All');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmShoppingDeleteId, setConfirmShoppingDeleteId] =
    useState<string | null>(null);

  async function loadData(showLoading = true) {
    if (!householdId) {
      setInventory([]);
      setShoppingList([]);
      setPurchaseHistory([]);
      setLoading(false);
      return;
    }

    if (showLoading) {
      setLoading(true);
      setMessage('');
    }

    const [inventoryResult, shoppingResult, historyResult] = await Promise.all([
      supabase
        .from('household_inventory')
        .select(
          'id, household_id, name, category, quantity, unit, low_stock_threshold, notes, created_at, updated_at'
        )
        .eq('household_id', householdId)
        .order('category', { ascending: true })
        .order('name', { ascending: true }),
      supabase
        .from('household_shopping_list')
        .select(
          'id, household_id, name, category, quantity, unit, is_purchased, created_at, purchased_at, purchased_by, purchased_by_name'
        )
        .eq('household_id', householdId)
        .order('is_purchased', { ascending: true })
        .order('created_at', { ascending: false }),
      supabase
        .from('household_inventory_purchase_history')
        .select(
          'id, name, category, quantity, unit, purchased_at, purchased_by_name'
        )
        .eq('household_id', householdId)
        .order('purchased_at', { ascending: false })
        .limit(50),
    ]);

    const error =
      inventoryResult.error ||
      shoppingResult.error ||
      historyResult.error;

    if (error) {
      setMessage(error.message);
    } else {
      setInventory((inventoryResult.data ?? []) as InventoryItem[]);
      setShoppingList((shoppingResult.data ?? []) as ShoppingItem[]);
      setPurchaseHistory((historyResult.data ?? []) as PurchaseHistoryItem[]);
    }

    if (showLoading) {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadData();
  }, [householdId]);

  useEffect(() => {
    if (!householdId) return;

    const channel = supabase
      .channel(`inventory-household-${householdId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'household_shopping_list',
          filter: `household_id=eq.${householdId}`,
        },
        () => {
          void loadData(false);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'household_inventory_purchase_history',
          filter: `household_id=eq.${householdId}`,
        },
        () => {
          void loadData(false);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'household_inventory',
          filter: `household_id=eq.${householdId}`,
        },
        () => {
          void loadData(false);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [householdId]);

  const lowStockItems = useMemo(
    () =>
      inventory.filter(
        (item) => Number(item.quantity) <= Number(item.low_stock_threshold)
      ),
    [inventory]
  );

  const filteredInventory = useMemo(
    () =>
      filter === 'All'
        ? inventory
        : inventory.filter((item) => item.category === filter),
    [inventory, filter]
  );

  const pendingShopping = shoppingList.filter((item) => !item.is_purchased);
  const purchasedShopping = shoppingList.filter((item) => item.is_purchased);

  function resetItemForm() {
    setItemName('');
    setItemCategory('Other');
    setItemQuantity('1');
    setItemUnit('each');
    setItemThreshold('1');
    setItemNotes('');
    setEditingId(null);
  }

  function editItem(item: InventoryItem) {
    setEditingId(item.id);
    setItemName(item.name);
    setItemCategory(item.category);
    setItemQuantity(String(item.quantity));
    setItemUnit(item.unit);
    setItemThreshold(String(item.low_stock_threshold));
    setItemNotes(item.notes ?? '');
    setMessage('');
  }

  async function saveInventoryItem() {
    if (!householdId || !itemName.trim()) {
      setMessage('Please enter an item name.');
      return;
    }

    const quantity = Number(itemQuantity);
    const threshold = Number(itemThreshold);

    if (
      !itemQuantity.trim() ||
      !Number.isFinite(quantity) ||
      quantity < 0
    ) {
      setMessage('Enter a valid quantity of zero or more.');
      return;
    }

    if (
      !itemThreshold.trim() ||
      !Number.isFinite(threshold) ||
      threshold < 0
    ) {
      setMessage('Enter a valid low-stock threshold.');
      return;
    }

    if (!itemUnit.trim()) {
      setMessage('Please enter a unit, such as each, bottles, or boxes.');
      return;
    }

    setSaving(true);
    setMessage('');

    const values = {
      name: itemName.trim(),
      category: itemCategory,
      quantity,
      unit: itemUnit.trim(),
      low_stock_threshold: threshold,
      notes: itemNotes.trim() || null,
      updated_at: new Date().toISOString(),
    };

    const result = editingId
      ? await supabase
          .from('household_inventory')
          .update(values)
          .eq('id', editingId)
          .eq('household_id', householdId)
      : await supabase.from('household_inventory').insert({
          household_id: householdId,
          ...values,
        });

    if (result.error) {
      setMessage(result.error.message);
    } else {
      resetItemForm();
      await loadData();
      setMessage(editingId ? 'Inventory item updated.' : 'Inventory item added.');
    }

    setSaving(false);
  }

  async function adjustQuantity(item: InventoryItem, change: number) {
    if (!householdId) return;

    const nextQuantity = Math.max(0, Number(item.quantity) + change);

    const { error } = await supabase
      .from('household_inventory')
      .update({
        quantity: nextQuantity,
        updated_at: new Date().toISOString(),
      })
      .eq('id', item.id)
      .eq('household_id', householdId);

    if (error) {
      setMessage(error.message);
    } else {
      await loadData();
    }
  }

  async function deleteInventoryItem(id: string) {
    if (!householdId) return;

    const { error } = await supabase
      .from('household_inventory')
      .delete()
      .eq('id', id)
      .eq('household_id', householdId);

    if (error) {
      setMessage(error.message);
    } else {
      setConfirmDeleteId(null);
      if (editingId === id) resetItemForm();
      await loadData();
      setMessage('Inventory item removed.');
    }
  }

  async function addShoppingItem() {
    if (!householdId || !shoppingName.trim()) {
      setMessage('Please enter a shopping list item.');
      return;
    }

    const quantity = Number(shoppingQuantity);

    if (
      !shoppingQuantity.trim() ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      setMessage('Enter a shopping quantity greater than zero.');
      return;
    }

    if (!shoppingUnit.trim()) {
      setMessage('Please enter a unit.');
      return;
    }

    setSavingShopping(true);
    setMessage('');

    const { error } = await supabase
      .from('household_shopping_list')
      .insert({
        household_id: householdId,
        name: shoppingName.trim(),
        category: shoppingCategory,
        quantity,
        unit: shoppingUnit.trim(),
      });

    if (error) {
      setMessage(error.message);
    } else {
      setShoppingName('');
      setShoppingCategory('Other');
      setShoppingQuantity('1');
      setShoppingUnit('each');
      await loadData();
      setMessage('Added to the shopping list.');
    }

    setSavingShopping(false);
  }

  async function addLowStockToShopping(item: InventoryItem) {
    if (!householdId) return;

    const { error } = await supabase
      .from('household_shopping_list')
      .insert({
        household_id: householdId,
        name: item.name,
        category: item.category,
        quantity: 1,
        unit: item.unit,
      });

    if (error) {
      setMessage(error.message);
    } else {
      await loadData();
      setMessage(`${item.name} added to the shopping list.`);
    }
  }

  async function togglePurchased(item: ShoppingItem) {
    if (!householdId) return;

    const nextPurchased = !item.is_purchased;

    setSavingShopping(true);
    setMessage('');

    const { error } = await supabase.rpc(
      'set_shopping_item_purchased',
      {
        p_household_id: householdId,
        p_shopping_item_id: item.id,
        p_purchased: nextPurchased,
      }
    );

    if (error) {
      setMessage(error.message);
    } else {
      await loadData();
      setMessage(
        nextPurchased
          ? `${item.quantity} ${item.unit} of ${item.name} added to inventory.`
          : `${item.name} returned to your shopping list.`
      );
    }

    setSavingShopping(false);
  }

  async function deleteShoppingItem(id: string) {
    if (!householdId) return;

    const { error } = await supabase
      .from('household_shopping_list')
      .delete()
      .eq('id', id)
      .eq('household_id', householdId);

    if (error) {
      setMessage(error.message);
    } else {
      setConfirmShoppingDeleteId(null);
      await loadData();
      setMessage('Shopping list item removed.');
    }
  }

  function categoryPicker(
    selected: string,
    onSelect: (category: string) => void
  ) {
    return (
      <View style={styles.categoryPicker}>
        {CATEGORIES.map((category) => (
          <Pressable
            key={category}
            onPress={() => onSelect(category)}
            style={[
              styles.categoryChip,
              selected === category && styles.categoryChipActive,
            ]}
          >
            <Text
              style={[
                styles.categoryChipText,
                selected === category && styles.categoryChipTextActive,
              ]}
            >
              {category}
            </Text>
          </Pressable>
        ))}
      </View>
    );
  }

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={BLUE} size="large" />
        <Text style={styles.muted}>Loading your household supplies...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {message ? (
        <View style={styles.messageBox}>
          <Text style={styles.messageText}>{message}</Text>
        </View>
      ) : null}

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryIcon}>▤</Text>
          <Text style={styles.summaryNumber}>{inventory.length}</Text>
          <Text style={styles.summaryLabel}>Tracked supplies</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryIcon}>!</Text>
          <Text style={[styles.summaryNumber, lowStockItems.length > 0 && styles.warningText]}>
            {lowStockItems.length}
          </Text>
          <Text style={styles.summaryLabel}>Running low</Text>
        </View>
        <View style={styles.summaryCard}>
          <Text style={styles.summaryIcon}>🛒</Text>
          <Text style={styles.summaryNumber}>{pendingShopping.length}</Text>
          <Text style={styles.summaryLabel}>To purchase</Text>
        </View>
      </View>

      {lowStockItems.length > 0 ? (
        <View style={styles.lowStockPanel}>
          <View style={styles.panelHeadingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.panelTitle}>Running low</Text>
              <Text style={styles.muted}>
                These supplies have reached their low-stock threshold.
              </Text>
            </View>
            <Text style={styles.warningBadge}>{lowStockItems.length}</Text>
          </View>
          {lowStockItems.map((item) => (
            <View key={item.id} style={styles.lowStockRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemName}>{item.name}</Text>
                <Text style={styles.muted}>
                  {item.quantity} {item.unit} remaining
                </Text>
              </View>
              <Pressable
                onPress={() => void addLowStockToShopping(item)}
                style={styles.smallPrimaryButton}
              >
                <Text style={styles.smallPrimaryButtonText}>Add to list</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>
          {editingId ? 'Edit supply' : 'Add a household supply'}
        </Text>
        <Text style={styles.muted}>
          Keep track of the things everyone shares around the house.
        </Text>

        <Text style={styles.fieldLabel}>Item name</Text>
        <TextInput
          value={itemName}
          onChangeText={setItemName}
          placeholder="e.g. Paper towels"
          style={styles.input}
        />

        <Text style={styles.fieldLabel}>Category</Text>
        {categoryPicker(itemCategory, setItemCategory)}

        <View style={styles.fieldRow}>
          <View style={styles.fieldHalf}>
            <Text style={styles.fieldLabel}>Current quantity</Text>
            <TextInput
              value={itemQuantity}
              onChangeText={setItemQuantity}
              keyboardType="decimal-pad"
              placeholder="1"
              style={styles.input}
            />
          </View>
          <View style={styles.fieldHalf}>
            <Text style={styles.fieldLabel}>Unit</Text>
            <TextInput
              value={itemUnit}
              onChangeText={setItemUnit}
              placeholder="each"
              style={styles.input}
            />
          </View>
        </View>

        <Text style={styles.fieldLabel}>Low-stock alert at</Text>
        <TextInput
          value={itemThreshold}
          onChangeText={setItemThreshold}
          keyboardType="decimal-pad"
          placeholder="1"
          style={styles.input}
        />

        <Text style={styles.fieldLabel}>Notes (optional)</Text>
        <TextInput
          value={itemNotes}
          onChangeText={setItemNotes}
          placeholder="Brand, storage location, or other details"
          style={[styles.input, styles.notesInput]}
          multiline
        />

        <Pressable
          onPress={() => void saveInventoryItem()}
          disabled={saving}
          style={[styles.primaryButton, saving && styles.disabled]}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryButtonText}>
              {editingId ? 'Save changes' : 'Add to inventory'}
            </Text>
          )}
        </Pressable>

        {editingId ? (
          <Pressable onPress={resetItemForm} style={styles.cancelButton}>
            <Text style={styles.cancelText}>Cancel editing</Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.panel}>
        <View style={styles.panelHeadingRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.panelTitle}>Household inventory</Text>
            <Text style={styles.muted}>
              Adjust quantities as supplies are used or restocked.
            </Text>
          </View>
          <Text style={styles.countBadge}>{inventory.length}</Text>
        </View>

        {categoryPicker(filter, setFilter)}
        <View style={styles.filterAll}>
          <Pressable
            onPress={() => setFilter('All')}
            style={[styles.categoryChip, filter === 'All' && styles.categoryChipActive]}
          >
            <Text style={[
              styles.categoryChipText,
              filter === 'All' && styles.categoryChipTextActive,
            ]}>
              All categories
            </Text>
          </Pressable>
        </View>

        {filteredInventory.length === 0 ? (
          <Text style={styles.emptyText}>
            {inventory.length === 0
              ? 'Your inventory is empty. Add your first shared household supply above.'
              : 'There are no supplies in this category yet.'}
          </Text>
        ) : (
          filteredInventory.map((item) => {
            const low =
              Number(item.quantity) <= Number(item.low_stock_threshold);

            return (
              <View key={item.id} style={styles.inventoryItem}>
                <View style={styles.itemTopRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.itemName}>{item.name}</Text>
                    <Text style={styles.muted}>
                      {item.category}
                      {item.notes ? ` · ${item.notes}` : ''}
                    </Text>
                  </View>
                  {low ? (
                    <Text style={styles.lowLabel}>LOW</Text>
                  ) : (
                    <Text style={styles.inStockLabel}>IN STOCK</Text>
                  )}
                </View>

                <View style={styles.quantityRow}>
                  <Pressable
                    onPress={() => void adjustQuantity(item, -1)}
                    disabled={Number(item.quantity) <= 0}
                    style={[
                      styles.quantityButton,
                      Number(item.quantity) <= 0 && styles.disabledLight,
                    ]}
                  >
                    <Text style={styles.quantityButtonText}>−</Text>
                  </Pressable>
                  <View style={styles.quantityDisplay}>
                    <Text style={styles.quantityNumber}>
                      {item.quantity}
                    </Text>
                    <Text style={styles.quantityUnit}>{item.unit}</Text>
                  </View>
                  <Pressable
                    onPress={() => void adjustQuantity(item, 1)}
                    style={styles.quantityButton}
                  >
                    <Text style={styles.quantityButtonText}>+</Text>
                  </Pressable>

                  <View style={{ flex: 1 }} />
                  <Pressable onPress={() => editItem(item)} style={styles.textAction}>
                    <Text style={styles.textActionLabel}>Edit</Text>
                  </Pressable>
                  <Pressable
                    onPress={() =>
                      setConfirmDeleteId(
                        confirmDeleteId === item.id ? null : item.id
                      )
                    }
                    style={styles.textAction}
                  >
                    <Text style={styles.deleteActionLabel}>
                      {confirmDeleteId === item.id ? 'Cancel' : 'Remove'}
                    </Text>
                  </Pressable>
                </View>

                {confirmDeleteId === item.id ? (
                  <View style={styles.confirmRow}>
                    <Text style={styles.confirmText}>Remove {item.name}?</Text>
                    <Pressable
                      onPress={() => void deleteInventoryItem(item.id)}
                      style={styles.confirmDeleteButton}
                    >
                      <Text style={styles.confirmDeleteText}>Confirm remove</Text>
                    </Pressable>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </View>

      <View style={styles.panel}>
        <Text style={styles.panelTitle}>Shared shopping list</Text>
        <Text style={styles.muted}>
          Keep track of what the household needs to pick up.
        </Text>

        <Text style={styles.fieldLabel}>What do you need?</Text>
        <TextInput
          value={shoppingName}
          onChangeText={setShoppingName}
          placeholder="e.g. Dish soap"
          style={styles.input}
        />

        <Text style={styles.fieldLabel}>Category</Text>
        {categoryPicker(shoppingCategory, setShoppingCategory)}

        <View style={styles.fieldRow}>
          <View style={styles.fieldHalf}>
            <Text style={styles.fieldLabel}>Quantity</Text>
            <TextInput
              value={shoppingQuantity}
              onChangeText={setShoppingQuantity}
              keyboardType="decimal-pad"
              style={styles.input}
            />
          </View>
          <View style={styles.fieldHalf}>
            <Text style={styles.fieldLabel}>Unit</Text>
            <TextInput
              value={shoppingUnit}
              onChangeText={setShoppingUnit}
              placeholder="each"
              style={styles.input}
            />
          </View>
        </View>

        <Pressable
          onPress={() => void addShoppingItem()}
          disabled={savingShopping}
          style={[styles.primaryButton, savingShopping && styles.disabled]}
        >
          {savingShopping ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryButtonText}>Add to shopping list</Text>
          )}
        </Pressable>

        <View style={styles.shoppingSection}>
          <View style={styles.panelHeadingRow}>
            <Text style={styles.subheading}>To purchase</Text>
            <Text style={styles.countBadge}>{pendingShopping.length}</Text>
          </View>

          {pendingShopping.length === 0 ? (
            <Text style={styles.emptyText}>Your shopping list is clear.</Text>
          ) : (
            pendingShopping.map((item) => (
              <View key={item.id} style={styles.shoppingItem}>
                <Pressable
                  onPress={() => void togglePurchased(item)}
                  style={styles.purchaseCheck}
                >
                  <Text style={styles.purchaseCheckText}>✓</Text>
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.muted}>
                    {item.quantity} {item.unit} · {item.category}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    setConfirmShoppingDeleteId(
                      confirmShoppingDeleteId === item.id ? null : item.id
                    )
                  }
                  style={styles.textAction}
                >
                  <Text style={styles.deleteActionLabel}>
                    {confirmShoppingDeleteId === item.id ? 'Cancel' : 'Remove'}
                  </Text>
                </Pressable>
                {confirmShoppingDeleteId === item.id ? (
                  <Pressable
                    onPress={() => void deleteShoppingItem(item.id)}
                    style={styles.confirmDeleteButton}
                  >
                    <Text style={styles.confirmDeleteText}>Confirm</Text>
                  </Pressable>
                ) : null}
              </View>
            ))
          )}
        </View>

        {purchasedShopping.length > 0 ? (
          <View style={styles.shoppingSection}>
            <Text style={styles.subheading}>Recently purchased</Text>
            {purchasedShopping.map((item) => (
              <View key={item.id} style={styles.shoppingItem}>
                <Pressable
                  onPress={() => void togglePurchased(item)}
                  style={[styles.purchaseCheck, styles.purchaseCheckDone]}
                >
                  <Text style={styles.purchaseCheckDoneText}>✓</Text>
                </Pressable>
                <View style={{ flex: 1 }}>
                  <Text style={styles.purchasedName}>{item.name}</Text>
                  <Text style={styles.muted}>
                    {item.quantity} {item.unit} · {item.category}
                  </Text>
                  <Text style={styles.purchaseDetails}>
                    Purchased by {item.purchased_by_name || 'Household member'}
                  </Text>
                  {item.purchased_at ? (
                    <Text style={styles.muted}>
                      {new Date(item.purchased_at).toLocaleString()}
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  onPress={() => void deleteShoppingItem(item.id)}
                  style={styles.textAction}
                >
                  <Text style={styles.deleteActionLabel}>Remove</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        <View style={styles.shoppingSection}>
          <View style={styles.panelHeadingRow}>
            <Text style={styles.subheading}>Purchase history</Text>
            <Text style={styles.countBadge}>{purchaseHistory.length}</Text>
          </View>

          {purchaseHistory.length === 0 ? (
            <Text style={styles.emptyText}>
              Completed purchases will appear here.
            </Text>
          ) : (
            purchaseHistory.map((item) => (
              <View key={item.id} style={styles.historyItem}>
                <View style={styles.historyIcon}>
                  <Text style={styles.historyIconText}>✓</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.muted}>
                    {item.quantity} {item.unit} · {item.category}
                  </Text>
                  <Text style={styles.purchaseDetails}>
                    Purchased by {item.purchased_by_name || 'Household member'}
                  </Text>
                  <Text style={styles.muted}>
                    {new Date(item.purchased_at).toLocaleString()}
                  </Text>
                </View>
              </View>
            ))
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
    paddingBottom: 28,
  },
  loading: {
    alignItems: 'center',
    padding: 40,
    gap: 12,
  },
  muted: {
    color: '#64748B',
    fontSize: 12,
    lineHeight: 18,
  },
  messageBox: {
    backgroundColor: '#EFF6FF',
    borderColor: '#BFDBFE',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  messageText: {
    color: '#1E40AF',
    fontSize: 13,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    minWidth: 0,
    backgroundColor: '#F3F8FF',
    borderColor: '#DBEAFE',
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
  },
  summaryIcon: {
    color: BLUE,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 5,
  },
  summaryNumber: {
    color: '#172554',
    fontSize: 23,
    fontWeight: '800',
  },
  summaryLabel: {
    color: '#64748B',
    fontSize: 10,
    marginTop: 3,
  },
  warningText: {
    color: '#B45309',
  },
  lowStockPanel: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  panel: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  panelHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  panelTitle: {
    color: '#172554',
    fontSize: 17,
    fontWeight: '800',
  },
  subheading: {
    color: '#172554',
    fontSize: 14,
    fontWeight: '800',
  },
  warningBadge: {
    overflow: 'hidden',
    borderRadius: 20,
    backgroundColor: '#FDE68A',
    color: '#92400E',
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  countBadge: {
    overflow: 'hidden',
    borderRadius: 20,
    backgroundColor: '#DBEAFE',
    color: '#1D4ED8',
    fontSize: 12,
    fontWeight: '800',
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  lowStockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderTopColor: '#FDE68A',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  smallPrimaryButton: {
    backgroundColor: BLUE,
    borderRadius: 9,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  smallPrimaryButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  fieldLabel: {
    color: '#334155',
    fontSize: 12,
    fontWeight: '700',
    marginTop: 5,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    color: '#0F172A',
    fontSize: 14,
  },
  notesInput: {
    minHeight: 70,
    textAlignVertical: 'top',
  },
  fieldRow: {
    flexDirection: 'row',
    gap: 10,
  },
  fieldHalf: {
    flex: 1,
    gap: 7,
  },
  categoryPicker: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  categoryChip: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  categoryChipActive: {
    borderColor: '#93C5FD',
    backgroundColor: '#DBEAFE',
  },
  categoryChipText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '600',
  },
  categoryChipTextActive: {
    color: '#1D4ED8',
  },
  filterAll: {
    alignItems: 'flex-start',
  },
  primaryButton: {
    backgroundColor: BLUE,
    borderRadius: 11,
    padding: 13,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 46,
    marginTop: 5,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  disabled: {
    opacity: 0.6,
  },
  disabledLight: {
    opacity: 0.35,
  },
  cancelButton: {
    alignItems: 'center',
    padding: 8,
  },
  cancelText: {
    color: '#475569',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyText: {
    color: '#64748B',
    fontSize: 13,
    lineHeight: 20,
    paddingVertical: 10,
  },
  inventoryItem: {
    borderTopColor: '#E2E8F0',
    borderTopWidth: 1,
    paddingTop: 13,
    paddingBottom: 5,
    gap: 10,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  itemName: {
    color: '#1E293B',
    fontSize: 14,
    fontWeight: '700',
  },
  lowLabel: {
    color: '#B45309',
    backgroundColor: '#FEF3C7',
    overflow: 'hidden',
    borderRadius: 6,
    fontSize: 9,
    fontWeight: '800',
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  inStockLabel: {
    color: '#1D4ED8',
    backgroundColor: '#DBEAFE',
    overflow: 'hidden',
    borderRadius: 6,
    fontSize: 9,
    fontWeight: '800',
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  quantityButton: {
    width: 31,
    height: 31,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: '#DBEAFE',
  },
  quantityButtonText: {
    color: '#1D4ED8',
    fontSize: 20,
    fontWeight: '700',
  },
  quantityDisplay: {
    alignItems: 'center',
    minWidth: 52,
  },
  quantityNumber: {
    color: '#172554',
    fontSize: 16,
    fontWeight: '800',
  },
  quantityUnit: {
    color: '#64748B',
    fontSize: 9,
  },
  textAction: {
    paddingHorizontal: 5,
    paddingVertical: 7,
  },
  textActionLabel: {
    color: BLUE,
    fontSize: 11,
    fontWeight: '700',
  },
  deleteActionLabel: {
    color: '#B91C1C',
    fontSize: 11,
    fontWeight: '700',
  },
  confirmRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#FEF2F2',
    borderRadius: 9,
    padding: 10,
  },
  confirmText: {
    color: '#991B1B',
    fontSize: 12,
    flex: 1,
  },
  confirmDeleteButton: {
    backgroundColor: '#B91C1C',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  confirmDeleteText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  shoppingSection: {
    borderTopColor: '#E2E8F0',
    borderTopWidth: 1,
    paddingTop: 13,
    marginTop: 8,
    gap: 10,
  },
  shoppingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopColor: '#F1F5F9',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  purchaseCheck: {
    width: 25,
    height: 25,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#93C5FD',
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  purchaseCheckText: {
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '800',
  },
  purchaseCheckDone: {
    backgroundColor: '#DBEAFE',
    borderColor: '#60A5FA',
  },
  purchaseCheckDoneText: {
    color: '#1D4ED8',
    fontSize: 14,
    fontWeight: '800',
  },
  purchasedName: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '600',
    textDecorationLine: 'line-through',
  },
  purchaseDetails: {
    color: '#2563EB',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderTopColor: '#F1F5F9',
    borderTopWidth: 1,
    paddingTop: 10,
  },
  historyIcon: {
    width: 25,
    height: 25,
    borderRadius: 8,
    backgroundColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  historyIconText: {
    color: '#1D4ED8',
    fontSize: 14,
    fontWeight: '800',
  },
});
