import es from '../../../../../../public/i18n/es.json';
import en from '../../../../../../public/i18n/en.json';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { firstValueFrom, of } from 'rxjs';
import { DashboardViewComponent } from './dashboard';
import { PanicButtonStore } from '../../../../emergencies/application/state/panic-button.store';
import { EmergencyHttpAdapter } from '../../../../emergencies/infrastructure/adapters/emergency-http.adapter';

@Component({ standalone: true, template: '' })
class DestinationView {}

describe('Dashboard language and navigation', () => {
  let fixture: ComponentFixture<DashboardViewComponent>;
  let translate: TranslateService;
  let http: HttpTestingController;
  let router: Router;
  async function language(value: string) {
    await firstValueFrom(translate.use(value));
    fixture.detectChanges();
    await fixture.whenStable();
  }
  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [DashboardViewComponent, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'app/boton-panico', component: DestinationView },
          { path: 'app/reportes', component: DestinationView },
        ]),
        { provide: PanicButtonStore, useValue: {} },
        { provide: EmergencyHttpAdapter, useValue: { getHistory: () => of([]) } },
      ],
    });
    translate = TestBed.inject(TranslateService);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    translate.setTranslation('es', es);
    translate.setTranslation('en', en);
    await firstValueFrom(translate.use('es'));
    fixture = TestBed.createComponent(DashboardViewComponent);
    vi.spyOn(
      fixture.componentInstance as unknown as { initMap: () => void },
      'initMap',
    ).mockImplementation(() => {});
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/account/count')).flush({ count: 13 });
    http
      .expectOne((r) => r.url.endsWith('/incidents'))
      .flush([
        {
          id: 1,
          type: 'Persona sospechosa',
          address: 'Referencia del usuario',
          severity: 'HIGH',
          timeReported: new Date(Date.now() - 25 * 60000).toISOString(),
          status: 'ACTIVE',
        },
      ]);
    http.expectOne((r) => r.url.endsWith('/communities')).flush([]);
    fixture.detectChanges();
    await fixture.whenStable();
  });
  afterEach(() => {
    fixture.destroy();
    http.verify();
  });
  it('updates headings, incident labels and relative times when switching languages without reloading data', async () => {
    expect(fixture.nativeElement.textContent).toContain('Todo en calma');
    expect(fixture.nativeElement.textContent).toContain('Hace 25 min');
    await language('en');
    expect(fixture.nativeElement.textContent).toContain('All clear');
    expect(fixture.nativeElement.textContent).toContain('25 min ago');
    expect(fixture.nativeElement.textContent).toContain('Suspicious person');
    expect(fixture.nativeElement.textContent).toContain('Referencia del usuario');
    await language('es');
    expect(fixture.nativeElement.textContent).toContain('Persona sospechosa');
  });
  it('navigates to the authenticated panic-button route instead of the root fallback', async () => {
    fixture.nativeElement.querySelector('.btn-panic-dash').click();
    await fixture.whenStable();
    expect(router.url).toBe('/app/boton-panico');
  });
  it('opens reports using its authenticated application route', async () => {
    fixture.nativeElement.querySelector('.feed-card .link').click();
    await fixture.whenStable();
    expect(router.url).toBe('/app/reportes');
  });
  it('translates the active-alert count dynamically', async () => {
    fixture.componentInstance.riskLevel = 'danger';
    fixture.componentInstance.activeEmergenciesCount = 2;
    await language('en');
    expect(fixture.nativeElement.textContent).toContain('There are 2 active alerts');
    await language('es');
    expect(fixture.nativeElement.textContent).toContain('Hay 2 alertas activas');
  });
  it('localizes all relative-time units and handles an invalid date', async () => {
    await language('en');
    expect(
      fixture.componentInstance.timeAgo(new Date(Date.now() - 2 * 3600000).toISOString()),
    ).toBe('2 h ago');
    expect(
      fixture.componentInstance.timeAgo(new Date(Date.now() - 3 * 86400000).toISOString()),
    ).toBe('3 d ago');
    expect(fixture.componentInstance.timeAgo('not a date')).toBe('');
  });
  it('preserves custom incident descriptions rather than translating user content', async () => {
    await language('en');
    expect(fixture.componentInstance.incidentType('Custom incident type')).toBe(
      'Custom incident type',
    );
  });
});
