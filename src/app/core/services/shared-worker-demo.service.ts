import { computed, Injectable, signal } from '@angular/core';
import { WorkerExample } from '../domain/examples/example.model';
import {
  addFrom,
  changedForAll,
  connectTab,
  NO_TABS,
  TabNews,
  TabsState,
} from '../domain/workers/shared-tabs.logic';

/** In the drawn version, this tab and the one that is only a drawing. */
const ME = 1;
const DRAWN = 2;

/**
 * Lesson 08: this tab, connected to a SharedWorker that it shares with any other tab of the
 * game that is open for real. If the browser does not have it (or its file does not load),
 * the same rules run here with a second tab that is only drawn, and `drawn` says so.
 */
@Injectable({ providedIn: 'root' })
export class SharedWorkerDemoService {
  private readonly news = signal<TabNews | null>(null);
  readonly count = computed(() => this.news()?.count ?? 0);
  /** How many other tabs are connected right now. */
  readonly others = computed(() => (this.news()?.tabs.length ?? 1) - 1);
  readonly lastByMe = computed(() => {
    const news = this.news();
    return news && news.lastBy !== null ? news.lastBy === news.you : null;
  });
  /** The number changed here and in the others at the same time. */
  readonly together = signal(false);
  readonly drawn = signal(false);

  private example?: WorkerExample;
  private port?: MessagePort;
  private drawing: TabsState = NO_TABS;

  constructor() {
    // The SharedWorker outlives the tab, and closing a tab destroys no component: without a
    // goodbye it would keep counting it. If the page comes back (bfcache), it connects again.
    addEventListener('pagehide', () => this.disconnect());
    addEventListener('pageshow', (event) => {
      if (event.persisted && this.example) this.open(this.example);
    });
  }

  open(example: WorkerExample): void {
    this.close();
    this.example = example;
    if (typeof SharedWorker === 'undefined' || !example.sharedWorkerFactory) return this.draw();
    const worker = example.sharedWorkerFactory();
    worker.onerror = (event) => {
      event.preventDefault();
      this.disconnect();
      this.draw();
    };
    this.port = worker.port;
    // Assigning onmessage also starts the port.
    this.port.onmessage = ({ data }: MessageEvent<TabNews>) => this.hear(data);
  }

  /** Adds one from this tab (or, in the drawn version, from the other). */
  add(fromDrawn = false): void {
    if (this.port) this.port.postMessage('add');
    else if (this.drawn()) this.drawNews(addFrom(this.drawing, fromDrawn ? DRAWN : ME));
  }

  close(): void {
    this.disconnect();
    this.example = undefined;
    this.news.set(null);
    this.together.set(false);
    this.drawn.set(false);
  }

  private hear(news: TabNews): void {
    if (changedForAll(this.news(), news)) this.together.set(true);
    this.news.set(news);
  }

  private draw(): void {
    this.drawn.set(true);
    this.drawNews(connectTab(connectTab(NO_TABS)));
  }

  private drawNews(state: TabsState): void {
    this.drawing = state;
    this.hear({ you: ME, ...state });
  }

  private disconnect(): void {
    this.port?.postMessage('bye');
    this.port?.close();
    this.port = undefined;
  }
}
