import { TestBed } from '@angular/core/testing';
import { LifecycleDemoService } from '../core/services/lifecycle-demo.service';
import { ThemeService } from './theme.service';
import { THEME_REGISTRY } from './theme.tokens';
import { ThemeId, ThemePack } from './theme.types';
import { WorkerExample } from '../core/domain/examples/example.model';

class FakeWorker {
  onmessage: ((e: MessageEvent) => void) | null = null;
  terminated = false;
  postMessage(): void {}
  terminate(): void {
    this.terminated = true;
  }
  emit(data: unknown): void {
    this.onmessage?.({ data } as MessageEvent);
  }
}

function pack(id: ThemeId): ThemePack {
  const noop = () => Promise.resolve(class {});
  return { id, label: id, shell: noop, home: noop, exampleLayout: noop };
}

/**
 * What the architecture started from (§1 / §10.9): the service of each demo is a root singleton that
 * knows nothing about themes, so a switch by itself doesn't touch a worker that is running. This is
 * the service alone: a theme with its own shell unmounts the screen, and a demo resets its service
 * when it goes away.
 */
describe('live theme switching preserves domain state', () => {
  it('the worker goes on, and so does what it had done', () => {
    // Two made-up themes: the engine is driven by data, so any two ids in the registry will do.
    const registry = new Map<ThemeId, ThemePack>([
      ['alpha', pack('alpha')],
      ['beta', pack('beta')],
    ]);
    TestBed.configureTestingModule({
      providers: [{ provide: THEME_REGISTRY, useValue: registry }],
    });
    const demo = TestBed.inject(LifecycleDemoService);
    const theme = TestBed.inject(ThemeService);

    const fake = new FakeWorker();
    const example: WorkerExample = {
      id: '06-lifecycle-termination',
      order: 6,
      category: 'management',
      i18nKey: 'examples.06-lifecycle-termination',
      workerFactory: () => fake as unknown as Worker,
      snippets: {},
    };

    demo.start(example, 10);
    fake.emit({ type: 'step', step: 1 });
    fake.emit({ type: 'step', step: 2 });

    theme.setTheme('beta');
    expect(theme.activeId()).toBe('beta');
    expect(fake.terminated).toBe(false);
    expect(demo.status()).toBe('running');
    expect(demo.step()).toBe(2);

    // And what it says after the switch still arrives.
    fake.emit({ type: 'step', step: 3 });
    expect(demo.step()).toBe(3);
  });
});
