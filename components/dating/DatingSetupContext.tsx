import { createContext, useContext, useMemo, useState } from "react";
import type { DatingDocumentType } from "@/types/community";

type FaceTuple = [string, string, string];

type DraftState = {
  documentType: DatingDocumentType;
  documentNumber: string;
  consent: boolean;
  documentKey: string;
  documentUri: string;
  faceKeys: FaceTuple;
  faceUris: FaceTuple;
};

type DraftActions = {
  setDocumentType: (value: DatingDocumentType) => void;
  setDocumentNumber: (value: string) => void;
  setConsent: (value: boolean) => void;
  setDocument: (key: string, uri: string) => void;
  setFace: (index: 0 | 1 | 2, key: string, uri: string) => void;
  reset: () => void;
};

const EMPTY_FACES: FaceTuple = ["", "", ""];

const EMPTY: DraftState = {
  documentType: "NATIONAL_ID",
  documentNumber: "",
  consent: false,
  documentKey: "",
  documentUri: "",
  faceKeys: EMPTY_FACES,
  faceUris: EMPTY_FACES,
};

const DatingSetupContext = createContext<
  (DraftState & DraftActions) | null
>(null);

/**
 * Holds the ID and face-photo keys while the user moves through the three
 * setup routes. The server only accepts the full KYC payload at once, so the
 * earlier steps have to hand their uploads to the photo step.
 */
export function DatingSetupProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<DraftState>(EMPTY);

  const value = useMemo<DraftState & DraftActions>(
    () => ({
      ...state,
      setDocumentType: (documentType) =>
        setState((prev) => ({ ...prev, documentType })),
      setDocumentNumber: (documentNumber) =>
        setState((prev) => ({ ...prev, documentNumber })),
      setConsent: (consent) => setState((prev) => ({ ...prev, consent })),
      setDocument: (documentKey, documentUri) =>
        setState((prev) => ({ ...prev, documentKey, documentUri })),
      setFace: (index, key, uri) =>
        setState((prev) => {
          const faceKeys = [...prev.faceKeys] as FaceTuple;
          const faceUris = [...prev.faceUris] as FaceTuple;
          faceKeys[index] = key;
          faceUris[index] = uri;
          return { ...prev, faceKeys, faceUris };
        }),
      reset: () => setState(EMPTY),
    }),
    [state]
  );

  return (
    <DatingSetupContext.Provider value={value}>
      {children}
    </DatingSetupContext.Provider>
  );
}

export function useDatingSetupDraft() {
  const ctx = useContext(DatingSetupContext);
  if (!ctx) {
    throw new Error("useDatingSetupDraft must be used inside DatingSetupProvider");
  }
  return ctx;
}
