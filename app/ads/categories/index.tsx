import CategoryList from "@/components/category/CategoryList";
import AppView from "@/components/ui/AppView";
import { useCategory, useParentCategories } from "@/hooks/useCategories";
import { useSubcategoryLoader } from "@/hooks/useCategoryPicker";
import { useCategorySelection } from "@/hooks/useCategorySelection";
import { useTheme } from "@/hooks/useTheme";
import { Category } from "@/types";
import { router } from "expo-router";
import { useRef } from "react";

export default function CategoriesScreen() {
  const {  colors } = useTheme();
  const { data: categories = [], isLoading } = useParentCategories();
  const {
    selectedParentCategoryId,
    setSelectedParentCategoryId,
    setSelectedCategoryId,
  } = useCategorySelection();
  const { data: selectedParentCategory } = useCategory(
    selectedParentCategoryId || ""
  );
  const loadSubcategories = useSubcategoryLoader();
  const busy = useRef(false);

  const handleSelect = async (category: Category) => {
    if (busy.current) return;
    busy.current = true;
    try {
      const children = await loadSubcategories(category.id);
      if (children === null) return;

      // A top-level category with no sub-categories is itself selectable.
      if (children.length === 0) {
        setSelectedCategoryId(category.id);
        setSelectedParentCategoryId(null);
        router.dismiss(1);
        return;
      }

      router.push({
        pathname: "/ads/categories/[parentId]",
        params: { parentId: category.id, depth: "2" },
      });
    } finally {
      busy.current = false;
    }
  };

  return (
    <AppView style={{ flex: 1, backgroundColor: colors.background }}>
      <CategoryList
        selected={selectedParentCategory!}
        data={categories}
        loading={isLoading}
        onSelect={handleSelect}
      />
    </AppView>
  );
}
