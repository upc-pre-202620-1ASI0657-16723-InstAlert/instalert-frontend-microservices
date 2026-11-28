import { Component, AfterViewInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, Router } from '@angular/router';
import { ReporteService } from '../../../../shared/services/reporte.service';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { UserStore } from '../../../../account/application/user-store';

import * as L from 'leaflet';
import { Subscription } from 'rxjs';
import {
  languageChanges,
  localizeMap,
  mapText,
} from '../../../../shared/presentation/maps/map-i18n';

@Component({
  selector: 'app-crear-reporte',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TranslateModule],
  templateUrl: './create-report.html',
  styleUrls: ['./create-report.css', './location-feedback.css'],
})
export class CrearReporteComponent implements AfterViewInit, OnDestroy {
  nuevoReporte = {
    tipo: '',
    ubicacion: '',
    descripcion: '',
    lat: -12.1222,
    lng: -77.0298,
    fecha: '',
    severity: '',
    estado: 'red',
    statusText: 'ACTIVA',
  };

  locationConfirmed = false;
  locating = false;
  accuracyM: number | null = null;
  manualAddress = '';
  locationMessage = 'RISK.SELECT_POINT';
  private languageSubscription: Subscription;
  private mapCleanup?: () => void;
  private locationRequest = 0;
  private destroyed = false;

  previewUrl: string | null = null;
  selectedFile: File | null = null;
  error = '';
  sending = false;
  createdId: number | null = null;
  private map: any;
  private marker: any;

  constructor(
    private reporteService: ReporteService,
    private router: Router,
    private userStore: UserStore,
    private cdr: ChangeDetectorRef,
    private translate: TranslateService,
  ) {
    this.languageSubscription = languageChanges(translate).subscribe(() => this.cdr.markForCheck());
  }

  ngAfterViewInit() {
    queueMicrotask(() => {
      if (this.destroyed) return;
      this.initMap();
      this.obtenerUbicacionActual();
      this.cdr.markForCheck();
    });
  }

