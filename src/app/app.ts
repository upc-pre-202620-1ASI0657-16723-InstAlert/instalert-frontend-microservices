import { DOCUMENT } from '@angular/common';
import { TranslateService } from '@ngx-translate/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  constructor() {
    const t = inject(TranslateService);
    const doc = inject(DOCUMENT);
    const apply = (lang: string) => {
      doc.documentElement.lang = lang;
    };
    apply(t.getCurrentLang() || t.getFallbackLang() || 'en');
    t.onLangChange.pipe(takeUntilDestroyed()).subscribe((event) => apply(event.lang));
    t.onFallbackLangChange.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!t.getCurrentLang()) apply(event.lang);
    });
  }
}
