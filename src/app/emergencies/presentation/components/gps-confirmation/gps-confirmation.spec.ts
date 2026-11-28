import es from '../../../../../../public/i18n/es.json';
import en from '../../../../../../public/i18n/en.json';
import { TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { GpsConfirmationComponent } from './gps-confirmation';

describe('Location confirmation language', () => {
  it('switches details, accuracy, address and buttons ES→EN→ES', async () => {
    TestBed.configureTestingModule({
      imports: [GpsConfirmationComponent, TranslateModule.forRoot()],
    });
    const t = TestBed.inject(TranslateService);
    t.setTranslation('es', es);
    t.setTranslation('en', en);
    await firstValueFrom(t.use('es'));
    const f = TestBed.createComponent(GpsConfirmationComponent);
    // Map control language is exercised separately by map-i18n.spec.ts.
    vi.spyOn(
      f.componentInstance as unknown as { initMap: () => void },
      'initMap',
    ).mockImplementation(() => {});
    f.componentRef.setInput('latitude', -17.19);
    f.componentRef.setInput('longitude', -70.93);
    f.componentRef.setInput('accuracy', 5000);
    f.componentRef.setInput('address', 'Ubicación del navegador');
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Ubicación aproximada');
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    for (const label of [
      'GEOLOCATION DETAILS',
      'Latitude',
      'Longitude',
      'Estimated accuracy',
      '±5000 meters',
      'Browser location',
      'Use this location for the alert',
      'Refresh location',
      'Approximate location',
    ])
      expect(f.nativeElement.textContent).toContain(label);
    expect(f.nativeElement.textContent).not.toContain('Moquegua');
    expect(f.nativeElement.textContent).not.toContain('GPS_CONFIRM.');
    await firstValueFrom(t.use('es'));
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Actualizar ubicación');
    f.destroy();
  });
  it('preserves provided addresses and prevents confirming a loading or incomplete location', async () => {
    TestBed.configureTestingModule({
      imports: [GpsConfirmationComponent, TranslateModule.forRoot()],
    });
    const t = TestBed.inject(TranslateService);
    t.setTranslation('en', en);
    await firstValueFrom(t.use('en'));
    const f = TestBed.createComponent(GpsConfirmationComponent);
    vi.spyOn(
      f.componentInstance as unknown as { initMap: () => void },
      'initMap',
    ).mockImplementation(() => {});
    const emit = vi.spyOn(f.componentInstance.onConfirm, 'emit');
    f.componentRef.setInput('address', 'Av. del Parque');
    f.detectChanges();
    f.componentInstance.confirmLocation();
    expect(emit).not.toHaveBeenCalled();
    expect(f.componentInstance.addressText()).toBe('Av. del Parque');
    expect(f.componentInstance.accuracyText()).toBe('Accuracy unavailable');
    f.componentRef.setInput('latitude', 12);
    f.componentRef.setInput('longitude', 20);
    f.componentRef.setInput('isLoading', true);
    f.detectChanges();
    f.componentInstance.confirmLocation();
    expect(emit).not.toHaveBeenCalled();
    f.componentRef.setInput('isLoading', false);
    f.detectChanges();
    f.componentInstance.confirmLocation();
    expect(emit).toHaveBeenCalledOnce();
    expect(f.componentInstance.coordinate(12)).toBe('12°');
    f.destroy();
  });
});
