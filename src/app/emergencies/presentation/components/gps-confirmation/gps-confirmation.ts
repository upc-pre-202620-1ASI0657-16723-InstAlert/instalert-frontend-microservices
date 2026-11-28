import { Component, input, output, inject, AfterViewInit, OnDestroy } from '@angular/core';
import * as L from 'leaflet';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { localizeMap, mapText } from '../../../../shared/presentation/maps/map-i18n';

@Component({
  selector: 'app-gps-confirmation',
  standalone: true,
  imports: [TranslateModule],
  templateUrl: './gps-confirmation.html',
  styleUrl: './gps-confirmation.css',
})
export class GpsConfirmationComponent implements AfterViewInit, OnDestroy {
  latitude = input<number | undefined>();
  longitude = input<number | undefined>();
  accuracy = input<number | undefined>();
  address = input<string | undefined>();
  isLoading = input<boolean>(false);

  onConfirm = output<void>();
  onRequestLocation = output<void>();

  private translate = inject(TranslateService);
  private map!: L.Map;
  private cleanupMap?: () => void;
  private initTimer?: ReturnType<typeof setTimeout>;
  hasLocation() {
    return Number.isFinite(this.latitude()) && Number.isFinite(this.longitude());
  }
  accuracyText() {
    const value = this.accuracy();
    return value !== undefined && Number.isFinite(value) && value >= 0
      ? `±${value} ${this.translate.instant('GPS_CONFIRM.METERS')}`
      : this.translate.instant('GPS_CONFIRM.UNKNOWN');
  }
  precisionKey() {
    const value = this.accuracy();
    return value === undefined || !Number.isFinite(value) || value < 0
      ? 'UNKNOWN'
      : value <= 100
        ? 'PRECISE'
        : value <= 1000
          ? 'MODERATE'
          : 'APPROXIMATE';
  }
  coordinate(value: number | undefined) {
    return value !== undefined && Number.isFinite(value) ? `${value}°` : '—';
  }
  addressText() {
    const value = this.address();
    return value === 'Ubicación del navegador'
      ? this.translate.instant('GPS_CONFIRM.BROWSER_LOCATION')
      : value || this.translate.instant('GPS_CONFIRM.ADDRESS_PENDING');
  }

  ngAfterViewInit() {
    this.initTimer = setTimeout(() => {
      this.initMap();
    }, 100);
  }

  ngOnDestroy() {
    clearTimeout(this.initTimer);
    this.cleanupMap?.();
    if (this.map) this.map.remove();
  }

  private initMap() {
    const lat = this.latitude() ?? -12.0464;
    const lng = this.longitude() ?? -77.0428;

    this.map = L.map('gps-confirm-map', { zoomControl: false }).setView([lat, lng], 15);

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
    }).addTo(this.map);

    const userIcon = L.divIcon({
      className: '',
      html: `<div style="width:16px;height:16px;background:#2196F3;border:3px solid white;border-radius:50%;box-shadow:0 0 10px rgba(33,150,243,0.8);"></div>`,
      iconSize: [22, 22],
      iconAnchor: [11, 11],
    });

    L.marker([lat, lng], { icon: userIcon })
      .addTo(this.map)
      .bindPopup(() => {
        const node = document.createElement('b');
        node.textContent = mapText(this.translate, 'APPROXIMATE');
        return node;
      })
      .openPopup();
    this.cleanupMap = localizeMap(this.map, this.translate);
  }

  confirmLocation() {
    if (!this.isLoading() && this.hasLocation()) this.onConfirm.emit();
  }

  refreshLocation() {
    this.onRequestLocation.emit();
  }
}
