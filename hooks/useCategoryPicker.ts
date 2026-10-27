import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { categoryService } from "@/services/categoryService";

const CATEGORY_STALE_MS = 10 * 60 * 1000;
const MAX_DEPTH = 10;

/**
 * Opens the category picker (a stack of modal screens) at the level of the
 * current selection instead of always starting at the parent categories.
 *
 * The stack is rebuilt as: parent categories -> ... -> list that contains the
 * selected category. Back therefore steps up one level at a time, and picking a
 * category closes exactly the screens that were opened (see `depth` param).
 */
export function useCategoryPicker() {
  const queryClient = useQueryClient();

  const openCategoryPicker = useCallback(
    async (
      selectedCategoryId?: string | null,
      fallbackParentCategoryId?: string | null
    ) => {
      // Ancestor ids from the top-level category down to the selection's parent.
      const ancestors: string[] = [];

      const load = (id: string) =>
        queryClient.fetchQuery({
          queryKey: ["category", id],
          queryFn: () => categoryService.getById(id),
          staleTime: CATEGORY_STALE_MS,
        });

      if (selectedCategoryId) {
        try {
          let current = await load(selectedCategoryId);
          let guard = 0;
          let nextParentId = current?.parentId || current?.parent?.id;
          while (nextParentId && guard++ < MAX_DEPTH) {
            ancestors.unshift(nextParentId);
            current = await load(nextParentId);
            nextParentId = current?.parentId || current?.parent?.id;
          }
        } catch {
          // Offline / lookup failed: fall back to fallbackParentCategoryId if present.
          ancestors.length = 0;
          if (fallbackParentCategoryId) {
            ancestors.push(fallbackParentCategoryId);
          }
        }
      } else if (fallbackParentCategoryId) {
        try {
          let current = await load(fallbackParentCategoryId);
          ancestors.unshift(fallbackParentCategoryId);
          let guard = 0;
          let nextParentId = current?.parentId || current?.parent?.id;
          while (nextParentId && guard++ < MAX_DEPTH) {
            ancestors.unshift(nextParentId);
            current = await load(nextParentId);
            nextParentId = current?.parentId || current?.parent?.id;
          }
        } catch {
          ancestors.length = 0;
          ancestors.push(fallbackParentCategoryId);
        }
      }

      router.push({ pathname: "/ads/categories" });
      ancestors.forEach((parentId, index) => {
        router.push({
          pathname: "/ads/categories/[parentId]",
          params: { parentId, depth: String(index + 2) },
        });
      });
    },
    [queryClient]
  );

  return { openCategoryPicker };
}
