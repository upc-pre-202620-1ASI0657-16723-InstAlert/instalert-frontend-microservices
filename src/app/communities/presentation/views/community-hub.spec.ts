import es from '../../../../../public/i18n/es.json';
import en from '../../../../../public/i18n/en.json';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { CommunityHub } from './community-hub';
import { UserStore } from '../../../account/application/user-store';

describe('Community hub permissions and language', () => {
  let fixture: ComponentFixture<CommunityHub>;
  let http: HttpTestingController;
  let translate: TranslateService;
  const groups = [
    {
      id: 1,
      name: 'Vecinos del parque',
      description: 'Texto de los vecinos',
      ownerId: 7,
      isPrivate: false,
      member: true,
    },
    {
      id: 2,
      name: 'Otro grupo',
      description: 'Comunidad pública',
      ownerId: 8,
      isPrivate: false,
      member: false,
    },
  ];
  function refresh() {
    http.expectOne((r) => r.url.endsWith('/communities')).flush(groups);
    http.expectOne((r) => r.url.endsWith('/monitoring-grants')).flush([]);
  }
  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [CommunityHub, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: UserStore, useValue: { user: () => ({ id: 7, accountId: 'self' }) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    translate = TestBed.inject(TranslateService);
    translate.setTranslation('es', es);
    translate.setTranslation('en', en);
    await firstValueFrom(translate.use('es'));
    fixture = TestBed.createComponent(CommunityHub);
    fixture.detectChanges();
    refresh();
    http
      .expectOne((r) => r.url.endsWith('/account/directory'))
      .flush([
        { accountId: 'self', name: 'Demo' },
        { accountId: 'ana', name: 'Ana' },
      ]);
    fixture.detectChanges();
    await fixture.whenStable();
  });
  afterEach(() => {
    fixture.destroy();
    http.verify();
  });
  it('switches all section headings and placeholders ES→EN→ES while preserving community content', async () => {
    expect(fixture.nativeElement.textContent).toContain('Explorar comunidades');
    await firstValueFrom(translate.use('en'));
    fixture.detectChanges();
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Explore communities');
    expect(text).toContain('Monitoring with your permission');
    expect(text).toContain('Vecinos del parque');
    expect(text).toContain('Texto de los vecinos');
    expect(fixture.nativeElement.querySelector('#community-name').placeholder).toBe(
      'e.g. Neighborhood group',
    );
    expect(text).not.toContain('COMMUNITY.');
    await firstValueFrom(translate.use('es'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Monitoreo con tu autorización');
  });
  it('creates with server-owned identity and refreshes only after success', () => {
    const vm = fixture.componentInstance;
    vm.name = '  Nueva comunidad  ';
    vm.description = 'Descripción';
    vm.create();
    const req = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/communities'));
    expect(req.request.body).toEqual({
      name: 'Nueva comunidad',
      description: 'Descripción',
      isPrivate: false,
    });
    expect(vm.busy()).toBe(true);
    req.flush({});
    refresh();
    expect(vm.name).toBe('');
    expect(vm.busy()).toBe(false);
  });
  it('keeps membership unchanged when joining is rejected and translates the error', async () => {
    const vm = fixture.componentInstance;
    vm.join(2);
    http
      .expectOne((r) => r.url.endsWith('/communities/2/members/me'))
      .flush({}, { status: 403, statusText: 'Forbidden' });
    expect(vm.communities()[1].member).toBe(false);
    expect(vm.busy()).toBe(false);
    await firstValueFrom(translate.use('en'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('The operation could not be completed.');
  });
  it('loads support for the selected community and limits resolve controls to authorized users', () => {
    const vm = fixture.componentInstance;
    vm.select(1);
    http
      .expectOne((r) => r.url.endsWith('/communities/1/support-requests'))
      .flush([
        {
          id: 'req',
          description: 'Ayuda con compras',
          status: 'ACTIVE',
          account_id: 'ana',
          created_at: '2026-11-28T12:00:00Z',
        },
      ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Ayuda con compras');
    expect(vm.canResolve(vm.requests()[0])).toBe(true);
    vm.selected = 2;
    expect(vm.canResolve(vm.requests()[0])).toBe(false);
  });
  it('issues explicit one-hour permissions without accepting an empty recipient', () => {
    const vm = fixture.componentInstance;
    vm.grant();
    http.expectNone((r) => r.method === 'POST');
    vm.target = 'ana';
    const before = Date.now();
    vm.grant();
    const req = http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/monitoring-grants'));
    expect(req.request.body.accountId).toBe('ana');
    expect(req.request.body.scope).toBe('EMERGENCY_STATUS');
    expect(Date.parse(req.request.body.expiresAt) - before).toBeGreaterThanOrEqual(3600000);
    req.flush({});
    refresh();
  });
  it('shows structured authorized alerts and clears them after a denied request', () => {
    const vm = fixture.componentInstance;
    vm.monitor('ana');
    http
      .expectOne((r) => r.url.endsWith('/monitoring/ana'))
      .flush([
        {
          id: 'alert-123',
          type: 'PANIC',
          status: 'ACTIVE',
          latitude: -12,
          longitude: -77,
          createdAt: '2026-11-28T12:00:00Z',
        },
      ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert-card').textContent).toContain('alert-123');
    expect(fixture.nativeElement.querySelector('.alert-card').textContent).toContain('Botón de pánico (Emergencia)');
    expect(fixture.nativeElement.querySelector('pre')).toBeNull();
    vm.monitor('ana');
    http
      .expectOne((r) => r.url.endsWith('/monitoring/ana'))
      .flush({}, { status: 403, statusText: 'Forbidden' });
    expect(vm.monitoring()).toBeNull();
    expect(vm.loadingMonitoring()).toBe(false);
  });
});
