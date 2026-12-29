import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

// `index.html` shows the name of the game until there is a screen to look at. It is the title of a
// screen that says so: before it come the frame and an empty place, one download after the other.
const name = document.querySelector('.boot');
const screens = new MutationObserver(() => {
  if (!document.querySelector('main h1')) return;
  screens.disconnect();
  name?.remove();
});
screens.observe(document.body, { childList: true, subtree: true });

// Log de último recurso si el bootstrap falla: sin Angular arriba no hay otro canal.
// eslint-disable-next-line no-console
bootstrapApplication(App, appConfig).catch((err) => console.error(err));
