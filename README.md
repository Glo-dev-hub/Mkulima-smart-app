# Mkulima Smart

**Mkulima Smart** is an agricultural information, produce marketplace, and expert consultation Progressive Web Application (PWA) built to connect small-scale farmers in Kenya with verified agricultural prices, produce buyers, practical agronomy resources, and qualified agricultural experts.

## Tech Stack
- **Frontend**: React 19, Vite, TypeScript, Tailwind CSS v4, Lucide Icons, React Router v7, Chart.js (`react-chartjs-2`)
- **Backend**: Firebase Authentication, Cloud Firestore (`ai-studio-18a44f99-5caf-4758-98bd-e36579235e70` database), Firebase Cloud Storage
- **PWA**: `vite-plugin-pwa` (Web App Manifest, Workbox precaching, offline educational guide caching, in-app install prompt)
- **Hosting**: Vercel (`dist` output, SPA rewrite rules in `vercel.json`)

## Project Structure
```text
src/
├── assets/images/        # Local agricultural imagery
├── components/           # Navbar, Footer, SafeImage, ConfirmDialog, PWAInstallButton, AgriAssistantWidget
├── context/              # AuthContext, ToastContext
├── dashboards/           # FarmerDashboard, BuyerDashboard, ExpertDashboard, AdminDashboard
├── data/                 # Clearly marked Demonstration Preview Data
├── firebase/             # Firebase SDK initialization and structured error handlers
├── hooks/                # usePWAInstall, useOnlineStatus
├── layouts/              # PublicLayout, DashboardLayout
├── pages/                # Landing, Auth, Onboarding, Marketplace, ProductDetails, MarketPrices, KnowledgeCenter, Consultations, Offline
├── services/             # firestoreService, storageService, agriAssistant
├── types/                # TypeScript schemas & Kenyan county/produce constants
└── utils/                # KSh formatters, CSV export, URL sanitization
```

## Local Setup
1. Install dependencies:
   ```bash
   npm install
   ```
2. Ensure `firebase-applet-config.json` (or `VITE_FIREBASE_*` environment variables) points to your Firebase project (`mkulima-smart-3a960`).
3. Start the development server:
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

## Firebase Console Checklist (`mkulima-smart-3a960`)
1. **Authentication**: Google Sign-In is configured. If you also want Email/Password registration & password reset active, enable **Email/Password** under **Firebase Console → Authentication → Sign-in method**.
2. **Authorized Domains**: Add your deployed Vercel domain (`*.vercel.app` or custom domain) under **Authentication → Settings → Authorized domains**.
3. **Cloud Storage**: Ensure Firebase Storage is initialized and deploy `storage.rules` (`firebase deploy --only storage`).
4. **Firestore Indexes**: Deploy composite indexes from `firestore.indexes.json` (`firebase deploy --only firestore:indexes`).
5. **Firebase App Check**: Register your production domain with reCAPTCHA Enterprise / v3 in **Firebase Console → App Check** after testing.

## Deploying to GitHub & Vercel
1. Push this repository to GitHub (`mkulima-smart`, `main` branch) without committing `.env` or private keys.
2. Import the `mkulima-smart` repository in Vercel (`npm run build`, output directory `dist`).
3. Add optional `VITE_FIREBASE_*` environment variables in Vercel Project Settings if overriding `firebase-applet-config.json`.
4. Add the live Vercel URL to Firebase Authentication's Authorized Domains.
