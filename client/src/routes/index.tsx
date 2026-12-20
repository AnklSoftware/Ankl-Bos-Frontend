import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import {
  Login,
  VerifyEmail,
  Registration,
  ResetPassword,
  TwoFactorScreen,
  TwoFactorSetupScreen,
  RequestPasswordReset,
} from '~/components/Auth';
import { ANKL_FEATURES } from '~/components/Ankl/ComingSoon'; // [ANKL overlay]
import { OAuthSuccess, OAuthError } from '~/components/OAuth';
import { AuthContextProvider } from '~/hooks/AuthContext';
import { importWithRecovery } from '~/lib/assets/lazy';
import RouteErrorBoundary from './RouteErrorBoundary';
import ChannelLinkRoute from './ChannelLinkRoute';
import StartupLayout from './Layouts/Startup';
import { codeSetupRoute } from './CodeSetup';
import LoginLayout from './Layouts/Login';
import dashboardRoutes from './Dashboard';
import WithRum from '~/lib/rum/WithRum';
import ShareEntry from './ShareEntry';
import ChatRoute from './ChatRoute';
import Root from './Root';

const AuthLayout = () => (
  <AuthContextProvider>
    <WithRum>
      <Outlet />
    </WithRum>
  </AuthContextProvider>
);

const loadInlinePromptsView = () =>
  importWithRecovery(() => import('~/components/Prompts/layouts/InlinePromptsView')).then((m) => ({
    Component: m.default,
  }));

const loadSkillsView = () =>
  importWithRecovery(() => import('~/components/Skills/layouts/SkillsView')).then((m) => ({
    Component: m.default,
  }));

const loadInsightsView = () =>
  importWithRecovery(() => import('~/components/Insights')).then((m) => ({
    Component: m.default,
  }));

const loadProjectsView = () =>
  importWithRecovery(() => import('~/components/Projects')).then((m) => ({
    Component: m.ProjectsView,
  }));

const loadProjectWorkspace = () =>
  importWithRecovery(() => import('~/components/Projects')).then((m) => ({
    Component: m.ProjectWorkspace,
  }));

/** These render messages (search results and reviewed conversations) or the agent marketplace,
 *  none of which a fresh chat shows, so they load when first visited; `ShareEntry` does the
 *  same for shared links. */
const loadResponseReview = () =>
  importWithRecovery(() => import('./ResponseReviewRoute')).then((m) => ({
    Component: m.default,
  }));

const loadSearch = () =>
  importWithRecovery(() => import('./Search')).then((m) => ({ Component: m.default }));

const loadMarketplace = () =>
  importWithRecovery(() => import('./Marketplace')).then((m) => ({ Component: m.default }));

/** [ANKL overlay] Static "coming soon" page for the ANKL_BOS Muse-spine nav. */
const loadComingSoon = () =>
  importWithRecovery(() => import('~/components/Ankl/ComingSoon')).then((m) => ({
    Component: m.default,
  }));

/** [ANKL] The ANKL Home — the business-life home base at the home icon. */
const loadHomeView = () =>
  importWithRecovery(() => import('~/components/Ankl/Home/HomeView')).then((m) => ({
    Component: m.default,
  }));

/** [ANKL overlay] MVP surfaces — real views (fixture-backed) replacing the stubs. */
const loadSpacesView = () =>
  importWithRecovery(() => import('~/components/Ankl/SpacesView')).then((m) => ({
    Component: m.default,
  }));
const loadActivityView = () =>
  importWithRecovery(() => import('~/components/Ankl/ActivityView')).then((m) => ({
    Component: m.default,
  }));
const loadIdeasView = () =>
  importWithRecovery(() => import('~/components/Ankl/IdeasView')).then((m) => ({
    Component: m.default,
  }));
/** [ANKL] Connections / business-logic Library — list + search + owner save. */
const loadLibraryView = () =>
  importWithRecovery(() => import('~/components/Ankl/LibraryView')).then((m) => ({
    Component: m.default,
  }));
/** [ANKL] Decision log + memory panel, behind the Clipboard rail item. */
const loadDecisionsView = () =>
  importWithRecovery(() => import('~/components/Ankl/Decisions/View')).then((m) => ({
    Component: m.default,
  }));
/** [ANKL] Agent Builder: list, draft/edit, and human-click approve. */
const loadAgentsView = () =>
  importWithRecovery(() => import('~/components/Ankl/Agents/View')).then((m) => ({
    Component: m.default,
  }));
/** [ANKL overlay] Dev-only unauthenticated gallery of the MVP surfaces. */
const loadDevSurfaces = () =>
  importWithRecovery(() => import('~/components/Ankl/DevSurfacesGallery')).then((m) => ({
    Component: m.default,
  }));

