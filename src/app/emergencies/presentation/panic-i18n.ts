import { TranslateService } from '@ngx-translate/core';
export function panicLabel(t: TranslateService, value: string | null | undefined): string {
  const keys: Record<string, string> = {
    Activa: 'PANIC_UI.ACTIVE',
    ACTIVE: 'PANIC_UI.ACTIVE',
    ACTIVA: 'PANIC_UI.ACTIVE',
    Cancelada: 'PANIC_UI.CANCELLED',
    CANCELLED: 'PANIC_UI.CANCELLED',
    'Botón de pánico (Emergencia)': 'CONTACTS_UI.PANIC_TYPE',
    'Ubicación desconocida': 'GPS_CONFIRM.ADDRESS_PENDING',
    'Ubicación del navegador': 'GPS_CONFIRM.BROWSER_LOCATION',
  };
  return value ? (keys[value] ? t.instant(keys[value]) : value) : '';
}
