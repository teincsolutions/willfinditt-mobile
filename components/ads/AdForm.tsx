import AdImageUploader from "@/components/ads/AdImageUploader";
import { SubmissionGuidelines } from "@/components/ads/SubmissionGuidelines";
import AppText from "@/components/ui/AppText";
import AppView from "@/components/ui/AppView";
import IconButton from "@/components/ui/IconButton";
import InputField from "@/components/ui/InputField";
import PlaceholderField from "@/components/ui/PlaceholderField";
import PrimaryButton from "@/components/ui/PrimaryButton";
import RichTextArea from "@/components/ui/RichTextArea";
import TextAreaField from "@/components/ui/TextAreaField";
import ToggleSwitch from "@/components/ui/ToggleSwitch";
import { useAuth } from "@/hooks/useAuth";
import { useCategory } from "@/hooks/useCategories";
import { useCategoryFieldTree } from "@/hooks/useCategoryFields";
import { useCategoryPicker } from "@/hooks/useCategoryPicker";
import { useCategorySelection } from "@/hooks/useCategorySelection";
import { useCityById } from "@/hooks/useLocations";
import { useLocationSelection } from "@/hooks/useLocationSelection";
import { useTheme } from "@/hooks/useTheme";
import {
    AdCondition,
    CategoryField,
    CategoryFieldType,
    UpdateAdRequest,
} from "@/types";
import { Feather } from "@expo/vector-icons";
import BottomSheet from "@gorhom/bottom-sheet";
import { router } from "expo-router";
import { setNestedObjectValues, useFormik } from "formik";
import {
  flattenFieldTree,
  getActiveChildren,
  getVisibleFieldIds,
  isOptionSelected,
} from "@/lib/categoryFields";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    View,
} from "react-native";
import { RichEditor } from "react-native-pell-rich-editor";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Yup from "yup";
import { SelectableListSheet } from "../bottom-sheet/SelectableBottomSheet";
import SheetRadioOptionItem from "../bottom-sheet/SheetRadioOptionItem";
import SearchableSelectModal from "../ui/SearchableSelectModal";
import { TextButton } from "../ui/TextButton";
import { toast } from "sonner-native";
import {
  clearAdDraft,
  isDraftWorthy,
  saveAdDraft,
  type AdCreateDraft,
} from "@/hooks/useAdDraft";

interface AdFormProps {
  initialData?: UpdateAdRequest;
  adId?: string;
  onSubmit: (data: UpdateAdRequest) => void;
  isLoading?: boolean;
  submitButtonText?: string;
  /**
   * Local draft autosave for the create flow. Restores `draft` into a fresh
   * form and persists edits (debounced) until a successful submit clears it.
   */
  autosaveDraft?: boolean;
  draft?: AdCreateDraft | null;
  /** Called after "Save as Draft" has stored the draft. */
  onDraftSaved?: () => void;
}

const conditionOptions = [
  { value: AdCondition.NEW, name: "New" },
  { value: AdCondition.LIKE_NEW, name: "Like New" },
  { value: AdCondition.GOOD, name: "Good" },
  { value: AdCondition.FAIR, name: "Fair" },
  { value: AdCondition.POOR, name: "Poor" },
];

const currencyOptions = [{ value: "GHS", name: "GHS" }];