/** [ANKL overlay] Paths whose coming-soon stub is now a real fixture-backed view. */
const ANKL_SURFACE_LOADERS: Record<string, typeof loadComingSoon> = {
  spaces: loadSpacesView,
  activity: loadActivityView,
  ideas: loadIdeasView,
  decisions: loadDecisionsView,
  'build-agent': loadAgentsView,
  library: loadLibraryView, // [ANKL] Connections/business-logic library (live surface)
};

const baseEl = document.querySelector('base');
const baseHref = baseEl?.getAttribute('href') || '/';

export const router = createBrowserRouter(
  [
    {
      path: 'responses/:responseId/review',
      lazy: loadResponseReview,
      errorElement: <RouteErrorBoundary />,
    },
    {
      path: 'channels/link',
      element: <ChannelLinkRoute />,
      errorElement: <RouteErrorBoundary />,
    },
    {
      path: 'share/:shareId',
      element: <ShareEntry />,
      errorElement: <RouteErrorBoundary />,
    },
    /** [ANKL overlay] Dev-only preview of the MVP surfaces (no auth), for verification.
     *  Gated to dev builds via import.meta.env.DEV — never registered in production. */
    ...(import.meta.env.DEV
      ? [
          {
            path: 'ankl-dev/surfaces',
            lazy: loadDevSurfaces,
            errorElement: <RouteErrorBoundary />,
          },
        ]
      : []),
    {
      path: 'oauth',
      errorElement: <RouteErrorBoundary />,
      children: [
        {
          path: 'success',
          element: <OAuthSuccess />,
        },
        {
          path: 'error',
          element: <OAuthError />,
        },
      ],
    },
    {
      path: '/',
      element: <StartupLayout />,
      errorElement: <RouteErrorBoundary />,
      children: [
        {
          path: 'register',
          element: <Registration />,
        },
        {
          path: 'forgot-password',
          element: <RequestPasswordReset />,
        },
        {
          path: 'reset-password',
          element: <ResetPassword />,
        },
      ],
    },
    {
      path: 'verify',
      element: <VerifyEmail />,
      errorElement: <RouteErrorBoundary />,
    },
    {
      element: <AuthLayout />,
      errorElement: <RouteErrorBoundary />,
      children: [
        {
          errorElement: <RouteErrorBoundary />,
          children: [
            {
              path: '/',
              element: <LoginLayout />,
              children: [
                {
                  path: 'login',
                  element: <Login />,
                },
                {
                  path: 'login/2fa',
                  element: <TwoFactorScreen />,
                },
                {
                  path: 'login/2fa/setup',
                  element: <TwoFactorSetupScreen />,
                },
              ],
            },
            dashboardRoutes,
            codeSetupRoute,
            {
              path: '/',
              element: <Root />,
              children: [
                {
                  /** [ANKL] Land on the Home, not a blank chat. */
                  index: true,
                  element: <Navigate to="/home" replace={true} />,
                },
                {
                  /** [ANKL] The ANKL Home surface (home icon target). */
                  path: 'home',
                  lazy: loadHomeView,
                },
                {
                  path: 'c/:conversationId?',
                  element: <ChatRoute />,
                },
                {
                  path: 'search',
                  lazy: loadSearch,
                },
                {
                  path: 'prompts',
                  element: <Navigate to="/c/new" replace={true} />,
                },
                {
                  /** Prompts are created from a dialog, so there is no "new" page to land on */
                  path: 'prompts/new',
                  element: <Navigate to="/c/new" replace={true} />,
                },
                {
                  path: 'prompts/:promptId',
                  lazy: loadInlinePromptsView,
                },
                {
                  path: 'skills',
                  lazy: loadSkillsView,
                },
                {
                  path: 'insights',
                  lazy: loadInsightsView,
                },
                {
                  path: 'skills/new',
                  lazy: loadSkillsView,
                },
                {
                  path: 'skills/:skillId',
                  lazy: loadSkillsView,
                },
                {
                  path: 'skills/:skillId/edit',
                  lazy: loadSkillsView,
                },
                {
                  path: 'projects',
                  lazy: loadProjectsView,
                },
                {
                  path: 'projects/:projectId',
                  lazy: loadProjectWorkspace,
                },
                {
                  path: 'agents',
                  lazy: loadMarketplace,
                },
                {
                  path: 'agents/:category',
                  lazy: loadMarketplace,
                },
                /** [ANKL overlay] Muse-spine routes: real views where built, else coming-soon. */
                ...ANKL_FEATURES.map((feature) => ({
                  path: feature.path,
                  lazy: ANKL_SURFACE_LOADERS[feature.path] ?? loadComingSoon,
                })),
              ],
            },
          ],
        },
      ],
    },
  ],
  { basename: baseHref },
);
