import es from '../../../../../../public/i18n/es.json';
import en from '../../../../../../public/i18n/en.json';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { TestBed, ComponentFixture } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { NotificationsView } from './notifications';
import { UserStore } from '../../../../account/application/user-store';

describe('Registered contacts and emergency inbox', () => {
  let fixture: ComponentFixture<NotificationsView>;
  let http: HttpTestingController;
  const people = [
    { accountId: 'self', name: 'Current User' },
    { accountId: 'ana', name: 'Ana Vargas' },
    { accountId: 'luis', name: 'Luis Torres' },
  ];
  function refresh(contacts: object[] = []) {
    http.expectOne((r) => r.url.endsWith('/contacts') && r.method === 'GET').flush(contacts);
    http.expectOne((r) => r.url.includes('/notifications?page=')).flush([]);
    fixture.detectChanges();
  }
  function load(contacts: object[] = []) {
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/account/directory')).flush(people);
    http.expectOne((r) => r.url.endsWith('/notification-preferences')).flush({ enabled: true });
    refresh(contacts);
  }
  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [NotificationsView, TranslateModule.forRoot()],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: UserStore, useValue: { user: () => ({ accountId: 'self' }) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('es', es);
    translate.setTranslation('en', en);
    await firstValueFrom(translate.use('es'));
    fixture = TestBed.createComponent(NotificationsView);
  });
  afterEach(() => {
    fixture.destroy();
    http.verify();
  });
  it('shows registered people as cards and excludes the signed-in account', () => {
    load();
    const cards = fixture.nativeElement.querySelectorAll('.person-card');
    expect(cards.length).toBe(2);
    expect(cards[0].textContent).toContain('Ana Vargas');
    expect(fixture.nativeElement.textContent).not.toContain('Current User');
    expect(fixture.nativeElement.textContent).toContain('Todo tranquilo por aquí');
  });
  it('invites the account selected from its own card', () => {
    load();
    fixture.nativeElement.querySelector('.invite').click();
    const request = http.expectOne((r) => r.url.endsWith('/contacts') && r.method === 'POST');
    expect(request.request.body).toEqual({ accountId: 'ana' });
    request.flush({ id: 'link' });
    refresh([{ id: 'link', requester: 'self', recipient: 'ana', status: 'PENDING' }]);
    const card = fixture.nativeElement.querySelector('.person-card');
    expect(card.textContent).toContain('Invitación enviada');
    expect(card.querySelector('.invite')).toBeNull();
  });
  it('accepts an incoming invitation and refreshes the trusted-contact status', () => {
    load([{ id: 'incoming', requester: 'ana', recipient: 'self', status: 'PENDING' }]);
    fixture.nativeElement.querySelector('.person-card .primary').click();
    http
      .expectOne((r) => r.url.endsWith('/contacts/incoming/accept') && r.method === 'PUT')
      .flush(null);
    refresh([{ id: 'incoming', requester: 'ana', recipient: 'self', status: 'ACCEPTED' }]);
    expect(fixture.nativeElement.querySelector('.person-card').textContent).toContain(
      'Contacto de confianza',
    );
  });
  it('keeps the action available and shows an error after a rejected invitation request', () => {
    load();
    fixture.nativeElement.querySelector('.invite').click();
    http
      .expectOne((r) => r.url.endsWith('/contacts') && r.method === 'POST')
      .flush({}, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();
    expect(fixture.componentInstance.busy()).toBe(false);
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'No se pudo completar',
    );
    expect(fixture.componentInstance.contacts()).toEqual([]);
  });

  it('switches directory, invitations, inbox and pagination ES→EN→ES without changing user names', async () => {
    load([{ id: 'incoming', requester: 'ana', recipient: 'self', status: 'PENDING' }]);
    const translate = TestBed.inject(TranslateService);
    await firstValueFrom(translate.use('en'));
    fixture.detectChanges();
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent;
    for (const label of [
      'Alerts and contacts',
      'Registered contacts',
      'Invitation received',
      'Accept invitation',
      'Emergency notices',
      'Receive new alerts from my contacts',
      'All quiet here',
      'Page 1',
    ])
      expect(text).toContain(label);
    expect(text).toContain('Ana Vargas');
    expect(text).not.toContain('CONTACTS_UI.');
    expect(fixture.nativeElement.querySelector('input[type="search"]').placeholder).toBe(
      'Search by name…',
    );
    expect(fixture.nativeElement.querySelector('.pagination').getAttribute('aria-label')).toBe(
      'Notice pages',
    );
    await firstValueFrom(translate.use('es'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Avisos y contactos');
  });
  it('translates notice states, read actions and dates while preserving payload values', async () => {
    load();
    fixture.componentInstance.notices.set([
      {
        id: 'notice',
        event_type: 'EmergencyAlertCreated',
        payload: JSON.stringify({
          accountId: 'ana',
          id: 'alert-1',
          status: 'ACTIVE',
          type: 'Prueba personal',
          latitude: -12,
          longitude: -77,
        }),
        received_at: '2026-11-28T12:00:00Z',
        read_at: null,
      },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Marcar como leído');
    const spanishDate = fixture.componentInstance.date('2026-11-28T12:00:00Z');
    await firstValueFrom(TestBed.inject(TranslateService).use('en'));
    fixture.detectChanges();
    const text = fixture.nativeElement.querySelector('.notice-card').textContent;
    for (const label of [
      'Emergency alert',
      'New',
      'Active',
      'Mark as read',
      'Reported location',
      'Prueba personal',
      'Ana Vargas',
      'alert-1',
    ])
      expect(text).toContain(label);
    expect(fixture.componentInstance.date('2026-11-28T12:00:00Z')).not.toBe(spanishDate);
    expect(fixture.componentInstance.alertType('Botón de pánico (Emergencia)')).toBe('Panic button (Emergency)');
    fixture.nativeElement.querySelector('.notice-footer button').click();
    http
      .expectOne((r) => r.url.endsWith('/notifications/notice/read') && r.method === 'PUT')
      .flush({});
    refresh();
  });
  it('retranslates existing errors and no-match messages without reissuing the operation', async () => {
    load();
    fixture.componentInstance.search = 'Nobody';
    fixture.componentInstance.invite('ana');
    http
      .expectOne((r) => r.method === 'POST' && r.url.endsWith('/contacts'))
      .flush({}, { status: 403, statusText: 'Forbidden' });
    await firstValueFrom(TestBed.inject(TranslateService).use('en'));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No matches found');
    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent).toContain(
      'Could not complete the operation.',
    );
  });
});
