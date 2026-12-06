import React, { useState } from 'react';
import { Header, type AppRoute } from './components/Header';
import { IngredientModal } from './components/IngredientModal';
import { SettingsDrawer } from './components/SettingsDrawer';
import { Toast } from './components/Toast';
import type { InventoryItem, KitchenZoneId } from './domain/models';
import { KitchenView } from './pages/KitchenView';
import { ReceiptImportView } from './pages/ReceiptImportView';
import { RecipeDetailView } from './pages/RecipeDetailView';
import { RecipesView } from './pages/RecipesView';
import { ShoppingView } from './pages/ShoppingView';
import { ZoneDetailView } from './pages/ZoneDetailView';
import { KitchenProvider, useKitchen } from './store/KitchenContext';

const AppShell: React.FC = () => {
  const { state, dispatch } = useKitchen();
  const [route, setRoute] = useState<AppRoute>({ name: 'kitchen' });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalZone, setModalZone] = useState<KitchenZoneId>('fridge');
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);

  const openQuickAdd = (zone: KitchenZoneId) => {
    setEditingItem(null);
    setModalZone(zone);
    setModalOpen(true);
  };

  const openEditItem = (item: InventoryItem) => {
    setEditingItem(item);
    setModalZone(item.location);
    setModalOpen(true);
  };

  const handleSaveIngredient = (item: InventoryItem, isEdit: boolean) => {
    if (isEdit) {
      dispatch({ type: 'UPDATE_ITEM', item });
    } else {
      dispatch({ type: 'ADD_ITEM', item });
    }
  };

  const unboughtCount = state.shoppingList.filter((s) => !s.checked).length;

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        route={route}
        onNavigate={setRoute}
        onOpenSettings={() => setSettingsOpen(true)}
        shoppingCount={unboughtCount}
        avatarId={state.preferences.avatarId}
      />

      {route.name === 'kitchen' && (
        <KitchenView
          onNavigate={setRoute}
          onQuickAdd={openQuickAdd}
          onEditItem={openEditItem}
        />
      )}

      {route.name === 'zone' && (
        <ZoneDetailView
          zoneId={route.zoneId}
          onBack={() => setRoute({ name: 'kitchen' })}
          onSelectZone={(z) => setRoute({ name: 'zone', zoneId: z })}
          onAdd={openQuickAdd}
          onEdit={openEditItem}
        />
      )}

      {route.name === 'recipes' && (
        <RecipesView
          onOpenRecipe={(recipeId) => setRoute({ name: 'recipe-detail', recipeId })}
        />
      )}

      {route.name === 'recipe-detail' && (
        <RecipeDetailView
          recipeId={route.recipeId}
          onBack={() => setRoute({ name: 'recipes' })}
          onGoShopping={() => setRoute({ name: 'shopping' })}
        />
      )}

      {route.name === 'shopping' && <ShoppingView />}

      {route.name === 'receipt' && (
        <ReceiptImportView onBack={() => setRoute({ name: 'kitchen' })} />
      )}

      <IngredientModal
        open={modalOpen}
        defaultZone={modalZone}
        editingItem={editingItem}
        onClose={() => setModalOpen(false)}
        onSave={handleSaveIngredient}
      />

      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <Toast />
    </div>
  );
};

export function App() {
  return (
    <KitchenProvider>
      <AppShell />
    </KitchenProvider>
  );
}

export default App;
