import CategoryList from "@/components/category/CategoryList";
import AppView from "@/components/ui/AppView";
import { useCategory, useParentCategories } from "@/hooks/useCategories";
import { useCategorySelection } from "@/hooks/useCategorySelection";
import { useTheme } from "@/hooks/useTheme";
import { Category } from "@/types";
import { categoryService } from "@/services/categoryService";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";

export default function CategoriesScreen() {
  const {  colors } = useTheme();
  const { data: categories = [], isLoading } = useParentCategories();
  const queryClient = useQueryClient();
  const {
    selectedParentCategoryId,
    setSelectedParentCategoryId,
    setSelectedCategoryId,
  } = useCategorySelection();
  const { data: selectedParentCategory } = useCategory(
    selectedParentCategoryId || ""
  );

  return (
    <AppView style={{ flex: 1, backgroundColor: colors.background }}>
      <CategoryList
        selected={selectedParentCategory!}
        data={categories}
        loading={isLoading}
        onSelect={async (category: Category) => {
          setSelectedParentCategoryId(category.id);
          // A top-level category with no sub-categories is itself selectable.
          let hasChildren = true;
          try {
            const children = await queryClient.fetchQuery({
              queryKey: ["subcategories", category.id],
              queryFn: () => categoryService.getSubcategories(category.id),
              staleTime: 5 * 60 * 1000,
            });
            hasChildren = children.length > 0;
          } catch {
            hasChildren = true;
          }
          if (!hasChildren) {
            setSelectedCategoryId(category.id);
            router.dismiss(1);
            return;
          }
          router.push({
            pathname: "/ads/categories/[parentId]",
            params: { parentId: category.id, depth: "2" },
          });
        }}
      />
    </AppView>
  );
}
