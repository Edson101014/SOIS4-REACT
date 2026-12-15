import { useRef, useState } from 'react';
import type { FormEvent, Ref } from 'react';
import { CircleAlert, Eye, EyeOff } from 'lucide-react';
import { signIn } from '../api/auth';
import type { Session } from '../api/auth';
import { SoisBrand } from './SoisBrand';

type Props = {
  headingRef: Ref<HTMLHeadingElement>;
  onSignedIn: (session: Session) => void;
  checkingSession: boolean;
};
type FieldErrors = { employeeCode?: string; password?: string };

export function SignInForm({ headingRef, onSignedIn, checkingSession }: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [serverError, setServerError] = useState('');
  const employeeCodeInput = useRef<HTMLInputElement>(null);
  const passwordInput = useRef<HTMLInputElement>(null);
  const errorSummary = useRef<HTMLDivElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const multipleErrors = Boolean(fieldErrors.employeeCode && fieldErrors.password);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || checkingSession) return;

    const form = new FormData(event.currentTarget);
    const employeeCode = String(form.get('employeeCode') ?? '').trim();
    const password = String(form.get('password') ?? '');
    const errors: FieldErrors = {};
    if (!/^[a-zA-Z0-9_-]{1,32}$/.test(employeeCode)) errors.employeeCode = 'Enter a valid employee code.';
    if (!password) errors.password = 'Enter your password.';

    setServerError('');
    setFieldErrors(errors);

    if (errors.employeeCode && errors.password) {
      requestAnimationFrame(() => errorSummary.current?.focus());
      return;
    }
    if (errors.employeeCode || errors.password) {
      const input = errors.employeeCode ? employeeCodeInput : passwordInput;
      requestAnimationFrame(() => input.current?.focus());
      return;
    }

    setSubmitting(true);
    try {
      onSignedIn(await signIn(employeeCode, password));
    } catch (error) {
      setServerError(error instanceof Error && error.name === 'Error'
        ? error.message
        : 'Could not connect to SOIS4. Try again.');
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) submitButton.current?.focus();
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-card" aria-labelledby="auth-heading">
      <header className="auth-header">
        <SoisBrand showFullName />
        <h1 id="auth-heading" tabIndex={-1} ref={headingRef}>Sign in</h1>
      </header>

      <form noValidate onSubmit={handleSubmit} className="auth-form" aria-busy={submitting}>
        {multipleErrors && (
          <div className="notice" ref={errorSummary} tabIndex={-1} role="alert">
            <CircleAlert aria-hidden="true" size={18} />
            <div>
              <strong>Check your sign-in details</strong>
              <ul>
                <li><a href="#employee-code">{fieldErrors.employeeCode}</a></li>
                <li><a href="#password">{fieldErrors.password}</a></li>
              </ul>
            </div>
          </div>
        )}

        <div className="field">
          <label htmlFor="employee-code">Employee Code</label>
          <input
            ref={employeeCodeInput} id="employee-code" name="employeeCode" type="text" autoComplete="username"
            autoCapitalize="characters" spellCheck={false} required maxLength={32}
            aria-invalid={Boolean(fieldErrors.employeeCode)}
            aria-describedby={fieldErrors.employeeCode ? 'employee-code-error' : undefined}
            onChange={() => setFieldErrors((current) => current.employeeCode ? { ...current, employeeCode: undefined } : current)}
          />
          {fieldErrors.employeeCode && <p className="field-error" id="employee-code-error" role={multipleErrors ? undefined : 'alert'}>{fieldErrors.employeeCode}</p>}
        </div>

        <div className="field">
          <label htmlFor="password">Password</label>
          <div className="password-control">
            <input
              ref={passwordInput} id="password" name="password" type={showPassword ? 'text' : 'password'}
              autoComplete="current-password" required maxLength={256} className="password-input"
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={fieldErrors.password ? 'password-error' : undefined}
              onChange={() => setFieldErrors((current) => current.password ? { ...current, password: undefined } : current)}
            />
            <button type="button" className="password-toggle" aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword((current) => !current)}>
              {showPassword ? <EyeOff aria-hidden="true" size={19} /> : <Eye aria-hidden="true" size={19} />}
            </button>
          </div>
          {fieldErrors.password && <p className="field-error" id="password-error" role={multipleErrors ? undefined : 'alert'}>{fieldErrors.password}</p>}
        </div>

        {serverError && <div className="notice" role="alert"><CircleAlert aria-hidden="true" size={18} />{serverError}</div>}

        <button ref={submitButton} type="submit" className="primary-button" disabled={submitting || checkingSession}>
          {submitting ? 'Signing in…' : checkingSession ? 'Checking session…' : 'Sign in'}
        </button>
      </form>
    </section>
  );
}
