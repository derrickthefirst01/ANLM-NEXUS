import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AppShell } from '@/components/layout/app-shell';
import { Skeleton } from '@/components/ui/skeleton';
import { ProtectedRoute } from '@/features/auth/protected-route';
import { RouteErrorPage } from './route-error-page';

const LoginPage = lazy(() =>
  import('@/features/auth/login-page').then((module) => ({ default: module.LoginPage })),
);
const DashboardPage = lazy(() =>
  import('@/features/dashboard/dashboard-page').then((module) => ({ default: module.DashboardPage })),
);
const OrganizationPage = lazy(() =>
  import('@/features/organization/organization-page').then((module) => ({
    default: module.OrganizationPage,
  })),
);
const ChildrenPage = lazy(() =>
  import('@/features/children/children-page').then((module) => ({ default: module.ChildrenPage })),
);
const ChildRegisterPage = lazy(() =>
  import('@/features/children/child-register-page').then((module) => ({
    default: module.ChildRegisterPage,
  })),
);
const ChildProfilePage = lazy(() =>
  import('@/features/children/child-profile-page').then((module) => ({
    default: module.ChildProfilePage,
  })),
);
const ProfilePage = lazy(() =>
  import('@/features/profile/profile-page').then((module) => ({ default: module.ProfilePage })),
);
const MyChildrenPage = lazy(() =>
  import('@/features/children/my-children-page').then((module) => ({
    default: module.MyChildrenPage,
  })),
);
const SchoolsPage = lazy(() =>
  import('@/features/schools/schools-page').then((module) => ({
    default: module.SchoolsPage,
  })),
);
const AcademicsPage = lazy(() =>
  import('@/features/academics/academics-page').then((module) => ({
    default: module.AcademicsPage,
  })),
);
const EventsPage = lazy(() =>
  import('@/features/attendance/events-page').then((module) => ({
    default: module.EventsPage,
  })),
);
const AttendancePage = lazy(() =>
  import('@/features/attendance/attendance-page').then((module) => ({
    default: module.AttendancePage,
  })),
);
const ReportCenterPage = lazy(() =>
  import('@/features/reports/report-center-page').then((module) => ({
    default: module.ReportCenterPage,
  })),
);
const SponsorsPage = lazy(() =>
  import('@/features/partnerships/sponsors-page').then((module) => ({
    default: module.SponsorsPage,
  })),
);
const WorkersPage = lazy(() =>
  import('@/features/workforce/workers-page').then((module) => ({ default: module.WorkersPage })),
);
const AssignmentsPage = lazy(() =>
  import('@/features/workforce/assignments-page').then((module) => ({
    default: module.AssignmentsPage,
  })),
);
const UsersPage = lazy(() =>
  import('@/features/administration/users-page').then((module) => ({
    default: module.UsersPage,
  })),
);
const DeveloperPage = lazy(() =>
  import('@/features/developer/developer-page').then((module) => ({
    default: module.DeveloperPage,
  })),
);
const DeveloperProfileAdminPage = lazy(() =>
  import('@/features/developer/developer-profile-admin-page').then((module) => ({
    default: module.DeveloperProfileAdminPage,
  })),
);
const DownloadPage = lazy(() =>
  import('@/features/download/download-page').then((module) => ({
    default: module.DownloadPage,
  })),
);
const NotFoundPage = lazy(() =>
  import('@/features/not-found/not-found-page').then((module) => ({
    default: module.NotFoundPage,
  })),
);

function PageFallback() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading page">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-4 w-80 max-w-full" />
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    </div>
  );
}

function withSuspense(node: ReactNode) {
  return <Suspense fallback={<PageFallback />}>{node}</Suspense>;
}

const router = createBrowserRouter([
  {
    path: '/login',
    element: withSuspense(<LoginPage />),
    errorElement: <RouteErrorPage />,
  },
  {
    path: '/developer',
    element: withSuspense(<DeveloperPage />),
    errorElement: <RouteErrorPage />,
  },
  {
    path: '/download',
    element: withSuspense(<DownloadPage />),
    errorElement: <RouteErrorPage />,
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppShell />
      </ProtectedRoute>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      { index: true, element: withSuspense(<DashboardPage />) },
      { path: 'organization', element: withSuspense(<OrganizationPage />) },
      { path: 'children', element: withSuspense(<ChildrenPage />) },
      { path: 'children/new', element: withSuspense(<ChildRegisterPage />) },
      { path: 'children/:id', element: withSuspense(<ChildProfilePage />) },
      { path: 'my-children', element: withSuspense(<MyChildrenPage />) },
      { path: 'schools', element: withSuspense(<SchoolsPage />) },
      { path: 'academics', element: withSuspense(<AcademicsPage />) },
      { path: 'events', element: withSuspense(<EventsPage />) },
      { path: 'attendance', element: withSuspense(<AttendancePage />) },
      { path: 'reports', element: withSuspense(<ReportCenterPage />) },
      { path: 'sponsors', element: withSuspense(<SponsorsPage />) },
      { path: 'workers', element: withSuspense(<WorkersPage />) },
      { path: 'assignments', element: withSuspense(<AssignmentsPage />) },
      { path: 'users', element: withSuspense(<UsersPage />) },
      { path: 'developer-profile', element: withSuspense(<DeveloperProfileAdminPage />) },
      { path: 'profile', element: withSuspense(<ProfilePage />) },
      { path: '*', element: withSuspense(<NotFoundPage />) },
    ],
  },
]);

export function AppRouter() {
  return <RouterProvider router={router} />;
}