  private initMap() {
    this.map = L.map('map-form', { zoomControl: false }).setView(
      [this.nuevoReporte.lat, this.nuevoReporte.lng],
      15,
    );

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
    }).addTo(this.map);

    this.marker = L.marker([this.nuevoReporte.lat, this.nuevoReporte.lng], {
      draggable: true,
      icon: L.divIcon({className:'',html:'<span aria-hidden="true" style="display:block;width:20px;height:20px;border:3px solid white;border-radius:50%;background:#00c985;box-shadow:0 2px 8px #0008"></span>',iconSize:[26,26],iconAnchor:[13,13]}),
    }).addTo(this.map);

    this.mapCleanup = localizeMap(this.map, this.translate, () => {
      const marker = this.marker?.getElement();
      marker?.setAttribute('aria-label', mapText(this.translate, 'REPORT_POINT'));
      marker?.setAttribute('alt', mapText(this.translate, 'REPORT_POINT'));
      marker?.setAttribute('title', mapText(this.translate, 'REPORT_POINT'));
    });
    this.marker.on('dragend', () => {
      const point = this.marker.getLatLng();
      this.seleccionarUbicacion(point.lat, point.lng);
    });
    this.map.on('click', (event: L.LeafletMouseEvent) => {
      this.seleccionarUbicacion(event.latlng.lat, event.latlng.lng);
    });
  }

  ngOnDestroy() {
    this.destroyed = true;
    this.locationRequest++;
    this.languageSubscription.unsubscribe();
    this.mapCleanup?.();
    this.map?.remove();
  }

  seleccionarUbicacion(lat: number, lng: number) {
    if (this.sending) return;
    this.locationRequest++;
    this.locating = false;
    this.accuracyM = null;
    this.setPoint(lat, lng);
    this.locationConfirmed = true;
    this.locationMessage = 'RISK.POINT_SELECTED';
    this.cdr.markForCheck();
  }

  private setPoint(lat: number, lng: number) {
    this.nuevoReporte.lat = lat;
    this.nuevoReporte.lng = lng;
    this.nuevoReporte.ubicacion = `Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`;
    this.marker?.setLatLng([lat, lng]);
  }

  obtenerUbicacionActual() {
    if (this.sending) return;
    if (!navigator.geolocation) {
      this.locationMessage = 'RISK.NO_GEO';
      return;
    }
    const request = ++this.locationRequest;
    this.locating = true;
    this.locationMessage = 'RISK.LOCATING';
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (request !== this.locationRequest) return;
        this.locating = false;
        this.setPoint(position.coords.latitude, position.coords.longitude);
        this.accuracyM = Number.isFinite(position.coords.accuracy)
          ? Math.round(position.coords.accuracy)
          : null;
        this.locationConfirmed = this.accuracyM !== null && this.accuracyM <= 1000;
        this.locationMessage = this.locationConfirmed
          ? 'RISK.GPS_ACCURATE'
          : this.accuracyM === null
            ? 'RISK.GPS_UNKNOWN'
            : 'RISK.GPS_COARSE';
        this.map?.setView(
          [position.coords.latitude, position.coords.longitude],
          this.locationConfirmed ? 16 : 13,
        );
        this.cdr.markForCheck();
      },
      () => {
        if (request !== this.locationRequest) return;
        this.locating = false;
        this.locationMessage = 'RISK.GEO_ERROR';
        this.cdr.markForCheck();
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  }

  cambiarUbicacion() {
    const center = this.map.getCenter();
    this.seleccionarUbicacion(center.lat, center.lng);
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      if (
        file.size > 5 * 1024 * 1024 ||
        !['image/png', 'image/jpeg', 'application/pdf'].includes(file.type)
      ) {
        this.error = 'RISK.FILE_ERROR';
        this.selectedFile = null;
        this.previewUrl = null;
        return;
      }
      this.selectedFile = file;
      this.error = '';
      this.previewUrl = null;
      if (file.type === 'application/pdf') return;
      const reader = new FileReader();
      reader.onload = () => {
        this.previewUrl = reader.result as string;
      };
      reader.readAsDataURL(file);
    }
  }

  removeFile() {
    if (this.sending) return;
    this.selectedFile = null;
    this.previewUrl = null;
  }

  async publicarReporte() {
    if (this.sending) return;
    if (this.createdId) {
      this.uploadAndFinish(this.createdId);
      return;
    }
    if (!this.locationConfirmed) {
      this.error = 'RISK.CONFIRM_POINT';
      return;
    }
    this.locationRequest++;
    this.locating = false;
    this.sending = true;
    this.error = '';
    const user = this.userStore.user();
    if (!user || !this.userStore.isLoggedIn()) {
      this.sending = false;
      this.error = 'REPORT_FLOW.SESSION_ERROR';
      return;
    }
    if (!this.nuevoReporte.fecha) {
      this.nuevoReporte.fecha = new Date().toISOString();
    }
    if (
      !this.nuevoReporte.tipo.trim() ||
      !this.nuevoReporte.descripcion.trim() ||
      !this.nuevoReporte.severity ||
      !Number.isFinite(Date.parse(this.nuevoReporte.fecha))
    ) {
      this.sending = false;
      this.error = 'RISK.FIELDS_ERROR';
      return;
    }

    const direccion =
      this.manualAddress.trim() ||
      (await this.obtenerDireccionDesdeCoordenadas(this.nuevoReporte.lat, this.nuevoReporte.lng));

    this.nuevoReporte.ubicacion = direccion;

    const reporteFinal = {
      userId: user.id,
      type: this.nuevoReporte.tipo,
      severity: this.nuevoReporte.severity.toUpperCase(),
      timeReported: new Date(this.nuevoReporte.fecha).toISOString(),
      address: this.nuevoReporte.ubicacion,
      description: this.nuevoReporte.descripcion,
      status: 'ACTIVE',
      latitude: this.nuevoReporte.lat,
      longitude: this.nuevoReporte.lng,
    };

    this.reporteService.crearReporte(reporteFinal).subscribe({
      next: (saved) => {
        this.createdId = saved.id;
        this.uploadAndFinish(saved.id);
      },
      error: () => {
        this.sending = false;
        this.error = 'RISK.SAVE_ERROR';
        this.cdr.markForCheck();
      },
    });
  }

  private uploadAndFinish(id: number) {
    this.sending = true;
    if (!this.selectedFile) {
      this.sending = false;
      this.router.navigate(['/app/reportes']);
      return;
    }
    this.reporteService.subirEvidencia(id, this.selectedFile).subscribe({
      next: () => {
        this.sending = false;
        this.router.navigate(['/app/reportes']);
      },
      error: () => {
        this.sending = false;
        this.error = 'RISK.UPLOAD_ERROR';
        this.cdr.markForCheck();
      },
    });
  }
  private async obtenerDireccionDesdeCoordenadas(lat: number, lng: number): Promise<string> {
    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
        { signal: AbortSignal.timeout(3000) },
      );

      if (!response.ok) throw new Error('Address lookup unavailable');
      const data = await response.json();
      const address = data.address || {};

      const calle = address.road || address.pedestrian || address.footway || '';
      const numero = address.house_number || '';
      const distrito = address.suburb || address.neighbourhood || address.city_district || '';

      const direccionFormateada = [`${calle} ${numero}`.trim(), distrito]
        .filter(Boolean)
        .join(', ');

      return (
        direccionFormateada ||
        data.display_name ||
        `Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`
      ).slice(0, 255);
    } catch (error) {
      console.error('Error al obtener dirección:', error);
      return `Lat: ${lat.toFixed(4)}, Lng: ${lng.toFixed(4)}`;
    }
  }
}
