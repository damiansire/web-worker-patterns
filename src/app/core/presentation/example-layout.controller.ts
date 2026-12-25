import { computed, inject, Injectable, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs/operators';
import { findExample } from '../domain/examples/examples.registry';
import { ANGULAR_CODE } from '../domain/examples/angular-code';
import { inFlavor } from '../domain/examples/code-flavor';
import { CodeFlavorService } from '../services/code-flavor.service';
import { ExampleContentService } from '../services/example-content.service';

/**
 * Which example is open, with its texts and its code. Provided by the component of the page, so
 * whatever it draws inside can ask for it. What runs is not here: every demo drives its own
 * service.
 */
@Injectable()
export class ExampleLayoutController {
  private readonly route = inject(ActivatedRoute);
  private readonly contentSvc = inject(ExampleContentService);
  private readonly codeFlavor = inject(CodeFlavorService);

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
}
