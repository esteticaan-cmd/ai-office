export type Marketplace = 'WB' | 'OZON' | 'YANDEX' | 'OTHER';
export type Role = 'OWNER' | 'EDITOR' | 'VIEWER';
export type AssetKind = 'PRODUCT_PHOTO' | 'LOGO' | 'REFERENCE';
export type JobStatus = 'QUEUED' | 'GENERATING_SCRIPTS' | 'RENDERING' | 'DONE' | 'FAILED';
export type VariantStatus = 'QUEUED' | 'RENDERING' | 'READY' | 'FAILED';
export type Format =
  | 'UGC_SELFIE'
  | 'PRODUCT_DEMO'
  | 'UNBOXING'
  | 'BEFORE_AFTER'
  | 'POV'
  | 'TESTIMONIAL'
  | 'PROBLEM_SOLUTION'
  | 'TUTORIAL';

export type TrainingMethod =
  | 'FLUX_LORA_LOCAL'
  | 'FLUX_LORA_FAL'
  | 'HIGGSFIELD_SOUL_ID'
  | 'PULID_REFERENCE';

export type PersonaStatus = 'DRAFT' | 'TRAINING' | 'READY' | 'FAILED';
export type PersonaImageRole = 'TRAINING' | 'REFERENCE' | 'PREVIEW';

export interface PersonaImage {
  id: string;
  personaId: string;
  url: string;
  role: PersonaImageRole;
  caption: string | null;
}

export interface PersonaModel {
  id: string;
  brandId: string;
  name: string;
  bio: string | null;
  gender: string | null;
  ageRange: string | null;
  style: string | null;
  triggerWord: string;
  trainingMethod: TrainingMethod;
  status: PersonaStatus;
  loraUrl: string | null;
  error: string | null;
  createdAt: string;
  images?: PersonaImage[];
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  marketplace: Marketplace;
  brandVoice: string | null;
}

export interface Product {
  id: string;
  brandId: string;
  title: string;
  description: string;
  category: string | null;
  priceRub: number | null;
  marketplaceUrl: string | null;
  audience: string | null;
  keyBenefits: string | null;
  createdAt: string;
}

export interface Asset {
  id: string;
  productId: string;
  kind: AssetKind;
  url: string;
}

export interface Script {
  id: string;
  productId: string;
  format: Format;
  hookType: string;
  hook: string;
  body: string;
  cta: string | null;
  duration: number;
  voiceTag: string | null;
  createdAt: string;
}

export interface Variant {
  id: string;
  jobId: string;
  scriptId: string;
  status: VariantStatus;
  provider: string | null;
  videoUrl: string | null;
  thumbUrl: string | null;
  durationMs: number | null;
  error: string | null;
  script?: Script;
}

export interface Job {
  id: string;
  brandId: string;
  productId: string;
  status: JobStatus;
  totalCount: number;
  doneCount: number;
  failedCount: number;
  error: string | null;
  createdAt: string;
  product?: { id: string; title: string };
  variants?: Variant[];
}

export interface AuthResponse {
  accessToken: string;
}
