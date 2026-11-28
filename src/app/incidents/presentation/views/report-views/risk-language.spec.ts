import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { firstValueFrom, of, Subject } from 'rxjs';
import { ReportesComponent } from './report-views';
import { ReporteService } from '../../../../shared/services/reporte.service';
import { UserStore } from '../../../../account/application/user-store';
import es from '../../../../../../public/i18n/es.json';
import en from '../../../../../../public/i18n/en.json';

describe('Risk report view language', () => {
  let fixture: ComponentFixture<ReportesComponent>;
  let translate: TranslateService;
  let page: Subject<any>;
  beforeEach(async () => {
    page = new Subject();
    TestBed.configureTestingModule({
      imports: [ReportesComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        {
          provide: ReporteService,
          useValue: {
            pagina: () => page,
            getRiskZones: () => of([]),
            getEmergencies: () => of([]),
            evidencias: () => of([]),
          },
        },
        { provide: UserStore, useValue: { user: () => ({ id: 7 }), isAdmin: () => false } },
      ],
    });
    translate = TestBed.inject(TranslateService);
    translate.setTranslation('es', es);
    translate.setTranslation('en', en);
    await firstValueFrom(translate.use('es'));
    fixture = TestBed.createComponent(ReportesComponent);
    vi.spyOn(
      fixture.componentInstance as unknown as { initMap: () => void },
      'initMap',
    ).mockImplementation(() => {});
    vi.spyOn(
      fixture.componentInstance as unknown as { obtenerUbicacionActual: () => void },
      'obtenerUbicacionActual',
    ).mockImplementation(() => {});
    fixture.detectChanges();
    page.next({
      totalPages: 1,
      content: [
        {
          id: 8,
          userId: 7,
          type: 'Persona sospechosa',
          address: 'Referencia escrita',
          description: 'Descripción del usuario',
          severity: 'HIGH',
          status: 'ACTIVE',
          latitude: -12,
          longitude: -77,
          timeReported: '2026-11-16T12:00:00Z',
        },
      ],
    });
    fixture.detectChanges();
    await fixture.whenStable();
  });
  afterEach(() => fixture.destroy());
  async function language(lang: string) {
    await firstValueFrom(translate.use(lang));
    fixture.detectChanges();
    await fixture.whenStable();
  }
  it('translates filters, actions, paging and evidence tools without reloading reports', async () => {
    expect(fixture.nativeElement.textContent).toContain('Archivos y evidencias');
    await language('en');
    const text = fixture.nativeElement.textContent;
    for (const label of [
      'Files and evidence',
      'Previous',
      'Next',
      'Page 1 of 1',
      'Mark as resolved',
      'Suspicious person',
    ])
      expect(text).toContain(label);
    expect(text).toContain('Referencia escrita');
    expect(text).toContain('Descripción del usuario');
    expect(text).not.toMatch(/(?:RISK|REPORTES|MAP)\.[A-Z_]+/);
    await language('es');
    expect(fixture.nativeElement.textContent).toContain('Archivos y evidencias');
    expect(fixture.nativeElement.textContent).toContain('Marcar resuelto');
  });
  it('changes feedback and an already-open evidence panel to the selected language', async () => {
    fixture.componentInstance.verEvidencias(8);
    fixture.componentInstance.error = 'RISK.DOWNLOAD_ERROR';
    await language('en');
    expect(fixture.nativeElement.textContent).toContain('This report has no attachments yet.');
    expect(fixture.nativeElement.textContent).toContain('The file could not be retrieved.');
    await language('es');
    expect(fixture.nativeElement.textContent).toContain(
      'Este reporte todavía no tiene archivos adjuntos.',
    );
  });
});
