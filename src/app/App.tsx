import { LocationProvider, Route, Router } from 'preact-iso';
import { AppShell } from './AppShell';
import { NotFound } from './NotFound';
import { ArticlesPage } from '../features/articles/ArticlesPage';
import { AddFeedPage, FeedsPage } from '../features/feeds/FeedsPage';
import { SavedPage } from '../features/saved/SavedPage';
import { SearchPage } from '../features/search/SearchPage';
import { SettingsPage } from '../features/settings/SettingsPage';

export function App() {
  return (
    <LocationProvider>
      <AppShell>
        <Router>
          <Route path="/" component={ArticlesPage} />
          <Route path="/s/:stream" component={ArticlesPage} />
          <Route path="/feeds" component={FeedsPage} />
          <Route path="/feeds/add" component={AddFeedPage} />
          <Route path="/saved" component={SavedPage} />
          <Route path="/search" component={SearchPage} />
          <Route path="/settings" component={SettingsPage} />
          <Route default component={NotFound} />
        </Router>
      </AppShell>
    </LocationProvider>
  );
}