// Helper function to build dynamic validation schema based on category fields
const buildValidationSchema = (
  categoryFields?: CategoryField[],
): Yup.AnyObjectSchema => {
  const schemaFields: any = {
    title: Yup.string()
      .required("Title is required")
      .min(3, "Title must be at least 3 characters")
      .max(200, "Title must not exceed 200 characters"),
    description: Yup.string()
      .required("Description is required")
      .min(10, "Description must be at least 10 characters"),
    price: Yup.number()
      .required("Price is required")
      .typeError("Price must be a valid number"),
    currency: Yup.string().required("Currency is required"),
    categoryId: Yup.string().required("Category is required"),
    cityId: Yup.string().required("City is required"),
    images: Yup.array()
      .of(Yup.string())
      .min(1, "At least one image is required")
      .max(5, "Maximum 5 images allowed"),
    address: Yup.string(),
    contactPhone: Yup.string().matches(
      /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]*$/,
      "Invalid phone number format",
    ),
    contactPhone2: Yup.string().matches(
      /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]*$/,
      { message: "Invalid phone number format", excludeEmptyString: true },
    ),
    contactEmail: Yup.string()
      .email("Invalid email address")
      .required("Contact email is required"),
    isNegotiable: Yup.boolean(),
    status: Yup.string().oneOf(["DRAFT", "PENDING"]),
    condition: Yup.string().oneOf(Object.values(AdCondition)).optional(),
    fieldValues: Yup.array().of(
      Yup.object().shape({
        categoryFieldId: Yup.string().required(),
        value: Yup.string(),
      }),
    ),
  };

  // Add dynamic field validations
  if (categoryFields && categoryFields.length > 0) {
    categoryFields.forEach((field) => {
      const fieldKey = `field_${field.id}`;

      if (field.isRequired) {
        // Basic required validation
        let fieldSchema: any = Yup.string().required(
          `${field.label} is required`,
        );

        // Apply type-specific validation
        if (field.type === CategoryFieldType.NUMBER) {
          fieldSchema = Yup.number()
            .typeError(`${field.label} must be a number`)
            .required(`${field.label} is required`);
        } else if (field.type === CategoryFieldType.BOOLEAN) {
          fieldSchema = Yup.boolean().required(`${field.label} is required`);
        }

        // Apply custom validation rules from field.validation
        if (field.validation) {
          if (field.validation.min !== undefined) {
            if (field.type === CategoryFieldType.NUMBER) {
              fieldSchema = fieldSchema.min(
                field.validation.min,
                `${field.label} must be at least ${field.validation.min}`,
              );
            } else {
              fieldSchema = fieldSchema.min(
                field.validation.min,
                `${field.label} must be at least ${field.validation.min} characters`,
              );
            }
          }

          if (field.validation.max !== undefined) {
            if (field.type === CategoryFieldType.NUMBER) {
              fieldSchema = fieldSchema.max(
                field.validation.max,
                `${field.label} must not exceed ${field.validation.max}`,
              );
            } else {
              fieldSchema = fieldSchema.max(
                field.validation.max,
                `${field.label} must not exceed ${field.validation.max} characters`,
              );
            }
          }

          if (field.validation.pattern) {
            fieldSchema = fieldSchema.matches(
              new RegExp(field.validation.pattern),
              field.validation.message || `${field.label} format is invalid`,
            );
          }
        }

        schemaFields[fieldKey] = fieldSchema;
      } else {
        // Optional field validation
        if (field.type === CategoryFieldType.NUMBER) {
          schemaFields[fieldKey] = Yup.number()
            .typeError(`${field.label} must be a number`)
            .nullable()
            .optional();
        }
      }

      // A sub-field is only validated while its parent option is selected.
      if (field.parentFieldId && schemaFields[fieldKey]) {
        const visibleSchema = schemaFields[fieldKey];
        const parentKey = `field_${field.parentFieldId}`;
        const parentOption = field.parentOptionValue ?? "";
        schemaFields[fieldKey] = Yup.mixed().test({
          name: "visible-sub-field",
          test: async function (value) {
            if (!isOptionSelected(this.parent[parentKey], parentOption)) {
              return true;
            }
            try {
              await visibleSchema.validate(value);
              return true;
            } catch (error: any) {
              return this.createError({ message: error.message });
            }
          },
        });
      }
    });
  }

  return Yup.object().shape(schemaFields);
};

