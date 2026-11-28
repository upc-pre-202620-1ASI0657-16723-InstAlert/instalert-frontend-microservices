import es from '../../../../../../public/i18n/es.json';
import en from '../../../../../../public/i18n/en.json';
import { TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { provideRouter } from '@angular/router';
import { firstValueFrom, of, throwError } from 'rxjs';
import { CrearReporteComponent } from './create-report';
import { ReporteService } from '../../../../shared/services/reporte.service';
import { UserStore } from '../../../../account/application/user-store';

describe('Create report language and evidence', () => {
  async function setup() {
    const reports = {
      crearReporte: vi.fn(() => of({ id: 90 })),
      subirEvidencia: vi.fn(() => throwError(() => new Error('upload'))),
    };
    TestBed.configureTestingModule({
      imports: [CrearReporteComponent, TranslateModule.forRoot()],
      providers: [
        provideRouter([]),
        { provide: ReporteService, useValue: reports },
        { provide: UserStore, useValue: { user: () => ({ id: 7 }), isLoggedIn: () => true } },
      ],
    });
    const t = TestBed.inject(TranslateService);
    t.setTranslation('es', es);
    t.setTranslation('en', en);
    await firstValueFrom(t.use('es'));
    const f = TestBed.createComponent(CrearReporteComponent);
    vi.spyOn(f.componentInstance, 'ngAfterViewInit').mockImplementation(() => {});
    f.detectChanges();
    await f.whenStable();
    return { f, t, reports };
  }
  it('switches creation fields, selected PDF, errors and actions ES→EN→ES without altering file names', async () => {
    const { f, t } = await setup();
    const vm = f.componentInstance;
    vm.onFileSelected({
      target: { files: [new File(['pdf'], 'evidencia-personal.pdf', { type: 'application/pdf' })] },
    });
    vm.error = 'RISK.FIELDS_ERROR';
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    for (const value of [
      'Create New Incident Report',
      'INCIDENT TYPE',
      'DATE AND TIME',
      'MULTIMEDIA EVIDENCE',
      'Selected file',
      'PDF ready to attach',
      'Remove file',
      'Publish Report',
      'evidencia-personal.pdf',
      'Enter the type, severity, description and a valid date.',
    ])
      expect(f.nativeElement.textContent).toContain(value);
    expect(vm.previewUrl).toBeNull();
    expect(f.nativeElement.textContent).not.toMatch(/(?:REPORT_FLOW|REPORTES|RISK)\.[A-Z_]+/);
    await firstValueFrom(t.use('es'));
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('PDF listo para adjuntar');
    f.destroy();
  });
  it('retries evidence with the saved report id and localizes the failure without duplicate creation', async () => {
    const { f, t, reports } = await setup();
    const vm = f.componentInstance;
    vm.seleccionarUbicacion(-12, -77);
    vm.manualAddress = 'Referencia propia';
    Object.assign(vm.nuevoReporte, {
      tipo: 'Accidente Vial',
      descripcion: 'Texto personal',
      severity: 'high',
      fecha: '2026-11-28T12:00:00Z',
    });
    vm.selectedFile = new File(['pdf'], 'adjunto.pdf', { type: 'application/pdf' });
    await vm.publicarReporte();
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Retry evidence upload');
    expect(f.nativeElement.textContent).toContain(
      'The report is saved, but the evidence upload failed.',
    );
    await vm.publicarReporte();
    expect(reports.crearReporte).toHaveBeenCalledTimes(1);
    expect(reports.subirEvidencia).toHaveBeenCalledTimes(2);
    expect(reports.subirEvidencia).toHaveBeenLastCalledWith(90, vm.selectedFile);
    f.destroy();
  });
  it('clears invalid selections and removes attachments without submitting', async () => {
    const { f, reports } = await setup();
    const vm = f.componentInstance;
    vm.previewUrl = 'stale';
    vm.onFileSelected({
      target: { files: [new File(['bad'], 'bad.exe', { type: 'application/octet-stream' })] },
    });
    expect(vm.previewUrl).toBeNull();
    expect(vm.error).toBe('RISK.FILE_ERROR');
    vm.selectedFile = new File(['pdf'], 'test.pdf', { type: 'application/pdf' });
    vm.removeFile();
    expect(vm.selectedFile).toBeNull();
    expect(reports.crearReporte).not.toHaveBeenCalled();
    f.destroy();
  });
});
