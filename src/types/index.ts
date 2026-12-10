export type UserRole = 'farmer' | 'buyer' | 'expert' | 'admin';
export type AccountStatus = 'active' | 'suspended';
export type ProductStatus = 'available' | 'reserved' | 'sold' | 'removed';
export type EnquiryStatus = 'pending' | 'responded' | 'closed';
export type ConsultationStatus = 'Pending' | 'Assigned' | 'In Progress' | 'Answered' | 'Closed';

export type MarketPriceCategory =
  | 'Cereals'
  | 'Legumes'
  | 'Vegetables'
  | 'Fruits'
  | 'Dairy products'
  | 'Livestock and livestock products';

export type KnowledgeSection =
  | 'Crop Production'
  | 'Livestock Management'
  | 'Pests and Diseases'
  | 'Soil and Farm Management';

export interface UserAccount {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  county: string;
  subCounty?: string;
  photoUrl?: string;
  status: AccountStatus;
  profileCompleted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FarmerProfile {
  uid: string;
  fullName: string;
  phone: string;
  county: string;
  subCounty: string;
  farmingCategory: string;
  farmSizeAcres?: number;
  photoUrl?: string;
  bio?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BuyerProfile {
  uid: string;
  businessName: string;
  phone: string;
  county: string;
  operatingLocation: string;
  producePurchased: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpertProfile {
  uid: string;
  fullName: string;
  specialty: string;
  qualifications: string;
  county: string;
  yearsExperience?: number;
  verified: boolean;
  bio?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id?: string;
  sellerId: string;
  sellerName: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  priceKsh: number;
  county: string;
  location: string;
  description: string;
  status: ProductStatus;
  imageUrls: string[];
  reportedCount: number;
  featuredOnHome?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Enquiry {
  id?: string;
  productId: string;
  productName: string;
  sellerId: string;
  sellerName: string;
  buyerId: string;
  buyerName: string;
  buyerContact: string;
  requestedQuantity: string;
  message: string;
  status: EnquiryStatus;
  sellerReply?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MarketPrice {
  id?: string;
  commodity: string;
  category: MarketPriceCategory;
  county: string;
  marketLocation: string;
  priceKsh: number;
  previousPriceKsh?: number;
  unit: string;
  recordedDate: string;
  source: string;
  verified: boolean;
  isDemo: boolean;
  featuredOnHome?: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Article {
  id?: string;
  title: string;
  section: KnowledgeSection;
  topic: string;
  summary: string;
  content: string;
  symptoms?: string;
  prevention?: string;
  control?: string;
  imageUrl?: string;
  featuredOnHome?: boolean;
  authorId: string;
  authorName: string;
  published: boolean;
  readTimeMinutes: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Consultation {
  id?: string;
  farmerId: string;
  farmerName: string;
  county: string;
  topic: string;
  title: string;
  description: string;
  imageUrls: string[];
  status: ConsultationStatus;
  assignedExpertId?: string;
  assignedExpertName?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConsultationResponse {
  id?: string;
  consultationId: string;
  farmerId: string;
  authorId: string;
  authorName: string;
  authorRole: 'farmer' | 'expert' | 'admin';
  message: string;
  createdAt?: unknown;
}

export interface NotificationItem {
  id?: string;
  userId: string;
  type: 'enquiry' | 'consultation' | 'listing' | 'announcement';
  title: string;
  message: string;
  link?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface Announcement {
  id?: string;
  title: string;
  message: string;
  audience: 'all' | 'farmers' | 'buyers' | 'experts';
  authorId: string;
  active: boolean;
  featuredOnHome?: boolean;
  createdAt?: unknown;
}

export interface ReportItem {
  id?: string;
  reportType: 'listing_flag' | 'admin_export';
  targetId?: string;
  reason: string;
  reporterId: string;
  status: 'open' | 'reviewed' | 'resolved';
  createdAt?: unknown;
}

export interface ActivityLog {
  id?: string;
  actorId: string;
  action: string;
  targetCollection?: string;
  targetId?: string;
  details?: string;
  createdAt?: unknown;
}

export interface Bookmark {
  id?: string;
  userId: string;
  articleId: string;
  articleTitle: string;
  section?: string;
  createdAt?: unknown;
}

export const KENYA_COUNTIES = [
  'Baringo', 'Bomet', 'Bungoma', 'Busia', 'Elgeyo-Marakwet', 'Embu', 'Garissa',
  'Homa Bay', 'Isiolo', 'Kajiado', 'Kakamega', 'Kericho', 'Kiambu', 'Kilifi',
  'Kirinyaga', 'Kisii', 'Kisumu', 'Kitui', 'Kwale', 'Laikipia', 'Lamu', 'Machakos',
  'Makueni', 'Mandera', 'Marsabit', 'Meru', 'Migori', 'Mombasa', 'Murang\'a',
  'Nairobi', 'Nakuru', 'Nandi', 'Narok', 'Nyamira', 'Nyandarua', 'Nyeri',
  'Samburu', 'Siaya', 'Taita-Taveta', 'Tana River', 'Tharaka-Nithi', 'Trans Nzoia',
  'Turkana', 'Uasin Gishu', 'Vihiga', 'Wajir', 'West Pokot'
];

export const PRODUCE_CATEGORIES = [
  'Cereals & Grains',
  'Legumes & Pulses',
  'Fresh Vegetables',
  'Fruits & Avocados',
  'Dairy & Eggs',
  'Livestock & Poultry',
  'Roots & Tubers',
  'Cash Crops & Herbs'
];

export const FARMING_CATEGORIES = [
  'Maize & Cereals',
  'Horticulture & Vegetables',
  'Fruit Orchards (Avocado, Mango, Macadamia)',
  'Dairy Farming',
  'Poultry & Livestock',
  'Mixed Smallholder Farming',
  'Legumes & Pulses'
];

export const MEASUREMENT_UNITS = [
  'kg',
  '90kg bag',
  '50kg bag',
  'crate',
  'litre',
  'tray (30 eggs)',
  'bunch',
  'head / animal',
  'tonne'
];

export const MARKET_PRICE_CATEGORIES: MarketPriceCategory[] = [
  'Cereals',
  'Legumes',
  'Vegetables',
  'Fruits',
  'Dairy products',
  'Livestock and livestock products'
];

export const KNOWLEDGE_SECTIONS: KnowledgeSection[] = [
  'Crop Production',
  'Livestock Management',
  'Pests and Diseases',
  'Soil and Farm Management'
];

export const CONSULTATION_TOPICS = [
  'Crop Pests & Insects',
  'Plant Diseases & Blight',
  'Soil Fertility & Fertilizer',
  'Irrigation & Water Management',
  'Dairy & Cattle Health',
  'Poultry & Goat Management',
  'Seed Selection & Planting',
  'Post-Harvest Storage'
];

export interface SiteFrontendConfig {
  heroEyebrow: string;
  heroHeadline: string;
  heroSubheadline: string;
  heroPrimaryCta: string;
  heroSecondaryCta: string;
  aboutTitle: string;
  aboutBody: string;
  announcementsSectionTitle: string;
  marketplaceSectionTitle: string;
  pricesSectionTitle: string;
  knowledgeSectionTitle: string;
  showAnnouncementsSection: boolean;
  showAboutSection: boolean;
  showFeaturesSection: boolean;
  showMarketplaceSection: boolean;
  showMarketPricesSection: boolean;
  showKnowledgeSection: boolean;
  showExpertsSection: boolean;
  showConsultationCta: boolean;
  maxMarketplaceItems: number;
  maxPriceItems: number;
  maxKnowledgeItems: number;
  updatedBy?: string;
  updatedAt?: unknown;
}

export const DEFAULT_SITE_FRONTEND_CONFIG: SiteFrontendConfig = {
  heroEyebrow: 'Kenyan Agricultural Information & Market Access',
  heroHeadline: 'SMARTER FARMING. BETTER MARKETS. STRONGER FARMERS.',
  heroSubheadline:
    'Empowering farmers with agricultural knowledge, market opportunities and access to expert advice.',
  heroPrimaryCta: 'Explore Marketplace',
  heroSecondaryCta: 'Get Started',
  aboutTitle: 'Closing the Gap Between Farm Gate and Market Demand',
  aboutBody:
    'Small-scale farmers across Kenya produce quality food every season, yet lose income to opaque broker pricing, late pest identification, and limited access to verified buyers. Mkulima Smart unites produce discovery, county market price records, practical agronomy guides, and direct agricultural expert consultations in one fast, mobile-ready platform.',
  announcementsSectionTitle: 'Latest Advisories & Platform Updates',
  marketplaceSectionTitle: 'Fresh Farm Produce Listings',
  pricesSectionTitle: 'County Commodity Benchmarks',
  knowledgeSectionTitle: 'Practical Farm Guides',
  showAnnouncementsSection: true,
  showAboutSection: true,
  showFeaturesSection: true,
  showMarketplaceSection: true,
  showMarketPricesSection: true,
  showKnowledgeSection: true,
  showExpertsSection: true,
  showConsultationCta: true,
  maxMarketplaceItems: 3,
  maxPriceItems: 5,
  maxKnowledgeItems: 4,
};

export const BOOTSTRAP_ADMIN_EMAIL = 'glorybosire34@gmail.com';
