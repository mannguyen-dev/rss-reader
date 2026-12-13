import { LocationProvider, Route, Router } from 'preact-iso';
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
import { SettingsPage } from '../features/settings/SettingsPage';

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
          <Route default component={NotFound} />
        </Router>
      </AppShell>
    </LocationProvider>
  );
}
