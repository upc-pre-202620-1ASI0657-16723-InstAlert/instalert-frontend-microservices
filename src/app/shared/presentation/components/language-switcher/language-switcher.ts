import { Component, inject } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { merge, map } from 'rxjs';
@Component({
  selector: 'app-language-switcher',
  imports: [],
  templateUrl: './language-switcher.html',
  styleUrl: './language-switcher.css',
})
export class LanguageSwitcher {
  private translate = inject(TranslateService);
  private language = toSignal(
    merge(this.translate.onLangChange, this.translate.onFallbackLangChange).pipe(
      map(() => this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'en'),
    ),
    { initialValue: this.translate.getCurrentLang() || this.translate.getFallbackLang() || 'en' },
  );
  get currentLang() {
    return this.language();
  }
  languages = ['es', 'en'];
  useLanguage(language: string) {
    this.translate.use(language);
  }
}
