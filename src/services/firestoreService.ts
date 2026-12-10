import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase/config';
import { handleFirestoreError, OperationType } from '../firebase/errors';
import {
  ActivityLog,
  Announcement,
  Article,
  Bookmark,
  BuyerProfile,
  Consultation,
  ConsultationResponse,
  ConsultationStatus,
  DEFAULT_SITE_FRONTEND_CONFIG,
  Enquiry,
  ExpertProfile,
  FarmerProfile,
  MarketPrice,
  NotificationItem,
  Product,
  ProductStatus,
  ReportItem,
  SiteFrontendConfig,
  UserAccount,
  UserRole,
} from '../types';

// Helper to strip undefined values before Firestore writes
function cleanPayload<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = v;
    }
  }
  return out;
}

// --- USERS & PROFILES ---

export async function getUserAccount(uid: string): Promise<UserAccount | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserAccount) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserAccount(
  uid: string,
  payload: Omit<UserAccount, 'uid' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await setDoc(
      doc(db, 'users', uid),
      cleanPayload({
        ...payload,
        uid,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateUserAccount(
  uid: string,
  updates: Partial<Pick<UserAccount, 'fullName' | 'phone' | 'county' | 'subCounty' | 'photoUrl' | 'profileCompleted'>>
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(
      doc(db, 'users', uid),
      cleanPayload({
        ...updates,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getFarmerProfile(uid: string): Promise<FarmerProfile | null> {
  const path = `farmerProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'farmerProfiles', uid));
    return snap.exists() ? (snap.data() as FarmerProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveFarmerProfile(
  uid: string,
  data: Omit<FarmerProfile, 'uid' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const path = `farmerProfiles/${uid}`;
  try {
    if (isExisting) {
      await updateDoc(
        doc(db, 'farmerProfiles', uid),
        cleanPayload({
          ...data,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await setDoc(
        doc(db, 'farmerProfiles', uid),
        cleanPayload({
          ...data,
          uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function getBuyerProfile(uid: string): Promise<BuyerProfile | null> {
  const path = `buyerProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'buyerProfiles', uid));
    return snap.exists() ? (snap.data() as BuyerProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveBuyerProfile(
  uid: string,
  data: Omit<BuyerProfile, 'uid' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const path = `buyerProfiles/${uid}`;
  try {
    if (isExisting) {
      await updateDoc(
        doc(db, 'buyerProfiles', uid),
        cleanPayload({
          ...data,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await setDoc(
        doc(db, 'buyerProfiles', uid),
        cleanPayload({
          ...data,
          uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function getExpertProfile(uid: string): Promise<ExpertProfile | null> {
  const path = `expertProfiles/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'expertProfiles', uid));
    return snap.exists() ? (snap.data() as ExpertProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveExpertProfile(
  uid: string,
  data: Omit<ExpertProfile, 'uid' | 'verified' | 'createdAt' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const path = `expertProfiles/${uid}`;
  try {
    if (isExisting) {
      await updateDoc(
        doc(db, 'expertProfiles', uid),
        cleanPayload({
          ...data,
          updatedAt: serverTimestamp(),
        })
      );
    } else {
      await setDoc(
        doc(db, 'expertProfiles', uid),
        cleanPayload({
          ...data,
          uid,
          verified: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function listVerifiedExperts(): Promise<ExpertProfile[]> {
  const path = 'expertProfiles';
  try {
    const q = query(collection(db, path), where('verified', '==', true), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExpertProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteUserFirestoreRecords(uid: string, role: UserRole): Promise<void> {
  try {
    if (role === 'farmer') {
      await deleteDoc(doc(db, 'farmerProfiles', uid)).catch(() => {});
    } else if (role === 'buyer') {
      await deleteDoc(doc(db, 'buyerProfiles', uid)).catch(() => {});
    } else if (role === 'expert') {
      await deleteDoc(doc(db, 'expertProfiles', uid)).catch(() => {});
    }
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

// --- MARKETPLACE PRODUCTS ---

export async function listPublicProducts(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(
      collection(db, path),
      where('status', 'in', ['available', 'reserved', 'sold']),
      limit(60)
    );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
    return items.sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number })?.seconds ?? 0;
      const tb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listFarmerProducts(sellerId: string): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), where('sellerId', '==', sellerId), limit(60));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
    return items.sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number })?.seconds ?? 0;
      const tb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getProductById(productId: string): Promise<Product | null> {
  const path = `products/${productId}`;
  try {
    const snap = await getDoc(doc(db, 'products', productId));
    return snap.exists() ? { id: snap.id, ...(snap.data() as Omit<Product, 'id'>) } : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createProduct(
  payload: Omit<Product, 'id' | 'status' | 'reportedCount' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'products';
  try {
    const docRef = await addDoc(
      collection(db, path),
      cleanPayload({
        ...payload,
        status: 'available',
        reportedCount: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  productId: string,
  updates: Partial<
    Pick<
      Product,
      'name' | 'category' | 'quantity' | 'unit' | 'priceKsh' | 'county' | 'location' | 'description' | 'status' | 'imageUrls' | 'featuredOnHome'
    >
  >
): Promise<void> {
  const path = `products/${productId}`;
  try {
    await updateDoc(
      doc(db, 'products', productId),
      cleanPayload({
        ...updates,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function flagProduct(
  product: Product,
  reporterId: string,
  reason: string
): Promise<void> {
  if (!product.id) return;
  try {
    await addDoc(
      collection(db, 'reports'),
      cleanPayload({
        reportType: 'listing_flag',
        targetId: product.id,
        reason: reason.slice(0, 500),
        reporterId,
        status: 'open',
        createdAt: serverTimestamp(),
      })
    );
    await updateDoc(doc(db, 'products', product.id), {
      reportedCount: (product.reportedCount || 0) + 1,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `products/${product.id}`);
  }
}

// --- ENQUIRIES ---

export async function createEnquiry(
  payload: Omit<Enquiry, 'id' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'enquiries';
  try {
    const ref = await addDoc(
      collection(db, path),
      cleanPayload({
        ...payload,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await createNotification({
      userId: payload.sellerId,
      type: 'enquiry',
      title: `New Enquiry: ${payload.productName}`,
      message: `${payload.buyerName} requested ${payload.requestedQuantity}.`,
      link: '/dashboard/farmer',
    }).catch(() => {});
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listSellerEnquiries(sellerId: string): Promise<Enquiry[]> {
  const path = 'enquiries';
  try {
    const q = query(collection(db, path), where('sellerId', '==', sellerId), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Enquiry, 'id'>) }))
      .sort((a, b) => ((b.createdAt as { seconds?: number })?.seconds ?? 0) - ((a.createdAt as { seconds?: number })?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listBuyerEnquiries(buyerId: string): Promise<Enquiry[]> {
  const path = 'enquiries';
  try {
    const q = query(collection(db, path), where('buyerId', '==', buyerId), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Enquiry, 'id'>) }))
      .sort((a, b) => ((b.createdAt as { seconds?: number })?.seconds ?? 0) - ((a.createdAt as { seconds?: number })?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function replyToEnquiry(
  enquiryId: string,
  buyerId: string,
  productName: string,
  sellerReply: string
): Promise<void> {
  const path = `enquiries/${enquiryId}`;
  try {
    await updateDoc(doc(db, 'enquiries', enquiryId), {
      status: 'responded',
      sellerReply,
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      userId: buyerId,
      type: 'enquiry',
      title: `Farmer Replied: ${productName}`,
      message: sellerReply.slice(0, 140),
      link: '/dashboard/buyer',
    }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function closeEnquiry(enquiryId: string): Promise<void> {
  const path = `enquiries/${enquiryId}`;
  try {
    await updateDoc(doc(db, 'enquiries', enquiryId), {
      status: 'closed',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- MARKET PRICES ---

export async function listMarketPrices(): Promise<MarketPrice[]> {
  const path = 'marketPrices';
  try {
    const q = query(collection(db, path), orderBy('recordedDate', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MarketPrice, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createMarketPrice(
  payload: Omit<MarketPrice, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'marketPrices';
  try {
    const ref = await addDoc(
      collection(db, path),
      cleanPayload({
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateMarketPrice(
  priceId: string,
  updates: Partial<
    Pick<
      MarketPrice,
      'commodity' | 'category' | 'county' | 'marketLocation' | 'priceKsh' | 'previousPriceKsh' | 'unit' | 'recordedDate' | 'source' | 'verified' | 'isDemo' | 'featuredOnHome'
    >
  >
): Promise<void> {
  const path = `marketPrices/${priceId}`;
  try {
    await updateDoc(
      doc(db, 'marketPrices', priceId),
      cleanPayload({
        ...updates,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMarketPrice(priceId: string): Promise<void> {
  const path = `marketPrices/${priceId}`;
  try {
    await deleteDoc(doc(db, 'marketPrices', priceId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- ARTICLES & BOOKMARKS ---

export async function listPublishedArticles(): Promise<Article[]> {
  const path = 'articles';
  try {
    const q = query(collection(db, path), where('published', '==', true), limit(80));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Article, 'id'>) }))
      .sort((a, b) => ((b.createdAt as { seconds?: number })?.seconds ?? 0) - ((a.createdAt as { seconds?: number })?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllArticlesAdmin(): Promise<Article[]> {
  const path = 'articles';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Article, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createArticle(
  payload: Omit<Article, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'articles';
  try {
    const ref = await addDoc(
      collection(db, path),
      cleanPayload({
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateArticle(
  articleId: string,
  updates: Partial<
    Pick<
      Article,
      'title' | 'section' | 'topic' | 'summary' | 'content' | 'symptoms' | 'prevention' | 'control' | 'imageUrl' | 'featuredOnHome' | 'published' | 'readTimeMinutes'
    >
  >
): Promise<void> {
  const path = `articles/${articleId}`;
  try {
    await updateDoc(
      doc(db, 'articles', articleId),
      cleanPayload({
        ...updates,
        updatedAt: serverTimestamp(),
      })
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteArticle(articleId: string): Promise<void> {
  const path = `articles/${articleId}`;
  try {
    await deleteDoc(doc(db, 'articles', articleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function listUserBookmarks(userId: string): Promise<Bookmark[]> {
  const path = 'bookmarks';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Bookmark, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleBookmark(
  userId: string,
  article: Article,
  existingBookmark?: Bookmark
): Promise<boolean> {
  if (!article.id) return false;
  try {
    if (existingBookmark?.id) {
      await deleteDoc(doc(db, 'bookmarks', existingBookmark.id));
      return false;
    }
    await addDoc(
      collection(db, 'bookmarks'),
      cleanPayload({
        userId,
        articleId: article.id,
        articleTitle: article.title.slice(0, 180),
        section: article.section,
        createdAt: serverTimestamp(),
      })
    );
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'bookmarks');
  }
}

// --- CONSULTATIONS ---

export async function createConsultation(
  payload: Omit<Consultation, 'id' | 'status' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const path = 'consultations';
  try {
    const ref = await addDoc(
      collection(db, path),
      cleanPayload({
        ...payload,
        status: 'Pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listFarmerConsultations(farmerId: string): Promise<Consultation[]> {
  const path = 'consultations';
  try {
    const q = query(collection(db, path), where('farmerId', '==', farmerId), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Consultation, 'id'>) }))
      .sort((a, b) => ((b.createdAt as { seconds?: number })?.seconds ?? 0) - ((a.createdAt as { seconds?: number })?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listExpertConsultations(): Promise<Consultation[]> {
  const path = 'consultations';
  try {
    const q = query(collection(db, path), limit(80));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Consultation, 'id'>) }))
      .sort((a, b) => ((b.createdAt as { seconds?: number })?.seconds ?? 0) - ((a.createdAt as { seconds?: number })?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateConsultationStatus(
  consultationId: string,
  updates: {
    status: ConsultationStatus;
    assignedExpertId?: string;
    assignedExpertName?: string;
  },
  farmerId?: string,
  title?: string
): Promise<void> {
  const path = `consultations/${consultationId}`;
  try {
    await updateDoc(
      doc(db, 'consultations', consultationId),
      cleanPayload({
        ...updates,
        updatedAt: serverTimestamp(),
      })
    );
    if (farmerId) {
      await createNotification({
        userId: farmerId,
        type: 'consultation',
        title: `Consultation ${updates.status}`,
        message: title ? `Update on "${title}"` : 'Your consultation status was updated.',
        link: '/consultations',
      }).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listConsultationResponses(
  consultationId: string,
  farmerIdForQuery?: string
): Promise<ConsultationResponse[]> {
  const path = 'consultationResponses';
  try {
    const q = farmerIdForQuery
      ? query(
          collection(db, path),
          where('consultationId', '==', consultationId),
          where('farmerId', '==', farmerIdForQuery),
          limit(60)
        )
      : query(collection(db, path), where('consultationId', '==', consultationId), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ConsultationResponse, 'id'>) }))
      .sort((a, b) => ((a.createdAt as { seconds?: number })?.seconds ?? 0) - ((b.createdAt as { seconds?: number })?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addConsultationResponse(
  payload: Omit<ConsultationResponse, 'id' | 'createdAt'>,
  consultationTitle: string
): Promise<string> {
  const path = 'consultationResponses';
  try {
    const ref = await addDoc(
      collection(db, path),
      cleanPayload({
        ...payload,
        createdAt: serverTimestamp(),
      })
    );
    if (payload.authorRole !== 'farmer') {
      await createNotification({
        userId: payload.farmerId,
        type: 'consultation',
        title: `Expert Response: ${consultationTitle}`,
        message: payload.message.slice(0, 140),
        link: '/consultations',
      }).catch(() => {});
    }
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

// --- NOTIFICATIONS & ANNOUNCEMENTS ---

export async function listUserNotifications(userId: string): Promise<NotificationItem[]> {
  const path = 'notifications';
  try {
    const q = query(collection(db, path), where('userId', '==', userId), limit(40));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<NotificationItem, 'id'>) }))
      .sort((a, b) => ((b.createdAt as { seconds?: number })?.seconds ?? 0) - ((a.createdAt as { seconds?: number })?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createNotification(
  payload: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>
): Promise<string> {
  const path = 'notifications';
  try {
    const ref = await addDoc(
      collection(db, path),
      cleanPayload({
        ...payload,
        read: false,
        createdAt: serverTimestamp(),
      })
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  const path = `notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { read: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listActiveAnnouncements(): Promise<Announcement[]> {
  const path = 'announcements';
  try {
    const q = query(collection(db, path), where('active', '==', true), limit(20));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) }))
      .sort((a, b) => ((b.createdAt as { seconds?: number })?.seconds ?? 0) - ((a.createdAt as { seconds?: number })?.seconds ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllAnnouncementsAdmin(): Promise<Announcement[]> {
  const path = 'announcements';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createAnnouncement(
  payload: Omit<Announcement, 'id' | 'createdAt'>
): Promise<string> {
  const path = 'announcements';
  try {
    const ref = await addDoc(
      collection(db, path),
      cleanPayload({
        ...payload,
        createdAt: serverTimestamp(),
      })
    );
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAnnouncement(
  id: string,
  updates: Partial<Pick<Announcement, 'title' | 'message' | 'audience' | 'active' | 'featuredOnHome'>>
): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await updateDoc(doc(db, 'announcements', id), cleanPayload(updates));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAnnouncement(id: string): Promise<void> {
  const path = `announcements/${id}`;
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- ADMIN OPERATIONS ---

export async function listAllUsersAdmin(): Promise<UserAccount[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserAccount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllExpertsAdmin(): Promise<ExpertProfile[]> {
  const path = 'expertProfiles';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ExpertProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllEnquiriesAdmin(): Promise<Enquiry[]> {
  const path = 'enquiries';
  try {
    const q = query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Enquiry, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllReportsAdmin(): Promise<ReportItem[]> {
  const path = 'reports';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReportItem, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listActivityLogsAdmin(): Promise<ActivityLog[]> {
  const path = 'activityLogs';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function logActivity(
  payload: Omit<ActivityLog, 'id' | 'createdAt'>
): Promise<void> {
  const path = 'activityLogs';
  try {
    await addDoc(
      collection(db, path),
      cleanPayload({
        ...payload,
        createdAt: serverTimestamp(),
      })
    );
  } catch {
    // Non-blocking audit log
  }
}

export async function toggleUserAccountStatus(
  targetUid: string,
  newStatus: 'active' | 'suspended',
  actorId: string
): Promise<void> {
  const path = `users/${targetUid}`;
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      status: newStatus,
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorId,
      action: `User ${newStatus}`,
      targetCollection: 'users',
      targetId: targetUid,
      details: `Account status changed to ${newStatus}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function verifyExpertProfile(
  expertUid: string,
  verified: boolean,
  actorId: string
): Promise<void> {
  const path = `expertProfiles/${expertUid}`;
  try {
    await updateDoc(doc(db, 'expertProfiles', expertUid), {
      verified,
      updatedAt: serverTimestamp(),
    });
    await createNotification({
      userId: expertUid,
      type: 'announcement',
      title: verified ? 'Expert Profile Verified' : 'Expert Verification Revoked',
      message: verified
        ? 'Your agricultural expert credentials have been verified by Mkulima Smart administration.'
        : 'Your expert verification status was updated.',
      link: '/consultations',
    }).catch(() => {});
    await logActivity({
      actorId,
      action: verified ? 'Verified Expert' : 'Unverified Expert',
      targetCollection: 'expertProfiles',
      targetId: expertUid,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminSetProductStatus(
  productId: string,
  status: ProductStatus,
  actorId: string
): Promise<void> {
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorId,
      action: `Set Listing ${status}`,
      targetCollection: 'products',
      targetId: productId,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resolveReport(reportId: string, status: 'reviewed' | 'resolved'): Promise<void> {
  const path = `reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'reports', reportId), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// --- FRONTEND CONFIGURATION (ADMIN-CONTROLLED) ---

export async function getSiteFrontendConfig(): Promise<SiteFrontendConfig> {
  const path = 'siteConfig/frontend';
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'frontend'));
    if (!snap.exists()) {
      return DEFAULT_SITE_FRONTEND_CONFIG;
    }
    return {
      ...DEFAULT_SITE_FRONTEND_CONFIG,
      ...(snap.data() as Partial<SiteFrontendConfig>),
    };
  } catch {
    return DEFAULT_SITE_FRONTEND_CONFIG;
  }
}

export async function saveSiteFrontendConfig(
  adminUid: string,
  config: Omit<SiteFrontendConfig, 'updatedBy' | 'updatedAt'>
): Promise<void> {
  const path = 'siteConfig/frontend';
  try {
    await setDoc(
      doc(db, 'siteConfig', 'frontend'),
      cleanPayload({
        ...config,
        updatedBy: adminUid,
        updatedAt: serverTimestamp(),
      })
    );
    await logActivity({
      actorId: adminUid,
      action: 'Updated Frontend Display Config',
      targetCollection: 'siteConfig',
      targetId: 'frontend',
      details: 'Updated public homepage sections, copy, and display limits',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
