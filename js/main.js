// Точка входа: тексты -> лендинг -> (если нужно) интро поверх него.
import { applyI18n } from './i18n/index.js';
import { runIntro, shouldPlayIntro } from './intro.js';
import { initLanding } from './landing.js';

applyI18n();
initLanding();

if (shouldPlayIntro()) {
  document.documentElement.classList.add('intro-on');
  runIntro().then(() => scrollTo(0, 0));
} else {
  document.documentElement.classList.remove('intro-on');
}
