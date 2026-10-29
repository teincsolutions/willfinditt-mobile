import CategoryList from "@/components/category/CategoryList";
import AppView from "@/components/ui/AppView";
import { useCategory, useSubcategories } from "@/hooks/useCategories";
import { useSubcategoryLoader } from "@/hooks/useCategoryPicker";
import { useCategorySelection } from "@/hooks/useCategorySelection";
import { Category } from "@/types";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useMemo, useRef } from "react";

export default function SubCategoriesScreen() {
  // `depth` = how many picker screens are open (index counts as 1). It lets us
  // close exactly those screens once a category is chosen, whatever the nesting.
  const { parentId = "", depth: depthParam } = useLocalSearchParams() as {
    parentId: string;
    depth?: string;
  };
  const depth = Math.max(Number(depthParam) || 2, 2);
  const { data: parentCategory } = useCategory(parentId);
  const { data: categories = [], isLoading } = useSubcategories(parentId);
  const {
    selectedCategoryId,
    setSelectedCategoryId,
    setSelectedParentCategoryId,
  } = useCategorySelection();
  const { data: selectedCategory } = useCategory(selectedCategoryId || "");
  const loadSubcategories = useSubcategoryLoader();
  const busy = useRef(false);

  // A mid-level category (one that has a parent of its own) is a valid
  // selection as well as a parent, so offer it at the top of its own list.
  // Top-level categories keep their previous behaviour and only open.
  const selectThisLevel = useMemo(
    () =>
      parentCategory?.parentId
        ? { ...parentCategory, name: `Select ${parentCategory.name}` }
        : undefined,
    [parentCategory]
  );

  const choose = (categoryId: string, parentOfChoice: string | null) => {
    setSelectedCategoryId(categoryId);
    setSelectedParentCategoryId(parentOfChoice);
    router.dismiss(depth);
  };

  const handleSelect = async (cat: Category) => {
    if (busy.current) return;

    if (cat.id === parentId) {
      choose(parentId, parentCategory?.parentId ?? null);
      return;
    }

    busy.current = true;
    try {
      const children = await loadSubcategories(cat.id);
      if (children === null) return;

      if (children.length > 0) {
        router.push({
          pathname: "/ads/categories/[parentId]",
          params: { parentId: cat.id, depth: String(depth + 1) },
        });
        return;
      }

      choose(cat.id, parentId);
    } finally {
      busy.current = false;
    }
  };

  return (
    <AppView style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          title: parentCategory?.name || "Categories",
        }}
      />
      <CategoryList
        loading={isLoading}
        selected={selectedCategory!}
        selectedCategory={selectThisLevel}
        data={categories}
        onSelect={handleSelect}
      />
    </AppView>
  );
}
