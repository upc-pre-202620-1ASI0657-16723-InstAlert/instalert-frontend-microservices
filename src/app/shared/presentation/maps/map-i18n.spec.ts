import { TestBed } from '@angular/core/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import * as L from 'leaflet';
import es from '../../../../../public/i18n/es.json';
import en from '../../../../../public/i18n/en.json';
import { localizeMap, mapText, incidentStatus, incidentType } from './map-i18n';

describe('Map language lifecycle', () => {
  let translate: TranslateService;
  let container: HTMLDivElement;
  let map: L.Map;
  let cleanup: () => void;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideTranslateService()] });
    translate = TestBed.inject(TranslateService);
    container = document.createElement('div');
    container.style.height = '300px';
    container.style.width = '400px';
    document.body.append(container);
    map = L.map(container, {
      zoomControl: false,
      zoomAnimation: false,
      fadeAnimation: false,
    }).setView([0, 0], 13);
    cleanup = localizeMap(map, translate);
  });
  afterEach(() => {
    cleanup();
    map.remove();
    container.remove();
  });
  it('does not expose translation keys before the initial dictionary arrives', () => {
    expect(container.querySelector('.leaflet-control-zoom-in')?.getAttribute('title')).toBe(
      'Zoom in',
    );
    expect(container.textContent).not.toContain('MAP.');
    expect(mapText(translate, 'APPROXIMATE')).toBe('Approximate location');
  });
  it('updates zoom labels when only the fallback dictionary finishes loading', async () => {
    translate.setTranslation('es', es);
    await firstValueFrom(translate.setFallbackLang('es'));
    expect(container.querySelector('.leaflet-control-zoom-in')?.getAttribute('title')).toBe(
      'Acercar',
    );
    expect(container.querySelector('.leaflet-control-zoom-out')?.getAttribute('title')).toBe(
      'Alejar',
    );
  });
  it('switches zoom controls, open popup text and close labels in both directions', async () => {
    translate.setTranslation('es', es);
    translate.setTranslation('en', en);
    await firstValueFrom(translate.use('es'));
    L.popup({ autoPan: false })
      .setLatLng([0, 0])
      .setContent(() => {
        const node = document.createElement('b');
        node.textContent = mapText(translate, 'APPROXIMATE');
        return node;
      })
      .openOn(map);
    expect(container.querySelector('.leaflet-popup-content')?.textContent).toBe(
      'Ubicación aproximada',
    );
    expect(container.querySelector('.leaflet-popup-close-button')?.getAttribute('aria-label')).toBe(
      'Cerrar ventana',
    );
    await firstValueFrom(translate.use('en'));
    expect(container.querySelector('.leaflet-control-zoom-in')?.getAttribute('title')).toBe(
      'Zoom in',
    );
    expect(container.querySelector('.leaflet-popup-content')?.textContent).toBe(
      'Approximate location',
    );
    expect(container.querySelector('.leaflet-popup-close-button')?.getAttribute('aria-label')).toBe(
      'Close popup',
    );
    await firstValueFrom(translate.use('es'));
    expect(container.querySelector('.leaflet-popup-content')?.textContent).toBe(
      'Ubicación aproximada',
    );
    expect(container.querySelectorAll('.leaflet-control-zoom').length).toBe(1);
  });
  it('translates known report types and statuses but preserves user text', async () => {
    translate.setTranslation('en', en);
    await firstValueFrom(translate.use('en'));
    expect(incidentType(translate, 'Persona sospechosa')).toBe('Suspicious person');
    expect(incidentStatus(translate, 'RESOLVED')).toBe(en.REPORTES.ESTADO_RESUELTO);
    expect(incidentType(translate, 'User-provided type')).toBe('User-provided type');
  });
  it('removes controls and stops listening when the view is destroyed', async () => {
    cleanup();
    translate.setTranslation('es', es);
    await firstValueFrom(translate.use('es'));
    expect(container.querySelector('.leaflet-control-zoom')).toBeNull();
  });
});
