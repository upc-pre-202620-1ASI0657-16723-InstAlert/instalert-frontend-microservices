import { TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import es from '../../../../../../public/i18n/es.json';
import en from '../../../../../../public/i18n/en.json';
import { ProfileSettingsView } from './profile-settings-view';
import { UserStore } from '../../../application/user-store';

describe('Profile language and form contracts', () => {
  async function setup() {
    const store = {
      user: signal({
        name: 'Ana Vargas',
        email: 'ana@example.com',
        phone: '123',
        gender: 'Femenino',
      }),
      success: signal<string | null>(null),
      error: signal<string | null>(null),
      updateProfile: vi.fn(),
      changePassword: vi.fn(),
      clearMessages: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [ProfileSettingsView, TranslateModule.forRoot()],
      providers: [{ provide: UserStore, useValue: store }],
    });
    const t = TestBed.inject(TranslateService);
    t.setTranslation('es', es);
    t.setTranslation('en', en);
    await firstValueFrom(t.use('es'));
    const f = TestBed.createComponent(ProfileSettingsView);
    f.detectChanges();
    await f.whenStable();
    return { store, t, f };
  }
  it('switches fields, options, buttons and existing messages ES→EN→ES without changing saved values', async () => {
    const { store, t, f } = await setup();
    store.success.set('Perfil actualizado correctamente');
    f.componentInstance.togglePasswordForm();
    f.componentInstance.changePassword();
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    await f.whenStable();
    for (const label of [
      'My profile',
      'Personal information',
      'First name',
      'Last name',
      'Female',
      'Current password',
      'Save password',
      'Complete all fields.',
      'Profile updated successfully',
      'Save changes',
    ])
      expect(f.nativeElement.textContent).toContain(label);
    expect(f.componentInstance.gender).toBe('Femenino');
    expect(f.nativeElement.textContent).toContain('Ana Vargas');
    expect(f.nativeElement.textContent).not.toContain('PROFILE_UI.');
    await firstValueFrom(t.use('es'));
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('Mi perfil');
    f.destroy();
  });
  it('changes the application language through preferences and preserves the profile request contract', async () => {
    const { store, t, f } = await setup();
    f.componentInstance.setLanguage('en');
    await f.whenStable();
    f.detectChanges();
    expect(t.getCurrentLang()).toBe('en');
    expect(f.componentInstance.language).toBe('en');
    f.componentInstance.saveChanges();
    expect(store.updateProfile).toHaveBeenCalledWith(
      'ana@example.com',
      '123',
      '',
      'Femenino',
      'Ana Vargas',
    );
    f.destroy();
  });
  it('translates password mismatch and server errors without sending invalid passwords', async () => {
    const { store, t, f } = await setup();
    f.componentInstance.togglePasswordForm();
    f.componentInstance.currentPassword = 'current';
    f.componentInstance.newPassword = 'password123';
    f.componentInstance.confirmPassword = 'different';
    f.componentInstance.changePassword();
    store.error.set('Error al actualizar el perfil');
    await firstValueFrom(t.use('en'));
    f.detectChanges();
    expect(f.nativeElement.textContent).toContain('The new passwords do not match.');
    expect(f.nativeElement.textContent).toContain('Could not update the profile');
    expect(store.changePassword).not.toHaveBeenCalled();
    f.destroy();
  });
});
