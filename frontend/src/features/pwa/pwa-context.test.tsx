import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PwaProvider, usePwa } from './pwa-context';

function Probe() {
  const { canInstall, installOutcome, isOnline, isStandalone, promptInstall } = usePwa();
  return (
    <div>
      <span data-testid="can-install">{String(canInstall)}</span>
      <span data-testid="outcome">{installOutcome ?? 'none'}</span>
      <span data-testid="online">{String(isOnline)}</span>
      <span data-testid="standalone">{String(isStandalone)}</span>
      <button type="button" onClick={() => void promptInstall()}>
        install
      </button>
    </div>
  );
}

function dispatchInstallPrompt(outcome: 'accepted' | 'dismissed') {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  const prompt = vi.fn(async () => undefined);
  Object.assign(event, {
    prompt,
    userChoice: Promise.resolve({ outcome, platform: 'web' }),
  });
  act(() => {
    window.dispatchEvent(event);
  });
  return { event, prompt };
}

function renderPwa() {
  return render(
    <PwaProvider>
      <Probe />
    </PwaProvider>,
  );
}

describe('PwaProvider', () => {
  it('exposes the browser install prompt and reports the outcome', async () => {
    renderPwa();

    expect(screen.getByTestId('can-install')).toHaveTextContent('false');
    const { event, prompt } = dispatchInstallPrompt('accepted');

    expect(screen.getByTestId('can-install')).toHaveTextContent('true');
    expect(event.defaultPrevented).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: 'install' }));

    expect(prompt).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.getByTestId('outcome')).toHaveTextContent('accepted');
    });
  });

  it('tracks dismissed installs', async () => {
    renderPwa();
    dispatchInstallPrompt('dismissed');

    await userEvent.click(screen.getByRole('button', { name: 'install' }));

    await waitFor(() => {
      expect(screen.getByTestId('outcome')).toHaveTextContent('dismissed');
    });
  });

  it('reacts to appinstalled by marking the app as installed', () => {
    renderPwa();
    expect(screen.getByTestId('standalone')).toHaveTextContent('false');

    act(() => {
      window.dispatchEvent(new Event('appinstalled'));
    });

    expect(screen.getByTestId('standalone')).toHaveTextContent('true');
    expect(screen.getByTestId('can-install')).toHaveTextContent('false');
  });

  it('tracks connectivity changes', () => {
    renderPwa();
    expect(screen.getByTestId('online')).toHaveTextContent('true');

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByTestId('online')).toHaveTextContent('false');

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.getByTestId('online')).toHaveTextContent('true');
  });
});