export default function AdForm({
  initialData,
  onSubmit,
  isLoading,
  submitButtonText = "Submit",
  autosaveDraft = false,
  draft = null,
  onDraftSaved,
}: AdFormProps) {
  const insets = useSafeAreaInsets();
  const { colors, spacing, radius, icons } = useTheme();
  const { user } = useAuth();
  const businessProfilePhone = user?.sellerProfile ? user?.phone : undefined;
  const defaultContactPhone =
    businessProfilePhone || initialData?.contactPhone || user?.phone || "";
  const {
    selectedCategoryId,
    setSelectedCategoryId,
    selectedParentCategoryId,
  } = useCategorySelection();
  const { openCategoryPicker } = useCategoryPicker();
  const { selectedCityId, setSelectedCityId } = useLocationSelection();

  // Draft restore (create flow only): draft values seed a fresh form.
  // Edit flow (initialData) always wins — server data is source of truth.
  const draftValues = (!initialData ? draft?.values : undefined) as
    | Record<string, any>
    | undefined;
  const dv: Record<string, any> = draftValues ?? {};
  // Boundary casts: keep every seeded value concretely typed so formik's
  // inferred value/error types don't degrade to `any`.
  const draftStr = (v: unknown): string => (typeof v === "string" ? v : "");
  const draftUrls = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((i): i is string => typeof i === "string") : [];
  const draftFieldValues = (
    v: unknown,
  ): { categoryFieldId: string; value: string }[] =>
    Array.isArray(v)
      ? v.filter(
          (
            i,
          ): i is { categoryFieldId: string; value: string } =>
            typeof i === "object" &&
            i !== null &&
            typeof (i as any).categoryFieldId === "string",
        )
      : [];
  const draftPrice =
    Number.isFinite(Number(dv.price)) && dv.price !== "" && dv.price !== null
      ? Number(dv.price)
      : NaN;

  // Condition selection sheet ref
  const conditionSheetRef = useRef<BottomSheet>(null);
  // Currency selection sheet ref
  const currencySheetRef = useRef<BottomSheet>(null);
  // Rich text editor ref
  const richEditorRef = useRef<RichEditor>(null);

  const [selectModalVisible, setSelectModalVisible] = useState<{
    [key: string]: boolean;
  }>({});

  // Fetch category fields for dynamic form rendering
  // refetch is used to force fresh data on mount to prevent 400 errors from stale cache
  // The tree includes conditional sub-fields; `categoryFields` is every field
  // (each parent followed by its sub-fields) for values and validation.
  const {
    data: categoryFieldTree,
    isLoading: loadingFields,
    isFetching: fetchingFields,
    refetch: refetchCategoryFields,
  } = useCategoryFieldTree(selectedCategoryId || initialData?.categoryId || "");
  const categoryFields = useMemo(
    () => (categoryFieldTree ? flattenFieldTree(categoryFieldTree) : undefined),
    [categoryFieldTree],
  );

  // Force refresh category fields when component mounts or category changes
  // This ensures we always have the latest field definitions from the server
  useEffect(() => {
    if (selectedCategoryId || initialData?.categoryId) {
      refetchCategoryFields();
    }
  }, [selectedCategoryId, initialData?.categoryId]);

  const { data: selectedCategory } = useCategory(selectedCategoryId || "");
  const { data: selectedCity } = useCityById(selectedCityId || "");

  // Stable identity of the ad being edited. edit.tsx rebuilds `initialData`
  // as a fresh object every render, so effects must key on VALUES here —
  // otherwise picking a new subcategory gets wiped back to the old category.
  const hydrationKey = initialData
    ? `${initialData.title ?? ""}|${initialData.categoryId ?? ""}|${initialData.cityId ?? ""}`
    : "";
  const hydratedKeyRef = useRef("");

  // Initialize formik with dynamic validation schema
  const formik = useFormik({
    initialValues: {
      title: initialData?.title || draftStr(dv.title),
      description: initialData?.description || draftStr(dv.description),
      price: initialData
        ? Number(initialData?.price)
        : Number.isFinite(draftPrice)
          ? draftPrice
          : NaN,
      currency: initialData?.currency || draftStr(dv.currency) || "GHS",
      condition:
        initialData?.condition ||
        (dv.condition as AdCondition | undefined) ||
        undefined,
      categoryId: initialData?.categoryId || draftStr(dv.categoryId),
      cityId: initialData?.cityId || draftStr(dv.cityId),
      images: initialData?.images || draftUrls(dv.images),
      status: initialData?.status || undefined,
      address:
        initialData?.address ||
        draftStr(dv.address) ||
        user?.sellerProfile?.verification?.address ||
        "",
      contactPhone: initialData
        ? defaultContactPhone
        : draftStr(dv.contactPhone) || defaultContactPhone,
      contactPhone2: initialData
        ? initialData.contactPhone2 || ""
        : draftStr(dv.contactPhone2) || "",
      contactEmail:
        initialData?.contactEmail ||
        draftStr(dv.contactEmail) ||
        user?.email ||
        "",
      isNegotiable:
        initialData?.isNegotiable ??
        (typeof dv.isNegotiable === "boolean" ? dv.isNegotiable : false),
      fieldValues:
        initialData?.fieldValues || draftFieldValues(dv.fieldValues),
      // Dynamic field values. A draft keeps them under their `field_*` keys;
      // seed those first so they are there before the category fields load.
      ...(Object.fromEntries(
        Object.entries(dv)
          .filter(([key]) => key.startsWith("field_"))
          .map(([key, value]) => [key, draftStr(value)]),
      ) as Record<string, string>),
      ...(categoryFields?.reduce(
        (acc, field) => {
          const existingValue = (
            initialData?.fieldValues || draftFieldValues(dv.fieldValues)
          ).find((fv) => fv.categoryFieldId === field.id);
          const key = `field_${field.id}`;
          acc[key] = existingValue?.value || draftStr(dv[key]) || "";
          return acc;
        },
        {} as Record<string, string>,
      ) || {}),
    },
    validationSchema: buildValidationSchema(categoryFields),
    // Rehydrate exactly once per ad (when its data first arrives). Never on
    // category switch — otherwise the user's in-progress edits get wiped.
    enableReinitialize:
      hydrationKey !== "" && hydrationKey !== hydratedKeyRef.current,
    onSubmit: (values) => {
      // Build fieldValues from the dynamic fields that are shown (sub-fields
      // only while their parent option is selected)
      const visibleFieldIds = getVisibleFieldIds(
        categoryFieldTree || [],
        (fieldId) => values[`field_${fieldId}` as keyof typeof values],
      );
      const fieldValues =
        categoryFields
          ?.filter((field) => visibleFieldIds.has(field.id))
          .map((field) => ({
            categoryFieldId: field.id,
            value:
              (values[`field_${field.id}` as keyof typeof values] as string) ||
              "",
          }))
          .filter((fv) => fv.value.trim() !== "") || [];

      const formData: UpdateAdRequest = {
        title: values.title.trim(),
        description: values.description.trim(),
        price: Number(values.price),
        currency: values.currency,
        condition: values.condition,
        categoryId: values.categoryId,
        images: values.images,
        address: values.address?.trim(),
        contactPhone: values.contactPhone?.trim(),
        contactPhone2: values.contactPhone2?.trim() || null,
        contactEmail: values.contactEmail.trim(),
        isNegotiable: values.isNegotiable,
        status: values.status,
        fieldValues,
        cityId: values.cityId,
      };

      onSubmit(formData);
    },
  });

  useEffect(() => {
    if (hydrationKey) {
      hydratedKeyRef.current = hydrationKey;
    }
  }, [hydrationKey]);

  // Seed the shared pickers from the ad being edited. Guarded by previous
  // VALUE so a freshly picked subcategory survives parent re-renders.
  const prevInitCategoryRef = useRef<string | undefined>(undefined);
  const prevInitCityRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    const initCity = initialData?.cityId;
    if (initCity && initCity !== prevInitCityRef.current) {
      const prev = prevInitCityRef.current;
      prevInitCityRef.current = initCity;
      if (!selectedCityId || selectedCityId === prev) {
        setSelectedCityId(initCity);
      }
    }
    const initCat = initialData?.categoryId;
    if (initCat && initCat !== prevInitCategoryRef.current) {
      const prev = prevInitCategoryRef.current;
      prevInitCategoryRef.current = initCat;
      if (!selectedCategoryId || selectedCategoryId === prev) {
        setSelectedCategoryId(initCat);
      }
    }
  }, [initialData, selectedCategoryId, selectedCityId]);

  // Keep dynamic `field_*` keys in sync when the category (and its fields)
  // changes: add new keys (from saved values when they match), drop keys of
  // the previous category, and clear their touched state. Other values are
  // never touched here.
  useEffect(() => {
    if (!categoryFields) {
      return;
    }
    const nextKeys = new Set(categoryFields.map((f) => `field_${f.id}`));
    const values = formik.values as Record<string, any>;
    const nextValues: Record<string, any> = { ...values };
    let changed = false;
    for (const key of Object.keys(values)) {
      if (key.startsWith("field_") && !nextKeys.has(key)) {
        delete nextValues[key];
        changed = true;
      }
    }
    for (const field of categoryFields) {
      const key = `field_${field.id}`;
      if (!(key in nextValues)) {
        const existing = initialData?.fieldValues?.find(
          (fv) => fv.categoryFieldId === field.id,
        );
        // Restored drafts keep their dynamic values under the same key.
        nextValues[key] = existing?.value || draftStr(dv[key]) || "";
        changed = true;
      }
    }
    if (changed) {
      formik.setValues(nextValues as typeof formik.values, false);
      const nextTouched: Record<string, boolean> = {};
      for (const [key, value] of Object.entries(formik.touched)) {
        if (!key.startsWith("field_") || nextKeys.has(key)) {
          nextTouched[key] = value as boolean;
        }
      }
      formik.setTouched(nextTouched, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryFields]);

  useEffect(() => {
    if (selectedCategoryId) {
      formik.setFieldValue("categoryId", selectedCategoryId);
    }
    if (selectedCityId) {
      formik.setFieldValue("cityId", selectedCityId);
    }
  }, [selectedCategoryId, selectedCityId]);

  // Draft restore: seed the shared pickers once on mount (create flow).
  // Guarded so a fresh user pick is never overwritten by the draft.
  const draftRestoredRef = useRef(false);
  useEffect(() => {
    if (!autosaveDraft || initialData || draftRestoredRef.current) return;
    draftRestoredRef.current = true;
    if (draft?.categoryId && !selectedCategoryId) {
      setSelectedCategoryId(draft.categoryId);
    }
    if (draft?.cityId && !selectedCityId) {
      setSelectedCityId(draft.cityId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Draft autosave: persist (debounced) as the user edits. Clears the draft
  // when the form goes back to pristine so stale drafts never resurrect.
  useEffect(() => {
    if (!autosaveDraft || initialData) return;
    const timer = setTimeout(() => {
      const values = formik.values as Record<string, any>;
      if (isDraftWorthy(values)) {
        saveAdDraft(values, selectedCategoryId, selectedCityId);
      } else {
        clearAdDraft();
      }
    }, 750);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formik.values, selectedCategoryId, selectedCityId]);

  // Submit stays tappable even when invalid: surface every error inline
  // and explain via toast instead of silently swallowing the press.
  const handleSubmitPress = async () => {
    const errors = await formik.validateForm();
    if (Object.keys(errors).length > 0) {
      formik.setTouched(setNestedObjectValues(errors, true));
      toast.error("Please fill in the required fields for this category");
      return;
    }
    formik.handleSubmit();
  };

  const handleSaveAsDraft = () => {
    // Drafts live on this device: the API has no draft adverts and rejects a
    // create request that carries a status. Save now (no need to wait for the
    // autosave) and let the user finish later, however little is filled in.
    const values = formik.values as Record<string, any>;
    if (!isDraftWorthy(values)) {
      toast.error("Add some details first, then save your draft");
      return;
    }
    if (!saveAdDraft(values, selectedCategoryId, selectedCityId)) {
      toast.error("Could not save your draft. Please try again");
      return;
    }
    toast.success("Draft saved on this phone. Open Post Ad to continue");
    onDraftSaved?.();
  };

  // Handle images uploaded from AdImageUploader
  const handleImagesUploaded = (uploadedUrls: string[]) => {
    formik.setFieldValue("images", uploadedUrls);
  };

  const handleFieldValueChange = (fieldId: string, value: string) => {
    formik.setFieldValue(`field_${fieldId}`, value);
    // A sub-field hidden by this change loses its value (as do its own
    // sub-fields), so it starts empty if shown again.
    const field = categoryFields?.find((f) => f.id === fieldId);
    if (!field?.children?.length) return;
    const active = getActiveChildren(field, value);
    field.children
      .filter((child) => !active.includes(child))
      .forEach((child) =>
        flattenFieldTree([child]).forEach((hidden) =>
          formik.setFieldValue(`field_${hidden.id}`, "", false),
        ),
      );
  };

  // A field followed by the sub-fields its selected option shows, indented.
  const renderFieldWithSubFields = (field: CategoryField): React.ReactNode => {
    const subFields = getActiveChildren(
      field,
      (formik.values as any)[`field_${field.id}`],
    );
    return (
      <React.Fragment key={field.id}>
        {renderDynamicField(field)}
        {subFields.length > 0 && (
          <AppView
            style={{
              marginLeft: spacing.xs,
              paddingLeft: spacing.md,
              borderLeftWidth: 2,
              borderLeftColor: colors.primary,
            }}
          >
            {subFields.map(renderFieldWithSubFields)}
          </AppView>
        )}
      </React.Fragment>
    );
  };

  const renderDynamicField = (field: CategoryField) => {
    const fieldKey = `field_${field.id}`;
    const fieldValue = (formik.values as any)[fieldKey] || "";
    const fieldError =
      (formik.touched as any)[fieldKey] && (formik.errors as any)[fieldKey];

    switch (field.type) {
      case CategoryFieldType.TEXT:
        return (
          <InputField
            key={field.id}
            label={field.label + (field.isRequired ? " *" : "")}
            value={fieldValue}
            onChangeText={(value) => handleFieldValueChange(field.id, value)}
            onBlur={() => formik.setFieldTouched(fieldKey)}
            placeholder={`Enter ${field.label.toLowerCase()}`}
            error={fieldError}
            style={{ marginBottom: spacing.md }}
          />
        );

      case CategoryFieldType.NUMBER:
        return (
          <InputField
            key={field.id}
            label={field.label + (field.isRequired ? " *" : "")}
            value={fieldValue}
            onChangeText={(value) => handleFieldValueChange(field.id, value)}
            onBlur={() => formik.setFieldTouched(fieldKey)}
            placeholder={`Enter ${field.label.toLowerCase()}`}
            keyboardType="numeric"
            error={fieldError}
            style={{ marginBottom: spacing.md }}
          />
        );

      case CategoryFieldType.TEXTAREA:
        return (
          <TextAreaField
            key={field.id}
            label={field.label + (field.isRequired ? " *" : "")}
            value={fieldValue}
            onChangeText={(value) => handleFieldValueChange(field.id, value)}
            onBlur={() => formik.setFieldTouched(fieldKey)}
            placeholder={`Enter ${field.label.toLowerCase()}`}
            numberOfLines={4}
            error={fieldError}
            style={{ marginBottom: spacing.md }}
          />
        );

      case CategoryFieldType.SELECT:
        return (
          <AppView key={field.id} style={{ marginBottom: spacing.lg }}>
            <PlaceholderField
              label={field.label + (field.isRequired ? " *" : "")}
              placeholder={`Select ${field.label.toLowerCase()}`}
              error={typeof fieldError === "string" ? fieldError : undefined}
              value={
                field.options?.find((opt: any) => opt.value === fieldValue)
                  ?.label || ""
              }
              onPress={() => {
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: true,
                }));
              }}
              inputStyle={{
                backgroundColor: colors.selectBg,
                paddingRight: spacing.sm,
              }}
              rightIcon={
                <IconButton
                  onPress={() => {
                    setSelectModalVisible((prev) => ({
                      ...prev,
                      [field.id]: true,
                    }));
                  }}
                  style={{
                    backgroundColor: colors.iconLightGray,
                    borderRadius: radius.sm,
                  }}
                  icon={
                    <Feather
                      name="chevron-down"
                      size={icons.sm}
                      color={colors.iconGray}
                    />
                  }
                />
              }
              style={{ marginBottom: spacing.md }}
            />

            <SearchableSelectModal
              key={field.id}
              visible={selectModalVisible[field.id] || false}
              onClose={() =>
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: false,
                }))
              }
              options={field.options || []}
              value={fieldValue}
              onSelect={(value) => {
                handleFieldValueChange(field.id, value.toString());
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: false,
                }));
              }}
              title={`Select ${field.label.toLowerCase()}`}
            />
          </AppView>
        );
      case CategoryFieldType.RADIO:
        return (
          <AppView key={field.id} style={{ marginBottom: spacing.lg }}>
            <PlaceholderField
              label={field.label + (field.isRequired ? " *" : "")}
              placeholder={`Select ${field.label.toLowerCase()}`}
              error={typeof fieldError === "string" ? fieldError : undefined}
              value={
                field.options?.find((opt: any) => opt.value === fieldValue)
                  ?.label || ""
              }
              onPress={() => {
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: true,
                }));
              }}
              inputStyle={{
                backgroundColor: colors.selectBg,
                paddingRight: spacing.sm,
              }}
              rightIcon={
                <IconButton
                  onPress={() => {
                    setSelectModalVisible((prev) => ({
                      ...prev,
                      [field.id]: true,
                    }));
                  }}
                  style={{
                    backgroundColor: colors.iconLightGray,
                    borderRadius: radius.sm,
                  }}
                  icon={
                    <Feather
                      name="chevron-down"
                      size={icons.sm}
                      color={colors.iconGray}
                    />
                  }
                />
              }
              style={{ marginBottom: spacing.md }}
            />

            <SearchableSelectModal
              key={field.id}
              visible={selectModalVisible[field.id] || false}
              onClose={() =>
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: false,
                }))
              }
              options={field.options || []}
              value={fieldValue}
              onSelect={(value) => {
                handleFieldValueChange(field.id, value.toString());
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: false,
                }));
              }}
              title={`Select ${field.label.toLowerCase()}`}
            />
          </AppView>
        );

      case CategoryFieldType.CHECKBOX:
        const checkboxValues = fieldValue ? fieldValue.split(",") : [];
        return (
          <AppView key={field.id} style={{ marginBottom: spacing.lg }}>
            <PlaceholderField
              label={field.label + (field.isRequired ? " *" : "")}
              placeholder={`Select ${field.label.toLowerCase()}`}
              error={typeof fieldError === "string" ? fieldError : undefined}
              value={
                checkboxValues.length > 0
                  ? `${checkboxValues.length} selected`
                  : ""
              }
              onPress={() => {
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: true,
                }));
              }}
              inputStyle={{
                backgroundColor: colors.selectBg,
                paddingRight: spacing.sm,
              }}
              rightIcon={
                <IconButton
                  onPress={() => {
                    setSelectModalVisible((prev) => ({
                      ...prev,
                      [field.id]: true,
                    }));
                  }}
                  style={{
                    backgroundColor: colors.iconLightGray,
                    borderRadius: radius.sm,
                  }}
                  icon={
                    <Feather
                      name="chevron-down"
                      size={icons.sm}
                      color={colors.iconGray}
                    />
                  }
                />
              }
              style={{ marginBottom: spacing.md }}
            />

            <SearchableSelectModal
              key={field.id}
              visible={selectModalVisible[field.id] || false}
              onClose={() =>
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: false,
                }))
              }
              options={field.options || []}
              value={checkboxValues}
              onSelect={(value) => {
                const selectedValues = Array.isArray(value) ? value : [value];
                handleFieldValueChange(field.id, selectedValues.join(","));
              }}
              multiple={true}
              title={`Select ${field.label.toLowerCase()}`}
            />
          </AppView>
        );

      case CategoryFieldType.BOOLEAN:
        return (
          <AppView key={field.id} style={{ marginBottom: spacing.md }}>
            <ToggleSwitch
              label={field.label + (field.isRequired ? " *" : "")}
              value={fieldValue === "true"}
              onValueChange={(val) =>
                handleFieldValueChange(field.id, val ? "true" : "false")
              }
            />
            {!!fieldError && typeof fieldError === "string" && (
              <AppText style={{ color: colors.error, marginTop: spacing.xs }}>
                {fieldError}
              </AppText>
            )}
          </AppView>
        );

      default:
        return null;
    }
  };

  return (
    <>
      <KeyboardAvoidingView
        // iOS: the ScrollView below handles the keyboard via
        // automaticallyAdjustKeyboardInsets, which also scrolls the focused
        // input into view. Android: shrink the viewport to the IME height.
        behavior={Platform.OS === "android" ? "height" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.background }}
          contentContainerStyle={{
            padding: spacing.md,
            paddingBottom: insets.bottom + spacing.lg,
          }}
          // Keep the focused field above the keyboard on iOS. The screen (and
          // this view) already starts below the native header, so no vertical
          // offset is needed — the previous offset shrank the usable area and
          // let the keyboard cover the lower fields.
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onScrollBeginDrag={() => Keyboard.dismiss()}
        >
          {/*
            Previously this was a <Pressable> that dismissed the keyboard on
            press. It wrapped the whole form, including the WebView-based rich
            editor, and swallowed the first tap meant for the editor - users
            could not type until they tapped a toolbar action. Tap-to-dismiss is
            now handled by the ScrollView (keyboardDismissMode="on-drag").
          */}
          <>
            {/* Images */}
            <AppView style={{ marginBottom: spacing.lg }}>
              <AdImageUploader
                label="Images * (Max 5)"
                maxImages={5}
                initialImages={formik.values.images}
                autoUpload={true}
                onImagesUploaded={handleImagesUploaded}
              />
              {formik.touched.images && formik.errors.images && (
                <AppText style={{ color: colors.error, marginTop: spacing.xs }}>
                  {formik.errors.images}
                </AppText>
              )}
            </AppView>

            {/* Category Selection */}
            <AppView style={{ marginBottom: spacing.lg }}>
              <PlaceholderField
                label="Category *"
                placeholder="Select a category"
                value={selectedCategory ? selectedCategory.name : ""}
                onPress={() =>
                  openCategoryPicker(
                    selectedCategoryId,
                    selectedParentCategoryId
                  )
                }
                inputStyle={{
                  backgroundColor: colors.selectBg,
                  paddingRight: spacing.sm,
                }}
                rightIcon={
                  <IconButton
                    onPress={() =>
                      openCategoryPicker(
                        selectedCategoryId,
                        selectedParentCategoryId
                      )
                    }
                    style={{
                      backgroundColor: colors.iconLightGray,
                      borderRadius: radius.sm,
                    }}
                    icon={
                      <Feather
                        name="chevron-down"
                        size={icons.sm}
                        color={colors.iconGray}
                      />
                    }
                  />
                }
                style={{ marginBottom: spacing.md }}
              />
              {formik.touched.categoryId && formik.errors.categoryId && (
                <AppText style={{ color: colors.error, marginTop: spacing.xs }}>
                  {formik.errors.categoryId}
                </AppText>
              )}
            </AppView>

            {/* Submission Guidelines */}
            {formik.values.categoryId && (
              <SubmissionGuidelines
                categoryId={formik.values.categoryId}
                style={{ marginBottom: spacing.lg }}
              />
            )}

            {/* City Selection */}
            <AppView style={{ marginBottom: spacing.lg }}>
              <PlaceholderField
                label="City *"
                placeholder="Select a city"
                value={selectedCity ? selectedCity.name : ""}
                onPress={() => {
                  router.push({
                    pathname: "/ads/locations/regions",
                  });
                }}
                inputStyle={{
                  backgroundColor: colors.selectBg,
                  paddingRight: spacing.sm,
                }}
                rightIcon={
                  <IconButton
                    onPress={() =>
                      router.push({
                        pathname: "/ads/locations/regions",
                      })
                    }
                    style={{
                      backgroundColor: colors.iconLightGray,
                      borderRadius: radius.sm,
                    }}
                    icon={
                      <Feather
                        name="chevron-down"
                        size={icons.sm}
                        color={colors.iconGray}
                      />
                    }
                  />
                }
                style={{ marginBottom: spacing.md }}
              />
              {formik.touched.cityId && formik.errors.cityId && (
                <AppText style={{ color: colors.error, marginTop: spacing.xs }}>
                  {formik.errors.cityId}
                </AppText>
              )}
            </AppView>

            {/* Basic Information */}
            <AppView style={{ marginBottom: spacing.lg }}>
              <InputField
                label="Title *"
                value={formik.values.title}
                onChangeText={formik.handleChange("title")}
                onBlur={formik.handleBlur("title")}
                placeholder="Enter ad title"
                error={formik.touched.title && formik.errors.title}
                style={{ marginBottom: spacing.md }}
              />

              <RichTextArea
                ref={richEditorRef}
                label="Description *"
                value={formik.values.description}
                onChange={(text) => formik.setFieldValue("description", text)}
                placeholder="Describe your item in detail"
                style={{ marginBottom: spacing.md }}
              />
              {formik.touched.description && formik.errors.description && (
                <AppText style={{ color: colors.error, marginTop: spacing.xs }}>
                  {formik.errors.description}
                </AppText>
              )}
            </AppView>

            {/* Dynamic Category Fields — keep the section mounted while
                fields load so new required inputs appear instead of a
                dead submit */}
            {formik.values.categoryId ? (
              loadingFields || fetchingFields || !categoryFields ? (
                <AppView style={{ marginBottom: spacing.lg }}>
                  <ActivityIndicator />
                </AppView>
              ) : categoryFields.length > 0 ? (
                <AppView style={{ marginBottom: spacing.lg }}>
                  {categoryFieldTree?.map(renderFieldWithSubFields)}
                </AppView>
              ) : null
            ) : null}

            {/* Pricing */}
            <AppView style={{ marginBottom: spacing.lg }}>
              <View
                style={{
                  flexDirection: "row",
                  gap: spacing.md,
                  marginBottom: spacing.md,
                }}
              >
                <View style={{ flex: 1 }}>
                  <PlaceholderField
                    label="Currency"
                    value={formik.values.currency}
                    placeholder="GHS"
                    onPress={() => {
                      currencySheetRef.current?.expand();
                    }}
                  />
                </View>
                <View style={{ flex: 4 }}>
                  <InputField
                    label="Price *"
                    value={
                      formik.values.price ? formik.values.price.toString() : ""
                    }
                    onChangeText={formik.handleChange("price")}
                    onBlur={formik.handleBlur("price")}
                    placeholder="0.00"
                    keyboardType="decimal-pad"
                    error={formik.touched.price && formik.errors.price}
                  />
                </View>
              </View>

              <AppText
                variant="sm"
                style={{ marginBottom: spacing.md, flex: 5 }}
              >
                Set price to zero if you want to display{" "}
                <AppText variant="sm" style={{ fontWeight: "bold" }}>
                  "Contact for Price"
                </AppText>
              </AppText>
              <ToggleSwitch
                label="Negotiable Price"
                description="Allow buyers to negotiate the price"
                value={formik.values.isNegotiable}
                onValueChange={(value) =>
                  formik.setFieldValue("isNegotiable", value)
                }
              />
            </AppView>

            {/* Condition */}
            <AppView style={{ marginBottom: spacing.lg }}>
              <PlaceholderField
                label="Condition"
                placeholder="Select condition"
                value={
                  formik.values.condition
                    ? conditionOptions.find(
                        (opt) => opt.value === formik.values.condition,
                      )?.name
                    : ""
                }
                onPress={() => {
                  conditionSheetRef.current?.expand();
                }}
                rightIcon={
                  <IconButton
                    onPress={() => {
                      conditionSheetRef.current?.expand();
                    }}
                    style={{
                      backgroundColor: colors.iconLightGray,
                      borderRadius: radius.sm,
                    }}
                    icon={
                      <Feather
                        name="chevron-down"
                        size={icons.sm}
                        color={colors.iconGray}
                      />
                    }
                  />
                }
              />
              {formik.touched.condition && formik.errors.condition && (
                <AppText style={{ color: colors.error, marginTop: spacing.xs }}>
                  {formik.errors.condition}
                </AppText>
              )}
            </AppView>

            {/* Contact Information */}
            <AppView style={{ marginBottom: spacing.lg }}>
              <AppText variant="lg" style={{ marginBottom: spacing.md }}>
                Contact Information
              </AppText>

              <InputField
                label="Address"
                value={formik.values.address}
                onChangeText={formik.handleChange("address")}
                onBlur={formik.handleBlur("address")}
                placeholder="Enter your address"
                maxLength={100}
                error={formik.touched.address && formik.errors.address}
                style={{ marginBottom: spacing.md }}
              />

              <InputField
                label="Contact Phone"
                value={formik.values.contactPhone}
                onChangeText={formik.handleChange("contactPhone")}
                onBlur={formik.handleBlur("contactPhone")}
                placeholder="+1234567890"
                keyboardType="phone-pad"
                error={
                  formik.touched.contactPhone && formik.errors.contactPhone
                }
                style={{ marginBottom: spacing.md }}
              />

              <InputField
                label="Second Contact Phone (optional)"
                value={formik.values.contactPhone2}
                onChangeText={formik.handleChange("contactPhone2")}
                onBlur={formik.handleBlur("contactPhone2")}
                placeholder="+1234567890"
                keyboardType="phone-pad"
                error={
                  formik.touched.contactPhone2 && formik.errors.contactPhone2
                }
                style={{ marginBottom: spacing.md }}
              />

              <InputField
                label="Contact Email"
                value={formik.values.contactEmail}
                onChangeText={formik.handleChange("contactEmail")}
                onBlur={formik.handleBlur("contactEmail")}
                placeholder="email@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                error={
                  formik.touched.contactEmail && formik.errors.contactEmail
                }
              />
            </AppView>

            {/* Submit Button */}
            <AppView
              style={{
                flexDirection: "row",
                gap: spacing.md,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <PrimaryButton
                title={submitButtonText}
                onPress={handleSubmitPress}
                loading={isLoading}
                disabled={isLoading}
                style={{ flex: 1, height: 50, minWidth: "50%" }}
              />
              {!initialData && autosaveDraft && (
                <TextButton
                  title={"Save as Draft"}
                  onPress={handleSaveAsDraft}
                  loading={isLoading}
                  disabled={isLoading}
                  style={{
                    borderColor: colors.border,
                    flex: 1,
                    borderWidth: 1,
                    height: 50,
                  }}
                />
              )}
            </AppView>
          </>
        </ScrollView>
      </KeyboardAvoidingView>
      {/*Bottom Sheets */}
      <SelectableListSheet
        ref={conditionSheetRef}
        title="Condition"
        snapPoints={["50%"]}
        data={conditionOptions}
        onDone={() => {
          conditionSheetRef.current?.close();
        }}
        renderItem={({ item, index }) => (
          <SheetRadioOptionItem
            item={item}
            selected={formik.values.condition === item.value}
            onPress={() => {
              formik.setFieldValue("condition", item.value);
              conditionSheetRef.current?.close();
            }}
          />
        )}
      />

      <SelectableListSheet
        ref={currencySheetRef}
        title="Currency"
        snapPoints={["30%"]}
        data={currencyOptions}
        onDone={() => {
          currencySheetRef.current?.close();
        }}
        renderItem={({ item, index }) => (
          <SheetRadioOptionItem
            item={item}
            selected={formik.values.currency === item.value}
            onPress={() => {
              formik.setFieldValue("currency", item.value);
              currencySheetRef.current?.close();
            }}
          />
        )}
      />
    </>
  );
}
