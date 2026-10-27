import CategoryList from "@/components/category/CategoryList";
import AppView from "@/components/ui/AppView";
import { useCategory, useSubcategories } from "@/hooks/useCategories";
import { useCategorySelection } from "@/hooks/useCategorySelection";
import { categoryService } from "@/services/categoryService";
import { useQueryClient } from "@tanstack/react-query";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";

export default function SubCategoriesScreen() {
  // `depth` = how many picker screens are open (index counts as 1). It lets us
  // close exactly those screens once a category is chosen, whatever the nesting.
  const { parentId = "", depth: depthParam } = useLocalSearchParams() as {
    parentId: string;
    depth?: string;
  };
  const depth = Math.max(Number(depthParam) || 2, 2);
  const queryClient = useQueryClient();
  const { data: parentCategory } = useCategory(parentId);
  const { data: categories = [], isLoading } = useSubcategories(parentId);
  const {
    selectedCategoryId,
    setSelectedCategoryId,
    setSelectedParentCategoryId,
  } = useCategorySelection();
  const { data: selectedCategory } = useCategory(selectedCategoryId || "");

  useEffect(() => {
    if (parentId) {
      setSelectedParentCategoryId(parentId);
    }
  }, [parentId, setSelectedParentCategoryId]);

  const handleSelect = async (cat: { id: string }) => {
    // Categories that have their own sub-categories open the next level; only
    // a leaf is a valid selection.
    let children: unknown[] = [];
    try {
      children = await queryClient.fetchQuery({
        queryKey: ["subcategories", cat.id],
        queryFn: () => categoryService.getSubcategories(cat.id),
        staleTime: 5 * 60 * 1000,
      });
    } catch {
      children = [];
    }

    if (children.length > 0) {
      setSelectedParentCategoryId(cat.id);
      router.push({
        pathname: "/ads/categories/[parentId]",
        params: { parentId: cat.id, depth: String(depth + 1) },
      });
      return;
    }

    setSelectedCategoryId(cat.id);
    router.dismiss(depth);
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
        data={categories}
        onSelect={handleSelect}
      />
    </AppView>
  );
}
