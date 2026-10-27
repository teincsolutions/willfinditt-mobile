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
import { useCategoryFields } from "@/hooks/useCategoryFields";
import { useCategorySelection } from "@/hooks/useCategorySelection";
import { useCategoryPicker } from "@/hooks/useCategoryPicker";
import { useCityById } from "@/hooks/useLocations";
import { useLocationSelection } from "@/hooks/useLocationSelection";
import { useTheme } from "@/hooks/useTheme";
import {
  CategoryFormConfig,
  resolveEffectiveFormConfig,
} from "@/lib/categoryFormConfig";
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
}

const conditionOptions = [
  { value: AdCondition.NEW, name: "New" },
  { value: AdCondition.LIKE_NEW, name: "Like New" },
  { value: AdCondition.GOOD, name: "Good" },
  { value: AdCondition.FAIR, name: "Fair" },
  { value: AdCondition.POOR, name: "Poor" },
];

const currencyOptions = [{ value: "GHS", name: "GHS" }];

function flattenAllCategoryFields(fields?: CategoryField[]): CategoryField[] {
  if (!fields || !Array.isArray(fields)) return [];
  const result: CategoryField[] = [];
  const walk = (list: CategoryField[]) => {
    for (const item of list) {
      result.push(item);
      if (item.children && item.children.length > 0) {
        walk(item.children);
      }
    }
  };
  walk(fields);
  return result;
}

function isChildFieldActive(
  child: CategoryField,
  parentRawValue: unknown
): boolean {
  if (!child.parentFieldId) return true;
  if (parentRawValue === undefined || parentRawValue === null || parentRawValue === "") {
    return false;
  }
  const expected = String(child.parentOptionValue ?? "");
  if (Array.isArray(parentRawValue)) {
    return parentRawValue.map(String).includes(expected);
  }
  const strVal = String(parentRawValue);
  if (strVal.includes(",")) {
    return strVal
      .split(",")
      .map((s) => s.trim())
      .includes(expected);
  }
  return strVal === expected;
}

function collectVisibleCategoryFields(
  roots: CategoryField[] | undefined,
  values: Record<string, any>
): CategoryField[] {
  if (!roots || !Array.isArray(roots)) return [];
  const visible: CategoryField[] = [];
  const walk = (list: CategoryField[]) => {
    for (const field of list) {
      visible.push(field);
      if (field.children && field.children.length > 0) {
        const parentVal = values[`field_${field.id}`];
        const matchingChildren = field.children.filter((c) =>
          isChildFieldActive(c, parentVal)
        );
        if (matchingChildren.length > 0) {
          walk(matchingChildren);
        }
      }
    }
  };
  walk(roots);
  return visible;
}

