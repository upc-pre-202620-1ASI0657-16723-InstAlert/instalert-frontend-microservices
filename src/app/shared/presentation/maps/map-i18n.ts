import * as L from 'leaflet';
import { TranslateService } from '@ngx-translate/core';
import { merge } from 'rxjs';

const initialLabels: Record<string, [string, string]> = {
  ZOOM_IN: ['Acercar', 'Zoom in'],
  ZOOM_OUT: ['Alejar', 'Zoom out'],
  CLOSE: ['Cerrar ventana', 'Close popup'],
  APPROXIMATE: ['Ubicación aproximada', 'Approximate location'],
  REPORT_POINT: ['Punto del reporte', 'Report location'],
};
/** Never show translation keys while the first dictionary is still loading. */
export function mapText(t: TranslateService, name: string): string {
  const key = 'MAP.' + name;
  const translated = t.instant(key);
  if (translated !== key) return translated;
  const lang = t.getCurrentLang() || t.getFallbackLang() || 'en';
  return initialLabels[name]?.[lang.startsWith('es') ? 0 : 1] || '';
}
export function languageChanges(t: TranslateService) {
  return merge(t.onLangChange, t.onFallbackLangChange, t.onTranslationChange);
}
export function localizeMap(map: L.Map, t: TranslateService, afterUpdate?: () => void): () => void {
  let zoom: L.Control.Zoom | undefined;
  const closeLabels = () =>
    map
      .getContainer()
      .querySelectorAll('.leaflet-popup-close-button')
      .forEach((button) => {
        button.setAttribute('aria-label', mapText(t, 'CLOSE'));
        button.setAttribute('title', mapText(t, 'CLOSE'));
      });
  const update = () => {
    zoom?.remove();
    zoom = L.control
      .zoom({ zoomInTitle: mapText(t, 'ZOOM_IN'), zoomOutTitle: mapText(t, 'ZOOM_OUT') })
      .addTo(map);
    afterUpdate?.();
    map.eachLayer((layer) => {
      if (layer instanceof L.Popup) layer.update();
    });
    closeLabels();
  };
  const subscription = languageChanges(t).subscribe(update);
  map.on('popupopen', closeLabels);
  update();
  return () => {
    subscription.unsubscribe();
    map.off('popupopen', closeLabels);
    zoom?.remove();
  };
}
export function incidentType(t: TranslateService, value: string): string {
  const keys: Record<string, string> = {
    'Robo / Asalto': 'TIPO_ROBO_ASALTO',
    'Persona sospechosa': 'TIPO_PERSONA_SOSPECHOSA',
    'Accidente Vial': 'TIPO_ACCIDENTE_VIAL',
    'Emergencia Médica': 'TIPO_EMERGENCIA_MEDICA',
  };
  return keys[value] ? t.instant('REPORTES.' + keys[value]) : value;
}
export function incidentStatus(t: TranslateService, value: string): string {
  const keys: Record<string, string> = {
    ACTIVE: 'ESTADO_ACTIVA',
    ACTIVA: 'ESTADO_ACTIVA',
    ACTIVO: 'ESTADO_ACTIVA',
    RESOLVED: 'ESTADO_RESUELTO',
    RESUELTO: 'ESTADO_RESUELTO',
    CLOSED: 'ESTADO_CERRADO',
    CERRADO: 'ESTADO_CERRADO',
    'EN REVISIÓN': 'ESTADO_EN_REVISION',
  };
  return keys[value] ? t.instant('REPORTES.' + keys[value]) : value;
}
