import { router } from "expo-router";
import { QueryClient, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef } from "react";
import { toast } from "sonner-native";
import { categoryService } from "@/services/categoryService";
import { Category } from "@/types";

const CATEGORY_STALE_MS = 10 * 60 * 1000;
const SUBCATEGORY_STALE_MS = 5 * 60 * 1000;
const MAX_DEPTH = 10;

/**
 * Loads a category's sub-categories through the shared query cache.
 * Resolves to `null` (and shows a toast) when the request fails, so callers
 * neither navigate nor select on a failed lookup.
 */
export function useSubcategoryLoader() {
  const queryClient = useQueryClient();

  return useCallback(
    async (categoryId: string): Promise<Category[] | null> => {
      try {
        return await queryClient.fetchQuery({
          queryKey: ["subcategories", categoryId],
          queryFn: () => categoryService.getSubcategories(categoryId),
          staleTime: SUBCATEGORY_STALE_MS,
        });
      } catch {
        toast.error(
          "Couldn't load sub-categories. Check your connection and try again."
        );
        return null;
      }
    },
    [queryClient]
  );
}

/**
 * Ancestor ids from the top-level category down to `categoryId`'s parent.
 * Throws if any lookup fails.
 */
async function loadAncestors(
  queryClient: QueryClient,
  categoryId: string
): Promise<string[]> {
  const load = (id: string) =>
    queryClient.fetchQuery({
      queryKey: ["category", id],
      queryFn: () => categoryService.getById(id),
      staleTime: CATEGORY_STALE_MS,
    });

  const ancestors: string[] = [];
  let current = await load(categoryId);
  let parentId = current?.parentId || current?.parent?.id;
  while (parentId && ancestors.length < MAX_DEPTH) {
    ancestors.unshift(parentId);
    current = await load(parentId);
    parentId = current?.parentId || current?.parent?.id;
  }
  return ancestors;
}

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
  // The ancestor lookup is async; ignore repeat taps so one tap opens one picker.
  const opening = useRef(false);

  const openCategoryPicker = useCallback(
    async (
      selectedCategoryId?: string | null,
      fallbackParentCategoryId?: string | null
    ) => {
      if (opening.current) return;
      opening.current = true;

      let ancestors: string[] = [];
      try {
        if (selectedCategoryId) {
          ancestors = await loadAncestors(queryClient, selectedCategoryId);
        } else if (fallbackParentCategoryId) {
          ancestors = [
            ...(await loadAncestors(queryClient, fallbackParentCategoryId)),
            fallbackParentCategoryId,
          ];
        }
      } catch {
        // Offline / lookup failed: open at the known parent, or at the top.
        ancestors = fallbackParentCategoryId ? [fallbackParentCategoryId] : [];
      } finally {
        opening.current = false;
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
