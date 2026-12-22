import { Injectable, signal } from '@angular/core';
import { CodeFlavor } from '../domain/examples/code-flavor';
import { readStored, writeStored } from '../utils/safe-storage';

const FLAVOR_KEY = 'wwp-code-flavor';

/**
 * Whether the code on screen is plain JavaScript or Angular. One choice for the whole site,
 * remembered between visits: whoever works with Angular picks it once.
 */
@Injectable({ providedIn: 'root' })
export class CodeFlavorService {
  private readonly chosen = signal<CodeFlavor>(
    readStored(FLAVOR_KEY) === 'angular' ? 'angular' : 'js',
  );
  readonly flavor = this.chosen.asReadonly();

  choose(flavor: CodeFlavor): void {
    this.chosen.set(flavor);
    writeStored(FLAVOR_KEY, flavor);
  }
}
