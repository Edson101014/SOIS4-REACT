import { useCallback, useEffect, useRef, useState } from 'react';
import { getSession } from './api/auth';
import type { Session } from './api/auth';
import { BrandWorkspace } from './components/BrandWorkspace';
import { SignInForm } from './components/SignInForm';

export default function App() {
  const [session, setSession] = useState<Session | null>();
  const restoreSignInFocus = useRef(false);

  const setSignInHeading = useCallback((heading: HTMLHeadingElement | null) => {
    if (heading && restoreSignInFocus.current) {
      restoreSignInFocus.current = false;
      heading.focus();
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void getSession(controller.signal).then(
      (current) => { if (!controller.signal.aborted) setSession(current); },
      () => { if (!controller.signal.aborted) setSession(null); },
    );
    return () => controller.abort();
  }, []);

  function handleWorkspaceSessionChange(current: Session | null) {
    restoreSignInFocus.current = current === null;
    setSession(current);
  }

  if (session) {
    return <BrandWorkspace session={session} onSessionChange={handleWorkspaceSessionChange} />;
  }

  return (
    <main className="auth-layout">
      <SignInForm headingRef={setSignInHeading} onSignedIn={setSession} checkingSession={session === undefined} />
    </main>
  );
}
