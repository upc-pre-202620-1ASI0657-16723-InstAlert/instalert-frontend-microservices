import { uiMessage } from '../../ui-message';
import { Component, inject, OnDestroy, AfterViewInit, ChangeDetectorRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { EmergencyHttpAdapter } from '../../../../emergencies/infrastructure/adapters/emergency-http.adapter';
import { PanicButtonStore } from '../../../../emergencies/application/state/panic-button.store';
import { environment } from '../../../../../environments/environment';
import * as L from 'leaflet';
import { languageChanges, localizeMap, mapText } from '../../maps/map-i18n';
import { TranslateModule, TranslateService } from '@ngx-translate/core';

interface UserSummary {
  id: number;
  name: string;
  role: string;
  phone: string;
}

interface IncidentSummary {
  id: number;
  type: string;
  address: string;
  severity: string;
  timeReported: string;
  status: string;
}

interface EmergencySummary {
  id: number;
  type: string;
  location: string;
  status: string;
}

@Component({
  selector: 'app-dashboard-view',
  standalone: true,
  imports: [RouterLink, TranslateModule],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.css',
})
export class DashboardViewComponent implements AfterViewInit, OnDestroy {
  roleLabel(value: string) { return uiMessage(this.translate, value); }
  public store = inject(PanicButtonStore);
  private http = inject(HttpClient);
  private emergencies = inject(EmergencyHttpAdapter);
  private cdr = inject(ChangeDetectorRef);
  private translate = inject(TranslateService);
  private userMarker?: L.Marker;
  private mapCleanup?: () => void;
  private destroyed = false;
  private languageSubscription = languageChanges(this.translate).subscribe(() => {
    this.cdr.markForCheck();
  });

  riskLevel: 'safe' | 'warning' | 'danger' = 'safe';
  private map!: L.Map;

  totalCitizens = 0;
  resolvedReportsCount = 0;
  totalCommunities = 0;
  activeEmergenciesCount = 0;

  recentReports: {
    id: number;
    type: string;
    location: string;
    timeReported: string;
    severity: string;
  }[] = [];
  nearbyContacts: { id: number; name: string; avatar: string; role: string }[] = [];

  ngAfterViewInit(): void {
    this.initMap();
    this.loadUsersSummary();
    this.loadRecentReports();
    this.loadCommunitiesCount();
    this.loadActiveEmergencies();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.languageSubscription.unsubscribe();
    this.mapCleanup?.();
    if (this.map) this.map.remove();
  }

  private loadUsersSummary(): void {
    this.http
      .get<{
        count: number;
      }>(`${environment.serverBaseUrl}${environment.apiBasePath}/account/count`)
      .subscribe({
        next: (result) => {
          this.totalCitizens = result.count;
          this.cdr.detectChanges();
        },
        error: (err) => console.error('Error cargando total de cuentas', err),
      });
  }

  private loadCommunitiesCount(): void {
    const url = `${environment.serverBaseUrl}${environment.apiBasePath}/communities`;
    this.http.get<any[]>(url).subscribe({
      next: (communities) => {
        this.totalCommunities = communities.length;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error cargando comunidades', err),
    });
  }

  private loadActiveEmergencies(): void {
    const url = `${environment.serverBaseUrl}${environment.apiBasePath}/emergencies`;
    this.emergencies.getHistory().subscribe({
      next: (emergencies) => {
        const active = emergencies.filter((e) => e.status === 'Activa');
        this.activeEmergenciesCount = active.length;

        if (active.length >= 2) {
          this.riskLevel = 'danger';
        } else if (active.length === 1) {
          this.riskLevel = 'warning';
        } else {
          this.riskLevel = 'safe';
        }

        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error cargando emergencias', err),
    });
  }

  private loadRecentReports(): void {
    const url = `${environment.serverBaseUrl}${environment.apiBasePath}${environment.incidentsEndpointPath}`;
    this.http.get<IncidentSummary[]>(url).subscribe({
      next: (incidents) => {
        this.resolvedReportsCount = incidents.filter((i) => i.status === 'RESOLVED').length;

        this.recentReports = incidents
          .slice()
          .reverse()
          .slice(0, 3)
          .map((i) => ({
            id: i.id,
            type: i.type,
            location: i.address,
            timeReported: i.timeReported,
            severity: (i.severity || 'medium').toLowerCase(),
          }));

        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error cargando reportes', err),
    });
  }

  timeAgo(dateStr: string): string {
    const timestamp = Date.parse(dateStr);
    if (!Number.isFinite(timestamp)) return '';
    const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
    if (minutes < 1) return this.translate.instant('DASHBOARD.TIME_NOW');
    if (minutes < 60) return this.translate.instant('DASHBOARD.TIME_MINUTES', { count: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return this.translate.instant('DASHBOARD.TIME_HOURS', { count: hours });
    return this.translate.instant('DASHBOARD.TIME_DAYS', { count: Math.floor(hours / 24) });
  }

  incidentType(value: string): string {
    const keys: Record<string, string> = {
      'Robo / Asalto': 'REPORTES.TIPO_ROBO_ASALTO',
      'Persona sospechosa': 'REPORTES.TIPO_PERSONA_SOSPECHOSA',
      'Accidente Vial': 'REPORTES.TIPO_ACCIDENTE_VIAL',
      'Emergencia Médica': 'REPORTES.TIPO_EMERGENCIA_MEDICA',
    };
    return keys[value] ? this.translate.instant(keys[value]) : value;
  }

  private locationLabel(): HTMLElement {
    const label = document.createElement('b');
    label.textContent = mapText(this.translate, 'APPROXIMATE');
    return label;
  }

  private initMap(): void {
    this.map = L.map('dashboard-map', { zoomControl: false }).setView([-12.0464, -77.0428], 14);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(this.map);

    this.mapCleanup = localizeMap(this.map, this.translate);
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        if (this.destroyed) return;
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        this.map.setView([lat, lng], 15);

        const userIcon = L.divIcon({
          className: '',
          html: `<div style="width:16px;height:16px;background:#2196F3;border:3px solid white;border-radius:50%;box-shadow:0 0 10px rgba(0,0,0,0.5);"></div>`,
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        });

        this.userMarker = L.marker([lat, lng], { icon: userIcon })
          .addTo(this.map)
          .bindPopup(() => this.locationLabel())
          .openPopup();
      });
    }
  }
}
