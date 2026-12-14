import { Download, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { InstallInstructionsDialog } from './install-instructions';
import { usePwa } from './pwa-context';

export function InstallAppCard() {
  const { isStandalone, canInstall, installOutcome, promptInstall } = usePwa();
  const [instructionsOpen, setInstructionsOpen] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Install the app</CardTitle>
        <CardDescription>
          Open ANLM NEXUS in its own window with an app icon — on this computer or phone.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {isStandalone ? (
          <div className="flex items-center gap-2 text-sm">
            <Badge variant="success">Installed</Badge>
            <span className="text-muted-foreground">You are using the installed app.</span>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {canInstall ? (
                <Button onClick={() => void promptInstall()}>
                  <Download aria-hidden="true" />
                  Install app
                </Button>
              ) : null}
              <Button variant="outline" onClick={() => setInstructionsOpen(true)}>
                How to install
              </Button>
              <Button asChild variant="outline">
                <Link to="/download">
                  <Smartphone aria-hidden="true" />
                  Android APK
                </Link>
              </Button>
            </div>
            {installOutcome === 'dismissed' ? (
              <Alert variant="warning">
                Installation was dismissed. You can try again from your browser menu.
              </Alert>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Desktop installation is available in Chrome and Edge. On iPhone and iPad, use
              Safari → Share → Add to Home Screen. Android phones can install the dedicated APK.
            </p>
          </>
        )}
      </CardContent>
      <InstallInstructionsDialog open={instructionsOpen} onOpenChange={setInstructionsOpen} />
    </Card>
  );
}

export function SidebarInstallButton() {
  const { isStandalone, canInstall, promptInstall } = usePwa();
  const [instructionsOpen, setInstructionsOpen] = useState(false);

  if (isStandalone) return null;

  return (
    <>
      <Button
        variant="ghost"
        className="w-full justify-start border border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white"
        onClick={() => {
          if (canInstall) {
            void promptInstall();
          } else {
            setInstructionsOpen(true);
          }
        }}
      >
        <Download className="h-4 w-4" aria-hidden="true" />
        Install app
      </Button>
      <InstallInstructionsDialog open={instructionsOpen} onOpenChange={setInstructionsOpen} />
    </>
  );
}
