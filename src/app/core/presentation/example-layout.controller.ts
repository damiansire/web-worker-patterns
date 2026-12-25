import { computed, DestroyRef, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs/operators';
import { findExample } from '../domain/examples/examples.registry';
import { ANGULAR_CODE } from '../domain/examples/angular-code';
import { inFlavor } from '../domain/examples/code-flavor';
import { CodeFlavorService } from '../services/code-flavor.service';
import { ExampleRunnerService } from '../services/example-runner.service';
import { ExampleContentService } from '../services/example-content.service';
import { CompositorDemoService } from '../services/compositor-demo.service';

/**
 * Which example is open, with its texts and its code. Provided by the component of the page, so
 * whatever it draws inside can ask for it. Every demo of a lesson drives its own service; from
 * here only come the two that the levels ask for (the counter and the compositor).
 */
@Injectable()
export class ExampleLayoutController {
  private readonly route = inject(ActivatedRoute);
  private readonly runner = inject(ExampleRunnerService);
  private readonly compositor = inject(CompositorDemoService);
  private readonly contentSvc = inject(ExampleContentService);
  private readonly codeFlavor = inject(CodeFlavorService);

  /** Work for the compositor level: heavy enough for the page to be stuck for a couple of seconds. */
  private readonly COMPOSITOR_WORK = 4_000_000;

  private readonly routeId = toSignal(this.route.paramMap.pipe(map((p) => p.get('id') ?? '')), {
    initialValue: '',
  });
  private readonly idOverride = signal<string | null>(null);
  private readonly id = computed(() => this.idOverride() ?? this.routeId());
  readonly example = computed(() => findExample(this.id()));

  /** Whoever draws the page says which example it is, instead of the route. */
  useExample(id: string): void {
    this.idOverride.set(id);
  }
  readonly content = this.contentSvc.contentFor(this.id);
  /** The code of the example, in the flavor the person chose (plain JavaScript or Angular). */
  readonly snippets = computed(() => {
    const flavor = this.codeFlavor.flavor();
    const angular = ANGULAR_CODE[this.id()] ?? {};
    return Object.entries(this.example()?.snippets ?? {}).map(([file, code]) =>
      inFlavor({ file, code, angular: angular[file] ?? 'same' }, flavor),
    );
  });

  // thread-block (01)
  readonly workerTicks = this.runner.workerTicks;
  readonly phase = this.runner.phase;

  // compositor-jank (16)
  readonly compMode = this.compositor.mode;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.runner.stop();
      this.compositor.reset();
    });

    // The meter of the compositor runs only while its example is open. `untracked`: startMeter()
    // reads a signal that it also writes, and tracked it would start this effect over and over.
    effect((onCleanup) => {
      if (this.example()?.demo === 'compositor-jank') {
        untracked(() => this.compositor.startMeter());
        onCleanup(() => this.compositor.reset());
      }
    });
  }

  runWorker(): void {
    const ex = this.example();
    if (ex) {
      this.runner.runWorkerDemo(ex);
    }
  }

  blockMainComp(): void {
    this.compositor.blockMain();
  }

  blockWorkerComp(): void {
    const ex = this.example();
    if (ex) {
      this.compositor.blockWorker(ex, this.COMPOSITOR_WORK);
    }
  }
}