// Helper function to build dynamic validation schema based on visible category fields & formConfig
const buildValidationSchema = (
  visibleFields?: CategoryField[],
  formConfig?: CategoryFormConfig,
  hasImageCategoryFields?: boolean
): Yup.AnyObjectSchema => {
  const imagesOptional = Boolean(
    formConfig?.imagesOptional || hasImageCategoryFields
  );

  const schemaFields: any = {
    title: Yup.string()
      .required("Title is required")
      .min(3, "Title must be at least 3 characters")
      .max(200, "Title must not exceed 200 characters"),
    nickname: Yup.string().max(60, "Nickname must not exceed 60 characters").optional(),
    description: formConfig?.hideDescription
      ? Yup.string().optional()
      : Yup.string()
          .required("Description is required")
          .min(10, "Description must be at least 10 characters"),
    price: formConfig?.hidePrice
      ? Yup.number().nullable().optional()
      : Yup.number()
          .required("Price is required")
          .typeError("Price must be a valid number"),
    currency: Yup.string().required("Currency is required"),
    categoryId: Yup.string().required("Category is required"),
    cityId: Yup.string().required("City is required"),
    images: imagesOptional
      ? Yup.array().of(Yup.string()).max(5, "Maximum 5 images allowed")
      : Yup.array()
          .of(Yup.string())
          .min(1, "At least one image is required")
          .max(5, "Maximum 5 images allowed"),
    address: Yup.string(),
    contactPhone: Yup.string().matches(
      /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]*$/,
      { message: "Invalid phone number format", excludeEmptyString: true }
    ),
    contactPhone2: Yup.string().matches(
      /^[+]?[(]?[0-9]{1,4}[)]?[-\s./0-9]*$/,
      { message: "Invalid phone number format", excludeEmptyString: true }
    ),
    contactEmail: formConfig?.contactOptional
      ? Yup.string().email("Invalid email address").optional()
      : Yup.string()
          .email("Invalid email address")
          .required("Contact email is required"),
    isNegotiable: Yup.boolean(),
    status: Yup.string().oneOf(["DRAFT", "PENDING"]),
    condition: Yup.string().oneOf(Object.values(AdCondition)).optional(),
    fieldValues: Yup.array().of(
      Yup.object().shape({
        categoryFieldId: Yup.string().required(),
        value: Yup.string(),
      })
    ),
  };

  // Add dynamic field validations for visible fields only
  if (visibleFields && visibleFields.length > 0) {
    visibleFields.forEach((field) => {
      const fieldKey = `field_${field.id}`;

      if (field.isRequired) {
        let fieldSchema: any = Yup.string().required(
          `${field.label} is required`
        );

        if (field.type === CategoryFieldType.NUMBER) {
          fieldSchema = Yup.number()
            .typeError(`${field.label} must be a number`)
            .required(`${field.label} is required`);
        } else if (field.type === CategoryFieldType.BOOLEAN) {
          fieldSchema = Yup.boolean().required(`${field.label} is required`);
        }

        if (field.validation) {
          if (field.validation.min !== undefined) {
            if (field.type === CategoryFieldType.NUMBER) {
              fieldSchema = fieldSchema.min(
                field.validation.min,
                `${field.label} must be at least ${field.validation.min}`
              );
            } else {
              fieldSchema = fieldSchema.min(
                field.validation.min,
                `${field.label} must be at least ${field.validation.min} characters`
              );
            }
          }

          if (field.validation.max !== undefined) {
            if (field.type === CategoryFieldType.NUMBER) {
              fieldSchema = fieldSchema.max(
                field.validation.max,
                `${field.label} must not exceed ${field.validation.max}`
              );
            } else {
              fieldSchema = fieldSchema.max(
                field.validation.max,
                `${field.label} must not exceed ${field.validation.max} characters`
              );
            }
          }

          if (field.validation.pattern) {
            fieldSchema = fieldSchema.matches(
              new RegExp(field.validation.pattern),
              field.validation.message || `${field.label} format is invalid`
            );
          }
        }

        schemaFields[fieldKey] = fieldSchema;
      } else {
        if (field.type === CategoryFieldType.NUMBER) {
          schemaFields[fieldKey] = Yup.number()
            .typeError(`${field.label} must be a number`)
            .nullable()
            .optional();
        }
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
}: AdFormProps) {
  const insets = useSafeAreaInsets();
  const { colors, spacing, radius, icons } = useTheme();
  const { user } = useAuth();
  const businessProfilePhone = user?.sellerProfile ? user?.phone : undefined;
  const defaultContactPhone =
    businessProfilePhone || initialData?.contactPhone || user?.phone || "";
  const {
    selectedCategoryId,
    selectedParentCategoryId,
    setSelectedCategoryId,
  } = useCategorySelection();
  const { openCategoryPicker } = useCategoryPicker();
  const { selectedCityId, setSelectedCityId } = useLocationSelection();

  // Draft restore (create flow only): draft values seed a fresh form.
  // Edit flow (initialData) always wins — server data is source of truth.
  const draftValues = (!initialData ? draft?.values : undefined) as
    | Record<string, any>
    | undefined;
  const dv: Record<string, any> = draftValues ?? {};
  const draftStr = (v: unknown): string => (typeof v === "string" ? v : "");
  const draftUrls = (v: unknown): string[] =>
    Array.isArray(v) ? v.filter((i): i is string => typeof i === "string") : [];
  const draftFieldValues = (
    v: unknown
  ): { categoryFieldId: string; value: string }[] =>
    Array.isArray(v)
      ? v.filter(
          (i): i is { categoryFieldId: string; value: string } =>
            typeof i === "object" &&
            i !== null &&
            typeof (i as any).categoryFieldId === "string"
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

  // Fetch category fields (tree with nested children) for dynamic form rendering
  const {
    data: categoryFieldsTree,
    isLoading: loadingFields,
    isFetching: fetchingFields,
    refetch: refetchCategoryFields,
  } = useCategoryFields(selectedCategoryId || initialData?.categoryId || "");

  const allCategoryFields = useMemo(
    () => flattenAllCategoryFields(categoryFieldsTree),
    [categoryFieldsTree]
  );

  const hasImageCategoryFields = useMemo(
    () => allCategoryFields.some((f) => f.type === CategoryFieldType.IMAGE),
    [allCategoryFields]
  );

  // Force refresh category fields when component mounts or category changes
  useEffect(() => {
    if (selectedCategoryId || initialData?.categoryId) {
      refetchCategoryFields();
    }
  }, [selectedCategoryId, initialData?.categoryId]);

  const { data: selectedCategory } = useCategory(
    selectedCategoryId || initialData?.categoryId || ""
  );
  const { data: selectedParentCategory } = useCategory(
    selectedCategory?.parentId || selectedParentCategoryId || ""
  );
  const { data: selectedCity } = useCityById(selectedCityId || "");

  const formConfig = useMemo(
    () =>
      resolveEffectiveFormConfig(selectedCategory, selectedParentCategory),
    [selectedCategory, selectedParentCategory]
  );

  const hydrationKey = initialData
    ? `${initialData.title ?? ""}|${initialData.categoryId ?? ""}|${initialData.cityId ?? ""}`
    : "";
  const hydratedKeyRef = useRef("");

  // Initialize formik
  const formik = useFormik({
    initialValues: {
      title: initialData?.title || draftStr(dv.title),
      nickname: initialData?.nickname || draftStr(dv.nickname),
      description: initialData?.description || draftStr(dv.description),
      price: initialData
        ? Number(initialData?.price ?? 0)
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
      // Dynamic field values (for all root + nested conditional fields)
      ...(allCategoryFields.reduce(
        (acc, field) => {
          const existingValue = (
            initialData?.fieldValues || draftFieldValues(dv.fieldValues)
          ).find((fv) => fv.categoryFieldId === field.id);
          acc[`field_${field.id}`] = existingValue?.value || "";
          return acc;
        },
        {} as Record<string, string>
      ) || {}),
    },
    validationSchema: Yup.lazy((values) => {
      const visible = collectVisibleCategoryFields(
        categoryFieldsTree,
        (values || {}) as Record<string, any>
      );
      return buildValidationSchema(
        visible,
        formConfig,
        hasImageCategoryFields
      );
    }),
    enableReinitialize:
      hydrationKey !== "" && hydrationKey !== hydratedKeyRef.current,
    onSubmit: (values) => {
      const visible = collectVisibleCategoryFields(
        categoryFieldsTree,
        values as Record<string, any>
      );

      // Build fieldValues from active/visible dynamic fields
      const fieldValues =
        visible
          .map((field) => ({
            categoryFieldId: field.id,
            value:
              (values[`field_${field.id}` as keyof typeof values] as string) ||
              "",
            type: field.type,
          }))
          .filter((fv) => fv.value.trim() !== "") || [];

      const categoryImageUrls = fieldValues
        .filter((fv) => fv.type === CategoryFieldType.IMAGE && fv.value)
        .map((fv) => fv.value);

      const effectiveImages =
        values.images && values.images.length > 0
          ? values.images
          : categoryImageUrls;

      const formData: UpdateAdRequest = {
        title: values.title.trim(),
        description: formConfig.hideDescription
          ? (values.description || "").trim()
          : values.description.trim(),
        price: formConfig.hidePrice
          ? undefined
          : Number.isFinite(Number(values.price))
            ? Number(values.price)
            : 0,
        currency: values.currency,
        condition: formConfig.hideCondition ? undefined : values.condition,
        categoryId: values.categoryId,
        images: effectiveImages,
        address: values.address?.trim(),
        contactPhone: values.contactPhone?.trim() || undefined,
        contactPhone2: values.contactPhone2?.trim() || null,
        contactEmail: values.contactEmail?.trim() || undefined,
        nickname: formConfig.hideSellerInfo
          ? values.nickname?.trim() || undefined
          : undefined,
        isNegotiable: formConfig.hidePrice ? false : values.isNegotiable,
        status: values.status,
        fieldValues: fieldValues.map(({ categoryFieldId, value }) => ({
          categoryFieldId,
          value,
        })),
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

  // Keep dynamic `field_*` keys in sync when the category (and its fields) changes
  useEffect(() => {
    if (!allCategoryFields || allCategoryFields.length === 0) {
      return;
    }
    const nextKeys = new Set(allCategoryFields.map((f) => `field_${f.id}`));
    const values = formik.values as Record<string, any>;
    const nextValues: Record<string, any> = { ...values };
    let changed = false;
    for (const key of Object.keys(values)) {
      if (key.startsWith("field_") && !nextKeys.has(key)) {
        delete nextValues[key];
        changed = true;
      }
    }
    for (const field of allCategoryFields) {
      const key = `field_${field.id}`;
      if (!(key in nextValues)) {
        const existing = initialData?.fieldValues?.find(
          (fv) => fv.categoryFieldId === field.id
        );
        nextValues[key] = existing?.value || "";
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
  }, [allCategoryFields]);

  useEffect(() => {
    if (selectedCategoryId) {
      formik.setFieldValue("categoryId", selectedCategoryId);
    }
    if (selectedCityId) {
      formik.setFieldValue("cityId", selectedCityId);
    }
  }, [selectedCategoryId, selectedCityId]);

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
    formik.setFieldValue("status", "DRAFT");
    formik.handleSubmit();
  };

  const handleImagesUploaded = (uploadedUrls: string[]) => {
    formik.setFieldValue("images", uploadedUrls);
  };

  const clearDescendantValues = (field: CategoryField) => {
    if (!field.children || field.children.length === 0) return;
    for (const child of field.children) {
      formik.setFieldValue(`field_${child.id}`, "");
      clearDescendantValues(child);
    }
  };

  const handleFieldValueChange = (field: CategoryField, value: string) => {
    const prevValue = (formik.values as any)[`field_${field.id}`];
    formik.setFieldValue(`field_${field.id}`, value);
    if (prevValue !== value && field.children && field.children.length > 0) {
      for (const child of field.children) {
        if (!isChildFieldActive(child, value)) {
          formik.setFieldValue(`field_${child.id}`, "");
          clearDescendantValues(child);
        }
      }
    }
  };

  const renderSingleFieldControl = (field: CategoryField) => {
    const fieldKey = `field_${field.id}`;
    const fieldValue = (formik.values as any)[fieldKey] || "";
    const fieldError =
      (formik.touched as any)[fieldKey] && (formik.errors as any)[fieldKey];

    switch (field.type) {
      case CategoryFieldType.IMAGE:
        return (
          <AppView key={field.id} style={{ marginBottom: spacing.md }}>
            <AdImageUploader
              label={field.label + (field.isRequired ? " *" : "")}
              maxImages={1}
              initialImages={fieldValue ? [fieldValue] : []}
              autoUpload={true}
              onImagesUploaded={(urls) =>
                handleFieldValueChange(field, urls[0] || "")
              }
            />
            {!!fieldError && typeof fieldError === "string" && (
              <AppText style={{ color: colors.error, marginTop: spacing.xs }}>
                {fieldError}
              </AppText>
            )}
          </AppView>
        );

      case CategoryFieldType.TEXT:
        return (
          <InputField
            key={field.id}
            label={field.label + (field.isRequired ? " *" : "")}
            value={fieldValue}
            onChangeText={(value) => handleFieldValueChange(field, value)}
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
            onChangeText={(value) => handleFieldValueChange(field, value)}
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
            onChangeText={(value) => handleFieldValueChange(field, value)}
            onBlur={() => formik.setFieldTouched(fieldKey)}
            placeholder={`Enter ${field.label.toLowerCase()}`}
            numberOfLines={4}
            error={fieldError}
            style={{ marginBottom: spacing.md }}
          />
        );

      case CategoryFieldType.SELECT:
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
                handleFieldValueChange(field, value.toString());
                setSelectModalVisible((prev) => ({
                  ...prev,
                  [field.id]: false,
                }));
              }}
              title={`Select ${field.label.toLowerCase()}`}
            />
          </AppView>
        );

      case CategoryFieldType.CHECKBOX: {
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
                handleFieldValueChange(field, selectedValues.join(","));
              }}
              multiple={true}
              title={`Select ${field.label.toLowerCase()}`}
            />
          </AppView>
        );
      }

      case CategoryFieldType.BOOLEAN:
        return (
          <AppView key={field.id} style={{ marginBottom: spacing.md }}>
            <ToggleSwitch
              label={field.label + (field.isRequired ? " *" : "")}
              value={fieldValue === "true"}
              onValueChange={(val) =>
                handleFieldValueChange(field, val ? "true" : "false")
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

  // Recursively render a field and any active 2nd/3rd+ level conditional sub-fields
  const renderDynamicFieldTree = (
    field: CategoryField,
    depth = 0
  ): React.ReactNode => {
    const parentRawValue = (formik.values as any)[`field_${field.id}`];
    const activeChildren = (field.children || []).filter((child) =>
      isChildFieldActive(child, parentRawValue)
    );

    return (
      <View
        key={field.id}
        style={
          depth > 0
            ? {
                marginLeft: spacing.sm,
                paddingLeft: spacing.sm,
                borderLeftWidth: 2,
                borderLeftColor: colors.primary,
              }
            : undefined
        }
      >
        {renderSingleFieldControl(field)}
        {activeChildren.map((child) =>
          renderDynamicFieldTree(child, depth + 1)
        )}
      </View>
    );
  };

  const imagesAreOptional = Boolean(
    formConfig.imagesOptional || hasImageCategoryFields
  );

  return (
    <>
      <KeyboardAvoidingView
        behavior={Platform.OS === "android" ? "height" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          style={{ flex: 1, backgroundColor: colors.background }}
          contentContainerStyle={{
            padding: spacing.md,
            paddingBottom: insets.bottom + spacing.lg,
          }}
          automaticallyAdjustKeyboardInsets={Platform.OS === "ios"}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onScrollBeginDrag={() => Keyboard.dismiss()}
        >
          <>
            {/* Images */}
            <AppView style={{ marginBottom: spacing.lg }}>
              <AdImageUploader
                label={
                  imagesAreOptional
                    ? "Images (Optional, Max 5)"
                    : "Images * (Max 5)"
                }
                maxImages={5}
                initialImages={formik.values.images}
                autoUpload={true}
                onImagesUploaded={handleImagesUploaded}
              />
              {formik.touched.images && formik.errors.images && (
                <AppText style={{ color: colors.error, marginTop: spacing.xs }}>
                  {formik.errors.images as string}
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
                  {formik.errors.categoryId as string}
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
                  {formik.errors.cityId as string}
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
                error={formik.touched.title && (formik.errors.title as string)}
                style={{ marginBottom: spacing.md }}
              />

              {formConfig.hideSellerInfo && (
                <InputField
                  label="Nickname (Displayed publicly instead of your real name)"
                  value={formik.values.nickname}
                  onChangeText={formik.handleChange("nickname")}
                  onBlur={formik.handleBlur("nickname")}
                  placeholder="E.g. SunnyHeart24 (optional)"
                  error={
                    formik.touched.nickname && (formik.errors.nickname as string)
                  }
                  style={{ marginBottom: spacing.md }}
                />
              )}

              {!formConfig.hideDescription && (
                <>
                  <RichTextArea
                    ref={richEditorRef}
                    label="Description *"
                    value={formik.values.description}
                    onChange={(text) =>
                      formik.setFieldValue("description", text)
                    }
                    placeholder="Describe your item in detail"
                    style={{ marginBottom: spacing.md }}
                  />
                  {formik.touched.description && formik.errors.description && (
                    <AppText
                      style={{ color: colors.error, marginTop: spacing.xs }}
                    >
                      {formik.errors.description as string}
                    </AppText>
                  )}
                </>
              )}
            </AppView>

            {/* Dynamic Category Fields (supports 2nd, 3rd+ level conditional fields and IMAGE fields) */}
            {formik.values.categoryId ? (
              loadingFields || fetchingFields || !categoryFieldsTree ? (
                <AppView style={{ marginBottom: spacing.lg }}>
                  <ActivityIndicator />
                </AppView>
              ) : categoryFieldsTree.length > 0 ? (
                <AppView style={{ marginBottom: spacing.lg }}>
                  {categoryFieldsTree.map((field) =>
                    renderDynamicFieldTree(field, 0)
                  )}
                </AppView>
              ) : null
            ) : null}

            {/* Pricing */}
            {!formConfig.hidePrice && (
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
                        Number.isFinite(Number(formik.values.price))
                          ? formik.values.price.toString()
                          : ""
                      }
                      onChangeText={formik.handleChange("price")}
                      onBlur={formik.handleBlur("price")}
                      placeholder="0.00"
                      keyboardType="decimal-pad"
                      error={
                        formik.touched.price && (formik.errors.price as string)
                      }
                    />
                  </View>
                </View>

                <AppText
                  variant="sm"
                  style={{ marginBottom: spacing.md, flex: 5 }}
                >
                  Set price to zero if you want to display{" "}
                  <AppText variant="sm" style={{ fontWeight: "bold" }}>
                    &quot;Contact for Price&quot;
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
            )}

            {/* Condition */}
            {!formConfig.hideCondition && (
              <AppView style={{ marginBottom: spacing.lg }}>
                <PlaceholderField
                  label="Condition"
                  placeholder="Select condition"
                  value={
                    formik.values.condition
                      ? conditionOptions.find(
                          (opt) => opt.value === formik.values.condition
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
                  <AppText
                    style={{ color: colors.error, marginTop: spacing.xs }}
                  >
                    {formik.errors.condition as string}
                  </AppText>
                )}
              </AppView>
            )}

            {/* Contact Information */}
            <AppView style={{ marginBottom: spacing.lg }}>
              <AppText variant="lg" style={{ marginBottom: spacing.xs }}>
                Contact Information
                {formConfig.contactOptional ? " (Optional)" : ""}
              </AppText>
              {formConfig.contactOptional && (
                <AppText
                  variant="xs"
                  style={{
                    color: colors.textLightGray,
                    marginBottom: spacing.md,
                  }}
                >
                  Contact details are optional for this category. Users can chat
                  with you in-app without seeing your phone number or email.
                </AppText>
              )}

              <InputField
                label="Address"
                value={formik.values.address}
                onChangeText={formik.handleChange("address")}
                onBlur={formik.handleBlur("address")}
                placeholder="Enter your address"
                maxLength={100}
                error={
                  formik.touched.address && (formik.errors.address as string)
                }
                style={{ marginBottom: spacing.md }}
              />

              <InputField
                label={
                  formConfig.contactOptional
                    ? "Contact Phone (Optional)"
                    : "Contact Phone"
                }
                value={formik.values.contactPhone}
                onChangeText={formik.handleChange("contactPhone")}
                onBlur={formik.handleBlur("contactPhone")}
                placeholder="+233..."
                keyboardType="phone-pad"
                error={
                  formik.touched.contactPhone &&
                  (formik.errors.contactPhone as string)
                }
                style={{ marginBottom: spacing.md }}
              />

              <InputField
                label="Second Contact Phone (optional)"
                value={formik.values.contactPhone2}
                onChangeText={formik.handleChange("contactPhone2")}
                onBlur={formik.handleBlur("contactPhone2")}
                placeholder="+233..."
                keyboardType="phone-pad"
                error={
                  formik.touched.contactPhone2 &&
                  (formik.errors.contactPhone2 as string)
                }
                style={{ marginBottom: spacing.md }}
              />

              <InputField
                label={
                  formConfig.contactOptional
                    ? "Contact Email (Optional)"
                    : "Contact Email *"
                }
                value={formik.values.contactEmail}
                onChangeText={formik.handleChange("contactEmail")}
                onBlur={formik.handleBlur("contactEmail")}
                placeholder="email@example.com"
                keyboardType="email-address"
                autoCapitalize="none"
                error={
                  formik.touched.contactEmail &&
                  (formik.errors.contactEmail as string)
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
              {!initialData && (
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
        renderItem={({ item }) => (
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
        renderItem={({ item }) => (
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
