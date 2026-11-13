import type {
  AuthProvider,
  DocumentType,
  UserRole,
  VerificationStatus,
} from "./enums";

// Core User Types
export interface User {
  id: string;
  email?: string;
  username: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatar?: string;
  countryId?: string;
  isActive: boolean;
  isVerified: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  role?: UserRole;
  provider?: AuthProvider;
  providerId?: string;
  createdAt: string;
  updatedAt: string;
  sellerProfile?: SellerProfile;
  dateOfBirth?: string | null;
  termsAcceptedAt?: string;
  privacyPolicyAcceptedAt?: string;
}

export interface SellerProfile {
  id: string;
  userId: string;
  businessName: string;
  businessType: string;
  description?: string | null;
  isVerified: boolean;
  rating: number;
  totalReviews: number;
  socialMedia?: {
    facebook?: string;
    instagram?: string;
    twitter?: string;
    linkedin?: string;
  } | null;
  website?: string | null;
  createdAt?: string;
  updatedAt?: string;
  user?: User;
  verification?: SellerVerification | null;
}

export interface SellerStats {
  totalAds: number;
  activeAds: number;
  pendingAds: number;
  soldAds: number;
  suspendedAds: number;
  expiredAds: number;
  draftAds: number;
  totalViews: number;
  rating: number;
  totalReviews: number;
}

export interface SellerReview {
  id: string;
  sellerId: string;
  reviewerId: string;
  rating: number;
  comment?: string;
  createdAt: string;
  updatedAt: string;
  seller?: Partial<User>;
  reviewer?: Partial<User>;
}

export interface CreateSellerReview {
  sellerId: string;
  rating: number;
  comment?: string;
}

export type VerificationType = "INDIVIDUAL" | "BUSINESS";

export type BusinessDocumentType =
  | "BUSINESS_REGISTRATION"
  | "BUSINESS_LICENSE"
  | "TIN_CERTIFICATE"
  | "PROOF_OF_ADDRESS";

export interface BusinessDocument {
  type: BusinessDocumentType;
  url: string;
  label?: string;
}

export interface SubmitSellerVerificationV2Request {
  verificationType: VerificationType;
  documentType: DocumentType;
  documentNumber: string;
  fullName?: string;
  documentIssueDate?: string;
  documentExpiryDate?: string;
  address: string;
  documents: string[];
  businessRegistrationNumber?: string;
  tin?: string;
  businessAddress?: string;
  businessDocuments?: BusinessDocument[];
  facePhoto: string[];
  faceCapture?: Record<string, unknown>;
  sellerNotes?: string;
  consent: boolean;
}

export interface SellerVerification {
  id: string;
  documentType: DocumentType;
  documentNumber: string;
  fullName?: string | null;
  documentIssueDate?: string | null;
  documentExpiryDate?: string | null;
  address: string;
  sellerProfileId: string;
  verificationType?: VerificationType;
  documents: string[];
  businessRegistrationNumber?: string | null;
  tin?: string | null;
  businessAddress?: string | null;
  businessDocuments?: BusinessDocument[];
  facePhoto: string[];
  faceCapture?: Record<string, unknown> | null;
  livenessScore?: number | null;
  faceMatchScore?: number | null;
  status: VerificationStatus;
  reviewedBy?: string;
  reviewedAt?: string;
  notes?: string;
  decisionReason?: string | null;
  recommendations?: string | null;
  infoRequestMessage?: string | null;
  infoRequestedAt?: string | null;
  sellerNotes?: string | null;
  submittedAt?: string;
  expiresAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

// Request Types
export interface LoginRequest {
  email?: string;
  phone?: string;
  password: string;
}

export interface RegisterRequest {
  email?: string;
  phone?: string;
  username?: string;
  password: string;
  firstName: string;
  lastName: string;
  termsAccepted: boolean;
  privacyPolicyAccepted: boolean;
}

export interface UpdateProfileRequest {
  firstName?: string;
  lastName?: string;
  avatar?: string;
  phone?: string;
  dateOfBirth?: string | null;
  countryId?: string | null;
}

export interface CreateSellerProfileRequest {
  businessName: string;
  businessType: string;
  description?: string;
  website?: string;
  socialMedia?: {
    facebook?: string;
    instagram?: string;
    twitter?: string;
    linkedin?: string;
  };
}

export interface UpdateSellerProfileRequest extends Partial<CreateSellerProfileRequest> {}

export interface CreateVerificationRequest {
  sellerProfileId: string;
  documentType: DocumentType;
  documentNumber: string;
  fullName?: string;
  documentIssueDate?: string;
  documentExpiryDate?: string;
  address: string;
  documents: string[];
  facePhoto: string[];
  additionalNotes?: string;
}

// Response Types
export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  user: User;
  requires2FA?: boolean;
  requiresVerification?: boolean;
  message?: string;
  /** Present instead of `user` when the API asks for a 2FA OTP. */
  userId?: string;
  phone?: string;
}

export interface SocialData {
  provider: "GOOGLE" | "FACEBOOK" | "APPLE";
  accessToken: string | null;
  fullName?: {
    givenName: string;
    familyName: string;
  };
  termsAccepted?: boolean;
  privacyPolicyAccepted?: boolean;
}

// Legacy Types (for backward compatibility)
export type AccountProvider = AuthProvider;
