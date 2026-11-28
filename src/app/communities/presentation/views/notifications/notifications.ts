import { Component, inject, signal, OnDestroy, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { environment } from '../../../../../environments/environment';
import { UserStore } from '../../../../account/application/user-store';
interface Contact {
  id: string;
  requester: string;
  recipient: string;
  status: string;
}
interface Notice {
  id: string;
  event_type: string;
  payload: string;
  received_at: string;
  read_at: string | null;
}
interface Entry {
  accountId: string;
  name: string;
}
@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [FormsModule, TranslateModule],
  templateUrl: './notifications.html',
  styleUrl: './notifications.css',
})
export class NotificationsView implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private translate = inject(TranslateService);
  private user = inject(UserStore);
  private base = environment.serverBaseUrl + environment.apiBasePath + '/communities';
  contacts = signal<Contact[]>([]);
  notices = signal<Notice[]>([]);
  directory = signal<Entry[]>([]);
  enabled = signal(true);
  error = signal('');
  search = '';
  loadingDirectory = signal(true);
  directoryError = signal('');
  busy = signal(false);
  page = 0;
  private timer?: ReturnType<typeof setInterval>;
  private destroyed = false;
  me() {
    return this.user.user()?.accountId;
  }
  ngOnInit() {
    this.http
      .get<Entry[]>(environment.serverBaseUrl + environment.apiBasePath + '/account/directory')
      .subscribe({
        next: (v) => {
          this.directory.set(v.filter((x) => x.accountId !== this.me()));
          this.loadingDirectory.set(false);
        },
        error: () => {
          this.directoryError.set('CONTACTS_UI.DIRECTORY_ERROR');
          this.loadingDirectory.set(false);
        },
      });
    this.http.get<{ enabled: boolean }>(this.base + '/notification-preferences').subscribe({
      next: (v) => this.enabled.set(v.enabled),
      error: () => this.error.set('CONTACTS_UI.PREFERENCES_LOAD_ERROR'),
    });
    this.refresh();
    this.timer = setInterval(() => this.refresh(), 3000);
  }
  ngOnDestroy() {
    this.destroyed = true;
    clearInterval(this.timer);
  }
  refresh() {
    const account = this.me();
    this.http.get<Contact[]>(this.base + '/contacts').subscribe({
      next: (v) => {
        if (!this.destroyed && account === this.me()) this.contacts.set(v);
      },
      error: () => this.error.set('CONTACTS_UI.REFRESH_ERROR'),
    });
    this.http.get<Notice[]>(this.base + '/notifications?page=' + this.page).subscribe({
      next: (v) => {
        if (!this.destroyed && account === this.me()) {
          this.notices.set(v);
          this.error.set('');
        }
      },
      error: () => this.error.set('CONTACTS_UI.INBOX_ERROR'),
    });
  }
  visibleDirectory() {
    const query = this.search.trim().toLocaleLowerCase();
    return this.directory().filter((person) => person.name.toLocaleLowerCase().includes(query));
  }
  link(accountId: string) {
    return this.contacts().find(
      (contact) => contact.requester === accountId || contact.recipient === accountId,
    );
  }
  initials(name: string) {
    return (
      name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toLocaleUpperCase() || '?'
    );
  }
  status(contact: Contact) {
    switch (contact.status) {
      case 'ACCEPTED':
        return 'CONTACTS_UI.CONTACT_ACCEPTED';
      case 'PENDING':
        return contact.recipient === this.me()
          ? 'CONTACTS_UI.INVITATION_RECEIVED'
          : 'CONTACTS_UI.INVITATION_SENT';
      case 'REJECTED':
        return 'CONTACTS_UI.INVITATION_REJECTED';
      case 'REVOKED':
        return 'CONTACTS_UI.CONTACT_REVOKED';
      default:
        return 'CONTACTS_UI.NO_CONNECTION';
    }
  }
  reject(id: string) {
    this.action(this.http.put(this.base + '/contacts/' + id + '/reject', {}));
  }
  name(id: string) {
    return this.directory().find((x) => x.accountId === id)?.name ?? id;
  }
  alertType(value: string) {
    return ['Botón de pánico (Emergencia)', 'PANIC'].includes(value)
      ? this.translate.instant('CONTACTS_UI.PANIC_TYPE')
      : value;
  }
  date(value: string) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '—';
    const lang = this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'en';
    return new Intl.DateTimeFormat(lang.startsWith('es') ? 'es-PE' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(date);
  }
  payload(n: Notice) {
    return JSON.parse(n.payload) as {
      accountId: string;
      id: string;
      status: string;
      type: string;
      latitude: number;
      longitude: number;
    };
  }
  private action(request: import('rxjs').Observable<unknown>) {
    if (this.busy()) return;
    this.busy.set(true);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.error.set('');
        this.refresh();
      },
      error: () => {
        this.busy.set(false);
        this.error.set('CONTACTS_UI.OPERATION_ERROR');
      },
    });
  }
  invite(accountId: string) {
    this.action(this.http.post(this.base + '/contacts', { accountId }));
  }
  accept(id: string) {
    this.action(this.http.put(this.base + '/contacts/' + id + '/accept', {}));
  }
  revoke(id: string) {
    this.action(this.http.delete(this.base + '/contacts/' + id));
  }
  read(id: string) {
    this.action(this.http.put(this.base + '/notifications/' + id + '/read', {}));
  }
  preference(enabled: boolean) {
    this.http.put(this.base + '/notification-preferences', { enabled }).subscribe({
      next: () => this.enabled.set(enabled),
      error: () => this.error.set('CONTACTS_UI.PREFERENCES_SAVE_ERROR'),
    });
  }
  previous() {
    this.page--;
    this.refresh();
  }
  next() {
    this.page++;
    this.refresh();
  }
}
