import { isRouteErrorResponse, useRouteError } from 'react-router-dom';
import { BrandLockup } from '@/components/brand/logo';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export function RouteErrorPage() {
  const error = useRouteError();
  const notFound = isRouteErrorResponse(error) && error.status === 404;

  return (
    <div className="grid min-h-dvh place-items-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm sm:p-8">
        <BrandLockup className="mx-auto mb-6 w-fit" />
        <h1 className="text-xl font-semibold">
          {notFound ? 'Page not found' : 'This page could not be loaded'}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {notFound
            ? 'The page you requested does not exist or has moved.'
            : 'Something interrupted the app while opening this page. Check your connection and try again.'}
        </p>
        <div className="mt-5">
          <Alert variant="warning">
            No data was lost. Nothing will be saved until the page loads correctly.
          </Alert>
        </div>
        <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
          <Button variant="outline" onClick={() => window.location.assign('/')}>
            Go to dashboard
          </Button>
          <Button onClick={() => window.location.reload()}>Reload</Button>
        </div>
      </div>
    </div>
  );
}
