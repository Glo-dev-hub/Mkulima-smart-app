import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase/config';
import {
  BASELINE_ANNOUNCEMENTS,
  BASELINE_MARKETPLACE_PRODUCTS,
  BASELINE_MARKET_PRICES,
} from '../data/kenyanPresentationCatalog';
import { KENYAN_AGRI_REFERENCE_GUIDES } from '../data/kenyanAgriGuides';
import { logActivity } from './firestoreService';

export interface PresentationSeedResult {
  productsAdded: number;
  pricesAdded: number;
  articlesAdded: number;
  announcementsAdded: number;
}

function cleanSeedDocId(prefix: string, rawId: string): string {
  const clean = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 100);
  return `${prefix}-${clean}`.slice(0, 128);
}

/**
 * Safely seeds curated Kenyan agricultural records into Firestore using deterministic IDs.
 * Existing documents are never overwritten, so genuine user/admin edits are always preserved.
 */
export async function seedPresentationCatalogToFirestore(
  adminUid: string,
  adminName: string
): Promise<PresentationSeedResult> {
  const result: PresentationSeedResult = {
    productsAdded: 0,
    pricesAdded: 0,
    articlesAdded: 0,
    announcementsAdded: 0,
  };

  for (const item of BASELINE_MARKETPLACE_PRODUCTS) {
    const docId = cleanSeedDocId('seed', item.id || item.name);
    const ref = doc(db, 'products', docId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        sellerId: adminUid,
        sellerName: item.sellerName,
        name: item.name,
        category: item.category,
        quantity: item.quantity,
        unit: item.unit,
        priceKsh: item.priceKsh,
        county: item.county,
        location: item.location,
        description: item.description,
        status: 'available',
        imageUrls: item.imageUrls,
        reportedCount: 0,
        featuredOnHome: Boolean(item.featuredOnHome),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      result.productsAdded += 1;
    }
  }

  for (const price of BASELINE_MARKET_PRICES) {
    const docId = cleanSeedDocId('seed', price.id || `${price.commodity}-${price.county}`);
    const ref = doc(db, 'marketPrices', docId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        commodity: price.commodity,
        category: price.category,
        county: price.county,
        marketLocation: price.marketLocation,
        priceKsh: price.priceKsh,
        previousPriceKsh: price.previousPriceKsh ?? price.priceKsh,
        unit: price.unit,
        recordedDate: price.recordedDate,
        source: price.source,
        verified: price.verified,
        isDemo: price.isDemo,
        featuredOnHome: Boolean(price.featuredOnHome),
        createdBy: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      result.pricesAdded += 1;
    }
  }

  for (const guide of KENYAN_AGRI_REFERENCE_GUIDES) {
    const docId = cleanSeedDocId('seed', guide.id);
    const ref = doc(db, 'articles', docId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const payload: Record<string, unknown> = {
        title: guide.title,
        section: guide.section,
        topic: guide.topic,
        summary: guide.summary,
        content: guide.content,
        authorId: adminUid,
        authorName: adminName || guide.authorName,
        published: true,
        featuredOnHome: Boolean(guide.featuredOnHome),
        readTimeMinutes: guide.readTimeMinutes,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (guide.symptoms) payload.symptoms = guide.symptoms;
      if (guide.prevention) payload.prevention = guide.prevention;
      if (guide.control) payload.control = guide.control;
      if (guide.imageUrl) payload.imageUrl = guide.imageUrl;

      await setDoc(ref, payload);
      result.articlesAdded += 1;
    }
  }

  for (const notice of BASELINE_ANNOUNCEMENTS) {
    const docId = cleanSeedDocId('seed', notice.id || notice.title);
    const ref = doc(db, 'announcements', docId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        title: notice.title,
        message: notice.message,
        audience: notice.audience,
        authorId: adminUid,
        active: true,
        featuredOnHome: Boolean(notice.featuredOnHome),
        createdAt: serverTimestamp(),
      });
      result.announcementsAdded += 1;
    }
  }

  await logActivity({
    actorId: adminUid,
    action: 'Populated Kenyan Agricultural Catalog',
    details: `Added ${result.productsAdded} listings, ${result.pricesAdded} prices, ${result.articlesAdded} guides, ${result.announcementsAdded} notices`,
  });

  return result;
}
