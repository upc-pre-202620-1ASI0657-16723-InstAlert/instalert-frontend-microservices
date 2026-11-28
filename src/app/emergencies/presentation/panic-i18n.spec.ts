import { signal } from '@angular/core';
import { EmergenciesViewComponent } from './views/emergencies-view/emergencies-view';
import { ReporteService } from '../../shared/services/reporte.service';
import { AuthApi } from '../../account/infrastructure/auth-api';
import es from '../../../../public/i18n/es.json';
import en from '../../../../public/i18n/en.json';
import { TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { PanicButtonComponent } from './components/panic-button/panic-button';
import { AlertHistoryListComponent } from './components/alert-history-list/alert-history-list';
import { ActiveAlertStatusComponent } from './components/active-alert-status/active-alert-status';
import { PanicButtonStore } from '../application/state/panic-button.store';

describe('Panic flow language', () => {
  async function language() {
    const t = TestBed.inject(TranslateService);
    t.setTranslation('es', es);
    t.setTranslation('en', en);
    await firstValueFrom(t.use('es'));
    return t;
  }
  it('switches panic instructions and confirmation buttons without emitting an alert', async () => {
    TestBed.configureTestingModule({ imports: [PanicButtonComponent, TranslateModule.forRoot()] });
    const t = await language();
    const f = TestBed.createComponent(PanicButtonComponent);
    const emit = vi.spyOn(f.componentInstance.alertConfirmed, 'emit');
    f.componentInstance.showConfirmation = true;
    f.detectChanges();
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    for (const value of ['Panic button', 'Confirm emergency alert?', 'Send alert', 'Cancel'])
      expect(f.nativeElement.textContent).toContain(value);
    expect(emit).not.toHaveBeenCalled();
    expect(f.nativeElement.textContent).not.toContain('PANIC_UI.');
    await firstValueFrom(t.use('es'));
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Enviar Alerta');
    f.destroy();
  });
  it('translates history states and type while preserving identifiers and cancellation contract', async () => {
    const cancelAlert = vi.fn();
    TestBed.configureTestingModule({
      imports: [AlertHistoryListComponent, TranslateModule.forRoot()],
      providers: [{ provide: PanicButtonStore, useValue: { cancelAlert } }],
    });
    const t = await language();
    const f = TestBed.createComponent(AlertHistoryListComponent);
    const alert = {
      id: 'uuid-1',
      type: 'Botón de pánico (Emergencia)',
      location: 'Referencia personal',
      time: '12:00',
      status: 'Activa',
      statusClass: 'badge-active',
    };
    f.componentRef.setInput('alerts', [alert]);
    f.detectChanges();
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    for (const value of ['Panic button (Emergency)', 'Active', 'Referencia personal', 'Cancel'])
      expect(f.nativeElement.textContent).toContain(value);
    f.nativeElement.querySelector('button').click();
    expect(cancelAlert).toHaveBeenCalledWith('uuid-1');
    expect(alert.status).toBe('Activa');
    f.destroy();
  });
  it('translates active state, cancel confirmation and map controls without cancelling on language change', async () => {
    TestBed.configureTestingModule({
      imports: [ActiveAlertStatusComponent, TranslateModule.forRoot()],
    });
    const t = await language();
    const f = TestBed.createComponent(ActiveAlertStatusComponent);
    f.componentRef.setInput('alert', {
      createdAt: '2026-11-28T12:00:00Z',
      latitude: -12,
      longitude: -77,
    });
    const emit = vi.spyOn(f.componentInstance.onCancelAlert, 'emit');
    f.detectChanges();
    f.componentInstance.promptCancel();
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    for (const value of ['ACTIVE ALERT', 'Keep alert active', 'Yes, cancel', 'Current duration:'])
      expect(f.nativeElement.textContent).toContain(value);
    expect(f.nativeElement.querySelector('.leaflet-control-zoom-in').title).toBe('Zoom in');
    expect(emit).not.toHaveBeenCalled();
    f.componentInstance.abortCancel();
    expect(emit).not.toHaveBeenCalled();
    f.destroy();
  });

  it('shows the newest real creation timestamp regardless of order or cancellation and follows language changes', async () => {
    const history=signal<any[]>([]);
    TestBed.configureTestingModule({imports:[TranslateModule.forRoot()],providers:[{provide:PanicButtonStore,useValue:{alertHistory:history}},{provide:ReporteService,useValue:{}},{provide:AuthApi,useValue:{}}]});
    const t=await language();
    const view=TestBed.runInInjectionContext(()=>new EmergenciesViewComponent());
    expect(view.latestAlertTime).toBe('Sin alertas');
    history.set([{createdAt:'2026-11-28T12:00:00Z',status:'Cancelada'},{createdAt:'2026-11-27T10:00:00Z',status:'Activa'}]);
    const timestamp=new Date('2026-11-28T12:00:00Z');
    expect(view.latestAlertTime).toBe(new Intl.DateTimeFormat('es-PE',{dateStyle:'short',timeStyle:'short'}).format(timestamp));
    await firstValueFrom(t.use('en'));
    expect(view.latestAlertTime).toBe(new Intl.DateTimeFormat('en-US',{dateStyle:'short',timeStyle:'short'}).format(timestamp));
    history.set([]);expect(view.latestAlertTime).toBe('No alerts yet');
  });
});
