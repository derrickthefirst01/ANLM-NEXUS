import { Share, Smartphone, MonitorDown } from 'lucide-react';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export type InstallPlatform = 'ios' | 'android' | 'desktop';

export function detectInstallPlatform(): InstallPlatform {
  if (typeof navigator === 'undefined') return 'desktop';
  const userAgent = navigator.userAgent;
  const isIpad =
    /Macintosh/i.test(userAgent) && 'maxTouchPoints' in navigator && navigator.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/i.test(userAgent) || isIpad) return 'ios';
  if (/Android/i.test(userAgent)) return 'android';
  return 'desktop';
}

const STEP_CLASS = 'pl-1';
const KEYWORD_CLASS = 'font-medium text-foreground';

export function InstallInstructionsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [platform, setPlatform] = useState<InstallPlatform>(() => detectInstallPlatform());

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Install ANLM NEXUS</DialogTitle>
          <DialogDescription>
            Install the app to open it in its own window, with an app icon and faster access.
            Installation must be done from a secure (HTTPS) connection or on localhost.
          </DialogDescription>
        </DialogHeader>

        <Tabs value={platform} onValueChange={(value) => setPlatform(value as InstallPlatform)}>
          <TabsList className="w-full">
            <TabsTrigger value="ios" className="flex-1">
              iPhone / iPad
            </TabsTrigger>
            <TabsTrigger value="android" className="flex-1">
              Android
            </TabsTrigger>
            <TabsTrigger value="desktop" className="flex-1">
              Desktop
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ios">
            <ol className="list-decimal space-y-2.5 pl-5 text-sm text-muted-foreground">
              <li className={STEP_CLASS}>
                Open ANLM NEXUS in <span className={KEYWORD_CLASS}>Safari</span>. Other iOS
                browsers cannot add apps to the home screen.
              </li>
              <li className={STEP_CLASS}>
                Tap the <span className={KEYWORD_CLASS}>Share</span> button{' '}
                <Share className="inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" /> in the
                toolbar.
              </li>
              <li className={STEP_CLASS}>
                Scroll down and tap <span className={KEYWORD_CLASS}>Add to Home Screen</span>.
              </li>
              <li className={STEP_CLASS}>
                Tap <span className={KEYWORD_CLASS}>Add</span>. ANLM NEXUS then opens full screen
                from your home screen.
              </li>
            </ol>
          </TabsContent>

          <TabsContent value="android">
            <ol className="list-decimal space-y-2.5 pl-5 text-sm text-muted-foreground">
              <li className={STEP_CLASS}>
                Open ANLM NEXUS in <span className={KEYWORD_CLASS}>Chrome</span>.
              </li>
              <li className={STEP_CLASS}>
                Tap the <span className={KEYWORD_CLASS}>menu</span> button (three dots) in the top
                right.
              </li>
              <li className={STEP_CLASS}>
                Tap <span className={KEYWORD_CLASS}>Install app</span> or{' '}
                <span className={KEYWORD_CLASS}>Add to Home screen</span>.
              </li>
              <li className={STEP_CLASS}>
                Confirm with <span className={KEYWORD_CLASS}>Install</span>.
              </li>
            </ol>
          </TabsContent>

          <TabsContent value="desktop">
            <ol className="list-decimal space-y-2.5 pl-5 text-sm text-muted-foreground">
              <li className={STEP_CLASS}>
                Open ANLM NEXUS in <span className={KEYWORD_CLASS}>Chrome</span> or{' '}
                <span className={KEYWORD_CLASS}>Edge</span>.
              </li>
              <li className={STEP_CLASS}>
                Click the <span className={KEYWORD_CLASS}>install icon</span>{' '}
                <MonitorDown className="inline h-3.5 w-3.5 align-[-2px]" aria-hidden="true" /> at
                the right end of the address bar. If it is hidden, open the browser menu and
                choose <span className={KEYWORD_CLASS}>Install ANLM NEXUS</span>.
              </li>
              <li className={STEP_CLASS}>
                Confirm with <span className={KEYWORD_CLASS}>Install</span>. The app opens in its
                own window and appears in your applications list.
              </li>
            </ol>
          </TabsContent>
        </Tabs>

        <Alert variant="info">
          <span className="inline-flex items-center gap-2">
            <Smartphone className="h-4 w-4 shrink-0" aria-hidden="true" />
            Offline readiness: the app shell works without a connection, but staff data changes
            still require the server.
          </span>
        </Alert>
      </DialogContent>
    </Dialog>
  );
}
