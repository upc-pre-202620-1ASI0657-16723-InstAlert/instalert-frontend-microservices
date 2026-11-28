import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { uiMessage } from '../../../../shared/presentation/ui-message';
import { LanguageSwitcher } from '../../../../shared/presentation/components/language-switcher/language-switcher';
import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { NgIf } from '@angular/common';
import { UserStore } from '../../../application/user-store';

@Component({
  selector: 'app-login-view',
  standalone: true,
  imports: [TranslateModule, LanguageSwitcher, FormsModule, NgIf],
  templateUrl: './login-view.html',
  styleUrl: './login-view.css',
})
export class LoginView {
  private userStore = inject(UserStore);
  private translate = inject(TranslateService);
  message(value: string | null | undefined) {
    return uiMessage(this.translate, value);
  }
  private router = inject(Router);

  email = '';
  password = '';

  readonly error = this.userStore.error;
  readonly success = this.userStore.success;
  readonly loading = this.userStore.loading;

  login(): void {
    if (!this.email || !this.password) return;
    this.userStore.login(this.email, this.password);
  }
  goToRegister(): void {
    this.router.navigate(['/register']);
  }
}
