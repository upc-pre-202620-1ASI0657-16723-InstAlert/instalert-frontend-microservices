import { panicLabel } from '../../panic-i18n';
import { incidentType, incidentStatus } from '../../../../shared/presentation/maps/map-i18n';
import { Component, inject, OnInit, effect } from '@angular/core';
import { PanicButtonStore } from '../../../application/state/panic-button.store';
import { LocationPermissionModal } from '../../components/location-permission-modal/location-permission-modal';
import { GpsConfirmationComponent } from '../../components/gps-confirmation/gps-confirmation';
import { PanicButtonComponent } from '../../components/panic-button/panic-button';
import { ActiveAlertStatusComponent } from '../../components/active-alert-status/active-alert-status';
import { AlertHistoryListComponent } from '../../components/alert-history-list/alert-history-list';
import { EmergencyMapComponent } from '../../components/emergency-map/emergency-map';
import { ReporteService } from '../../../../shared/services/reporte.service';
import { AuthApi } from '../../../../account/infrastructure/auth-api';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { NgClass } from '@angular/common';

@Component({
  selector: 'app-emergencies-view',
  standalone: true,
  imports: [
    LocationPermissionModal,
    GpsConfirmationComponent,
    PanicButtonComponent,
    ActiveAlertStatusComponent,
    AlertHistoryListComponent,
    EmergencyMapComponent,
    NgClass,
    TranslateModule,
  ],
  templateUrl: './emergencies-view.html',
  styleUrl: './emergencies-view.css',
})
export class EmergenciesViewComponent implements OnInit {
  private translate = inject(TranslateService);
  label(value: string) {
    return panicLabel(this.translate, value);
  }
  incidentTitle(value: string) {
    return incidentType(this.translate, value);
  }
  incidentState(value: string) {
    return incidentStatus(this.translate, value);
  }
  incidentLocation(inc: any) {
    return `${inc.address || ''} • ${inc.distance || this.translate.instant('PANIC_UI.DISTANCE_UNKNOWN')} • ${this.formatTimeAgo(inc.date)}`;
  }
  public store = inject(PanicButtonStore);
  private reporteService = inject(ReporteService);
  private authApi = inject(AuthApi);

  public isFetchingLocation = false;
  public activeIncidents: any[] = [];
  public totalUsers = 0;
  public totalActiveAlertsCount = 0;
  public gpsPrecision = '0';
  get latestAlertTime(): string {
    const timestamps = this.store.alertHistory()
      .map(alert => alert.createdAt ? Date.parse(alert.createdAt) : NaN)
      .filter(Number.isFinite);
    if (!timestamps.length) return this.translate.instant('PANIC_UI.NO_ALERTS');
    const locale = (this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'en').startsWith('es') ? 'es-PE' : 'en-US';
    return new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' })
      .format(new Date(Math.max(...timestamps)));
  }

  constructor() {
    effect(() => {
      const history = this.store.alertHistory();
      this.calculateActiveAlertsCount(history);
    });
  }

  ngOnInit() {
    this.store.loadHistory();
    if (this.store.permissionState() === 'granted') {
      this.fetchLocation();
    }
    this.loadDashboardData();
  }

  handlePermissionDecision(granted: boolean) {
    this.store.setPermission(granted);
    if (granted) {
      this.fetchLocation();
    }
  }

  async fetchLocation() {
    this.isFetchingLocation = true;
    try {
      await this.store.requestLocation();
    } catch (error) {
      this.store.error.set('PANIC_UI.LOCATION_ERROR');
    } finally {
      this.isFetchingLocation = false;
    }
  }

  handleLocationConfirmed() {
    this.store.confirmLocation();
    this.calculateGpsPrecision();
  }

  handleAlertDispatch() {
    this.store.dispatchAlert();
  }

  handleCancelAlert() {
    this.store.cancelAlert();
  }

  returnToDashboard() {
    this.store.resetToIdle();
  }

  loadDashboardData() {
    this.authApi.getCount().subscribe((result) => {
      this.totalUsers = result.count;
    });

    this.reporteService.getReportes().subscribe((reportes) => {
      const active = reportes
        .filter(
          (r) =>
            r.status === 'ACTIVE' ||
            r.statusText === 'ACTIVA' ||
            r.severity === 'HIGH' ||
            r.severity === 'CRITICAL' ||
            r.severity === 'WARNING',
        )
        .slice(0, 3);

      this.activeIncidents = active.map((r) => {
        const myLoc = this.store.currentLocation();
        const incLat = r.latitude || r.coords?.[0];
        const incLng = r.longitude || r.coords?.[1];
        let distanceStr = '';

        if (myLoc && incLat && incLng) {
          const distKm = this.getDistanceFromLatLonInKm(
            myLoc.latitude,
            myLoc.longitude,
            incLat,
            incLng,
          );
          distanceStr = distKm < 1 ? `${Math.floor(distKm * 1000)} m` : `${distKm.toFixed(1)} km`;
        }

        return {
          id: r.id,
          title: r.type || r.tipo,
          address: r.address || r.direccion,
          distance: distanceStr,
          date: r.timeReported || r.tiempo,
          severityClass: this.mapSeverityToClass(r.severity || r.nivelRiesgo),
          statusText: r.status || r.statusText || 'ACTIVE',
        };
      });

      this.calculateActiveAlertsCount(this.store.alertHistory());
    });
  }

  calculateActiveAlertsCount(history: any[]) {
    const activeEmergencies = history.filter((a) => a.status === 'Activa').length;
    this.totalActiveAlertsCount = activeEmergencies;
  }

  calculateGpsPrecision() {
    const acc = this.store.currentLocation()?.accuracy || 100;
    const precision = acc;
    this.gpsPrecision = precision.toFixed(1);
  }

  private formatTimeAgo(dateString: string): string {
    if (!dateString) return this.translate.instant('PANIC_UI.JUST_NOW');
    const past = new Date(dateString).getTime();
    if (isNaN(past)) return this.translate.instant('PANIC_UI.JUST_NOW');

    const diffMin = Math.floor((Date.now() - past) / 60000);
    if (diffMin < 1) return this.translate.instant('PANIC_UI.JUST_NOW');
    if (diffMin < 60) return this.translate.instant('PANIC_UI.MINUTES', { count: diffMin });
    return this.translate.instant('PANIC_UI.HOURS', { count: Math.floor(diffMin / 60) });
  }

  private mapSeverityToClass(severity: string) {
    const s = severity?.toLowerCase();
    if (s === 'high' || s === 'critical' || s === 'red') return { bg: 'bg-red', text: 'st-red' };
    if (s === 'medium' || s === 'warning' || s === 'orange')
      return { bg: 'bg-yellow', text: 'st-yellow' };
    return { bg: 'bg-green', text: 'st-green' };
  }

  private getDistanceFromLatLonInKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371;
    const dLat = this.deg2rad(lat2 - lat1);
    const dLon = this.deg2rad(lon2 - lon1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.deg2rad(lat1)) *
        Math.cos(this.deg2rad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private deg2rad(deg: number) {
    return deg * (Math.PI / 180);
  }
}
