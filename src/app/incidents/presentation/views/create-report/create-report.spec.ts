import { TestBed } from '@angular/core/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { CrearReporteComponent } from './create-report';
import type { ReporteService } from '../../../../shared/services/reporte.service';
import type { Router } from '@angular/router';
import type { UserStore } from '../../../../account/application/user-store';
import type { ChangeDetectorRef } from '@angular/core';
import { of } from 'rxjs';

describe('Incident location selection', () => {
  let view: CrearReporteComponent;
  let reports: { crearReporte: ReturnType<typeof vi.fn> };
  let router: { navigate: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideTranslateService()] });
    reports = { crearReporte: vi.fn(() => of({ id: 90 })) };
    router = { navigate: vi.fn() };
    view = new CrearReporteComponent(
      reports as unknown as ReporteService,
      router as unknown as Router,
      { user: () => ({ id: 7 }), isLoggedIn: () => true } as unknown as UserStore,
      { markForCheck: vi.fn() } as unknown as ChangeDetectorRef,
      TestBed.inject(TranslateService),
    );
    Object.assign(view.nuevoReporte, {
      tipo: 'Accidente Vial',
      severity: 'high',
      descripcion: 'Synthetic report',
      fecha: '2026-11-16T12:00:00Z',
    });
  });
  afterEach(() => {
    view.ngOnDestroy();
    vi.unstubAllGlobals();
  });
  it('does not publish the initial map center as the incident location', async () => {
    await view.publicarReporte();
    expect(reports.crearReporte).not.toHaveBeenCalled();
    expect(view.error).toBe('RISK.CONFIRM_POINT');
  });
  it('requires choosing the incident point when browser location is very coarse', () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (success: PositionCallback) =>
          success({
            coords: { latitude: -17.19, longitude: -70.93, accuracy: 5000 },
          } as GeolocationPosition),
      },
    });
    view.obtenerUbicacionActual();
    expect(view.accuracyM).toBe(5000);
    expect(view.locationConfirmed).toBe(false);
    expect(view.locationMessage).toBe('RISK.GPS_COARSE');
    view.seleccionarUbicacion(-12.04, -77.04);
    expect(view.locationConfirmed).toBe(true);
  });
  it('does not replace a manually selected point with a late GPS response', () => {
    let callback!: PositionCallback;
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (success: PositionCallback) => {
          callback = success;
        },
      },
    });
    view.obtenerUbicacionActual();
    view.seleccionarUbicacion(-12.04, -77.04);
    callback({
      coords: { latitude: -17.19, longitude: -70.93, accuracy: 5000 },
    } as GeolocationPosition);
    expect(view.nuevoReporte.lat).toBe(-12.04);
    expect(view.nuevoReporte.lng).toBe(-77.04);
    expect(view.locationConfirmed).toBe(true);
  });
  it('preserves the written reference and sends the selected coordinates without reverse lookup', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    view.seleccionarUbicacion(-12.04, -77.04);
    view.manualAddress = '  Avenida de prueba, cuadra 2  ';
    await view.publicarReporte();
    expect(fetcher).not.toHaveBeenCalled();
    expect(reports.crearReporte).toHaveBeenCalledWith(
      expect.objectContaining({
        address: 'Avenida de prueba, cuadra 2',
        latitude: -12.04,
        longitude: -77.04,
      }),
    );
  });
  it('keeps explicit coordinates when automatic address lookup fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Unavailable')));
    view.seleccionarUbicacion(-12.04, -77.04);
    await view.publicarReporte();
    expect(reports.crearReporte).toHaveBeenCalledWith(
      expect.objectContaining({
        address: 'Lat: -12.0400, Lng: -77.0400',
        latitude: -12.04,
        longitude: -77.04,
      }),
    );
  });
});
