import { Component, computed, inject, signal, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { UserStore } from '../../../account/application/user-store';

interface Community {
  id: number;
  name: string;
  description: string | null;
  isPrivate: boolean;
  ownerId: number;
  member: boolean;
}
interface SupportRequest {
  id: string;
  description: string;
  status: string;
  account_id: string;
  created_at: string;
}
interface DirectoryEntry {
  accountId: string;
  name: string;
}
interface MonitoringGrant {
  id: string;
  owner_account_id: string;
  recipient_account_id: string;
  expires_at: string;
  revoked: number | boolean;
}
interface MonitoredAlert {
  id: string;
  type: string;
  status: string;
  latitude: number;
  longitude: number;
  createdAt: string;
}

@Component({
  standalone: true,
  imports: [FormsModule, RouterLink, TranslateModule],
  templateUrl: './community-hub.html',
  styleUrl: './community-hub.css',
})
export class CommunityHub implements OnInit {
  private http = inject(HttpClient);
  private translate = inject(TranslateService);
  user = inject(UserStore);
  private base = environment.serverBaseUrl + environment.apiBasePath;
  communities = signal<Community[]>([]);
  requests = signal<SupportRequest[]>([]);
  grants = signal<MonitoringGrant[]>([]);
  directory = signal<DirectoryEntry[]>([]);
  monitoring = signal<MonitoredAlert[] | null>(null);
  monitoredOwner = signal('');
  error = signal('');
  loading = signal(true);
  listFailed = signal(false);
  loadingRequests = signal(false);
  loadingMonitoring = signal(false);
  busy = signal(false);
  name = '';
  description = '';
  privateGroup = false;
  selected = 0;
  supportText = '';
  target = '';
  search = '';
  ownedCount = computed(() => this.communities().filter((c) => this.isOwner(c)).length);
  joinedCount = computed(
    () => this.communities().filter((c) => c.member || this.isOwner(c)).length,
  );
  get selectedCommunity() {
    return this.communities().find((c) => c.id === this.selected);
  }
  get filteredCommunities() {
    const query = this.search.trim().toLocaleLowerCase();
    return this.communities().filter((c) => c.name.toLocaleLowerCase().includes(query));
  }
  ngOnInit() {
    this.refresh();
    this.http
      .get<DirectoryEntry[]>(this.base + '/account/directory')
      .subscribe({
        next: (v) =>
          this.directory.set(v.filter((p) => p.accountId !== this.user.user()?.accountId)),
        error: () => this.fail(),
      });
  }
  isOwner(c: Community) {
    return c.ownerId === this.user.user()?.id;
  }
  initials(value: string) {
    return (
      value
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toLocaleUpperCase() || 'C'
    );
  }
  person(id: string) {
    return id === this.user.user()?.accountId
      ? this.translate.instant('COMMUNITY.YOU')
      : (this.directory().find((p) => p.accountId === id)?.name ?? id);
  }
  alertType(value: string) {
    return ['PANIC', 'Botón de pánico (Emergencia)'].includes(value) ? this.translate.instant('CONTACTS_UI.PANIC_TYPE') : value;
  }
  date(value: string) {
    const date = new Date(value);
    if (!Number.isFinite(date.getTime())) return '—';
    return new Intl.DateTimeFormat(
      (this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'en').startsWith('es')
        ? 'es-PE'
        : 'en-US',
      { dateStyle: 'medium', timeStyle: 'short' },
    ).format(date);
  }
  grantStatus(g: MonitoringGrant) {
    return g.revoked ? 'REVOKED' : Date.parse(g.expires_at) <= Date.now() ? 'EXPIRED' : 'ACTIVE';
  }
  canResolve(r: SupportRequest) {
    return (
      r.status === 'ACTIVE' &&
      ((this.selectedCommunity && this.isOwner(this.selectedCommunity)) ||
        r.account_id === this.user.user()?.accountId)
    );
  }
  fail() {
    this.error.set('COMMUNITY.OPERATION_ERROR');
    this.monitoring.set(null);
  }
  refresh() {
    this.loading.set(true);
    this.listFailed.set(false);
    this.http.get<Community[]>(this.base + '/communities').subscribe({
      next: (v) => {
        this.communities.set(v);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.listFailed.set(true);
        this.fail();
      },
    });
    this.http
      .get<MonitoringGrant[]>(this.base + '/communities/monitoring-grants')
      .subscribe({ next: (v) => this.grants.set(v), error: () => this.fail() });
  }
  private action(req: Observable<unknown>, next?: () => void) {
    if (this.busy()) return;
    this.busy.set(true);
    req.subscribe({
      next: () => {
        this.busy.set(false);
        this.error.set('');
        next?.();
        this.refresh();
      },
      error: () => {
        this.busy.set(false);
        this.fail();
      },
    });
  }
  create() {
    if (!this.name.trim()) return;
    this.action(
      this.http.post(this.base + '/communities', {
        name: this.name.trim(),
        description: this.description,
        isPrivate: this.privateGroup,
      }),
      () => {
        this.name = '';
        this.description = '';
        this.privateGroup = false;
      },
    );
  }
  remove(id: number) {
    const community = this.communities().find((c) => c.id === id);
    if (
      confirm(this.translate.instant('COMMUNITY.DELETE_CONFIRM', { name: community?.name ?? id }))
    )
      this.action(this.http.delete(this.base + '/communities/' + id), () => {
        if (this.selected === id) this.closeSupport();
      });
  }
  join(id: number) {
    this.action(this.http.post(this.base + '/communities/' + id + '/members/me', {}));
  }
  leave(id: number) {
    this.action(this.http.delete(this.base + '/communities/' + id + '/members/me'), () =>
      this.closeSupport(),
    );
  }
  closeSupport() {
    this.selected = 0;
    this.requests.set([]);
    this.supportText = '';
  }
  select(id: number) {
    this.selected = id;
    this.requests.set([]);
    this.loadingRequests.set(true);
    this.http
      .get<SupportRequest[]>(this.base + '/communities/' + id + '/support-requests')
      .subscribe({
        next: (v) => {
          if (this.selected === id) {
            this.requests.set(v);
            this.loadingRequests.set(false);
          }
        },
        error: () => {
          if (this.selected === id) {
            this.loadingRequests.set(false);
            this.fail();
          }
        },
      });
  }
  support() {
    if (!this.supportText.trim() || !this.selected) return;
    const selected = this.selected;
    this.action(
      this.http.post(this.base + '/communities/' + selected + '/support-requests', {
        description: this.supportText.trim(),
      }),
      () => {
        this.supportText = '';
        this.select(selected);
      },
    );
  }
  resolve(id: string) {
    const selected = this.selected;
    this.action(
      this.http.put(
        this.base + '/communities/' + selected + '/support-requests/' + id + '/resolve',
        {},
      ),
      () => this.select(selected),
    );
  }
  grant() {
    if (!this.target) return;
    this.action(
      this.http.post(this.base + '/communities/monitoring-grants', {
        accountId: this.target,
        scope: 'EMERGENCY_STATUS',
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      }),
    );
  }
  revoke(id: string) {
    this.action(this.http.delete(this.base + '/communities/monitoring-grants/' + id), () =>
      this.monitoring.set(null),
    );
  }
  monitor(id: string) {
    this.monitoring.set(null);
    this.monitoredOwner.set(id);
    this.loadingMonitoring.set(true);
    this.http.get<MonitoredAlert[]>(this.base + '/communities/monitoring/' + id).subscribe({
      next: (v) => {
        this.loadingMonitoring.set(false);
        this.error.set('');
        this.monitoring.set(v);
      },
      error: () => {
        this.loadingMonitoring.set(false);
        this.fail();
      },
    });
  }
}
