import { LocationProvider, Route, Router, lazy } from 'preact-iso';
import { AppShell } from './AppShell';
import { NotFound } from './NotFound';
import { ArticlesPage } from '../features/articles/ArticlesPage';
import { FeedsPage } from '../features/feeds/FeedsPage';
import { AddFeedPage } from '../features/feeds/AddFeedSheet';
import { AddPlatformPage } from '../features/social/AddPlatformSheet';
import { FeedDetailPage } from '../features/feeds/FeedSheet';
import { WelcomePage } from '../features/onboarding/WelcomePage';
import { ReaderPage } from '../features/reader/ReaderPage';
import { SavedPage } from '../features/saved/SavedPage';
import { SearchPage } from '../features/search/SearchPage';
import { PrivacyPage, TermsPage } from '../features/legal/LegalPage';
import { SettingsPage } from '../features/settings/SettingsPage';
// Màn tài khoản ít dùng: tách chunk riêng.
const AccountPage = lazy(() => import('../features/account/AccountPage').then((m) => m.AccountPage));
const LoginPage = lazy(() => import('../features/account/LoginPage').then((m) => m.LoginPage));

export function App() {
  return (
    <LocationProvider>
      <AppShell>
        <Router>
          <Route path="/" component={ArticlesPage} />
          <Route path="/s/:stream/:id?" component={ArticlesPage} />
          <Route path="/a/:id" component={ReaderPage} />
          <Route path="/feeds" component={FeedsPage} />
          <Route path="/feeds/add" component={AddFeedPage} />
          <Route path="/feeds/add/platform" component={AddPlatformPage} />
          <Route path="/feeds/:id" component={FeedDetailPage} />
          <Route path="/welcome" component={WelcomePage} />
          <Route path="/saved" component={SavedPage} />
          <Route path="/search" component={SearchPage} />
          <Route path="/settings" component={SettingsPage} />
          <Route path="/login" component={LoginPage} />
          <Route path="/account" component={AccountPage} />
          <Route path="/privacy" component={PrivacyPage} />
          <Route path="/terms" component={TermsPage} />
          <Route default component={NotFound} />
        </Router>
      </AppShell>
    </LocationProvider>
  );
}
