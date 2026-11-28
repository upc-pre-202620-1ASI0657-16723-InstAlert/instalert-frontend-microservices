import { panicLabel } from '../../panic-i18n';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Component, input, inject } from '@angular/core';
import { AlertHistory } from '../../../domain/entities/emergency-alert.entity';
import { PanicButtonStore } from '../../../application/state/panic-button.store';

@Component({
  selector: 'app-alert-history-list',
  standalone: true,
  imports: [TranslateModule],
  templateUrl: './alert-history-list.html',
  styleUrl: './alert-history-list.css',
})
export class AlertHistoryListComponent {
  private translate = inject(TranslateService);
  label(value: string) {
    return panicLabel(this.translate, value);
  }
  date(value: AlertHistory) {
    return value.createdAt
      ? new Date(value.createdAt).toLocaleString(
          this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'en',
        )
      : value.time;
  }
  alerts = input<AlertHistory[]>([]);
  private store = inject(PanicButtonStore);
  cancelar(item: AlertHistory) {
    void this.store.cancelAlert(item.id);
  }
}
