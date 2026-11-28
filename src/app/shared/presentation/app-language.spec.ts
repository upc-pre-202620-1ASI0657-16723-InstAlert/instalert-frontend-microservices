import es from '../../../../public/i18n/es.json';
import en from '../../../../public/i18n/en.json';
import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { firstValueFrom, of } from 'rxjs';
import { LoginView } from '../../account/presentation/views/login-view/login-view';
import { RegisterView } from '../../account/presentation/views/register-view/register-view';
import { AdminDashboardComponent } from '../../admin/presentation/views/admin-dashboard/admin-dashboard';
import { EmergencyHttpAdapter } from '../../emergencies/infrastructure/adapters/emergency-http.adapter';
import { UserStore } from '../../account/application/user-store';
import { LanguageSwitcher } from './components/language-switcher/language-switcher';
import { uiMessage } from './ui-message';

describe('Application language consistency', () => {
  async function translations() {
    const t = TestBed.inject(TranslateService);
    t.setTranslation('es', es);
    t.setTranslation('en', en);
    await firstValueFrom(t.use('es'));
    return t;
  }
  const store = () => ({
    error: signal<string | null>(null),
    success: signal<string | null>(null),
    loading: signal(false),
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  });
  it('translates sign-in fields, loading and existing authentication errors in both directions', async () => {
    const user = store();
    TestBed.configureTestingModule({
      imports: [LoginView, TranslateModule.forRoot()],
      providers: [provideRouter([]), { provide: UserStore, useValue: user }],
    });
    const t = await translations();
    const f = TestBed.createComponent(LoginView);
    user.error.set('Correo o contraseña incorrectos');
    f.detectChanges();
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    for (const value of [
      'Welcome back',
      'Email',
      'Password',
      'Sign in',
      'Incorrect email or password',
    ])
      expect(f.nativeElement.textContent).toContain(value);
    user.loading.set(true);
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Signing in');
    await firstValueFrom(t.use('es'));
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Correo o contraseña incorrectos');
    expect(user.login).not.toHaveBeenCalled();
    f.destroy();
  });
  it('translates registration validation, placeholders and buttons without registering invalid data', async () => {
    const user = store();
    TestBed.configureTestingModule({
      imports: [RegisterView, TranslateModule.forRoot()],
      providers: [provideRouter([]), { provide: UserStore, useValue: user }],
    });
    const t = await translations();
    const f = TestBed.createComponent(RegisterView);
    f.componentInstance.register();
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    await f.whenStable();
    for (const value of ['Create account', 'Date of birth', 'Complete all fields.'])
      expect(f.nativeElement.textContent).toContain(value);
    expect(f.nativeElement.querySelector('input[type="text"]').placeholder).toBe('e.g. Jane');
    expect(user.register).not.toHaveBeenCalled();
    f.destroy();
  });
  it('keeps every language switcher synchronized with changes from other screens', async () => {
    TestBed.configureTestingModule({ imports: [LanguageSwitcher, TranslateModule.forRoot()] });
    const t = await translations();
    const f = TestBed.createComponent(LanguageSwitcher);
    f.detectChanges();
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    expect(f.componentInstance.currentLang).toBe('en');
    expect(f.nativeElement.querySelector('.active').textContent).toBe('EN');
    await firstValueFrom(t.use('es'));
    f.detectChanges();
    expect(f.nativeElement.querySelector('.active').textContent).toBe('ES');
    f.destroy();
  });
  it('translates admin sections, roles and chart labels while preserving account data', async () => {
    TestBed.configureTestingModule({
      imports: [AdminDashboardComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        { provide: UserStore, useValue: store() },
        { provide: EmergencyHttpAdapter, useValue: { getHistory: () => of([]) } },
      ],
    });
    const t = await translations();
    const f = TestBed.createComponent(AdminDashboardComponent);
    vi.spyOn(f.componentInstance, 'ngOnInit').mockImplementation(() => {});
    f.componentInstance.users.set([
      {
        id: 1,
        accountId: 'uuid',
        name: 'Ana Vargas',
        email: 'ana@example.com',
        phone: '',
        role: 'Ciudadano verificado',
      },
    ]);
    f.detectChanges();
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('User management');
    expect(f.nativeElement.textContent).toContain('Verified citizen');
    expect(f.nativeElement.textContent).toContain('Ana Vargas');
    f.componentInstance.activeSection.set('stats');
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('General statistics');
    expect(f.nativeElement.textContent).toContain('Citizens');
    expect(f.nativeElement.textContent).not.toContain('APP_UI.');
    f.destroy();
  });
  it('preserves custom text and translates standard presentation values', async () => {
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()] });
    const t = await translations();
    await firstValueFrom(t.use('en'));
    expect(uiMessage(t, 'Referencia del usuario')).toBe('Referencia del usuario');
    expect(uiMessage(t, 'Ciudadano verificado')).toBe('Verified citizen');
  });
  it('has matching dictionary keys and interpolation parameters for every translation', () => {
    function flat(value: any, prefix = ''): Record<string, string> {
      return Object.assign(
        {},
        ...Object.entries(value).map(([key, v]) =>
          typeof v === 'object' ? flat(v, prefix + key + '.') : { [prefix + key]: v },
        ),
      );
    }
    const a = flat(es),
      b = flat(en);
    expect(Object.keys(a).sort()).toEqual(Object.keys(b).sort());
    for (const key of Object.keys(a))
      expect(a[key].match(/\{\{.*?\}\}/g) || []).toEqual(b[key].match(/\{\{.*?\}\}/g) || []);
  });
});
