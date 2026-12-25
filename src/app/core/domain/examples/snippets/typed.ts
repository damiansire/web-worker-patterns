import { AngularVersion } from '../code-flavor';

/**
 * The same file in TypeScript, for the ones that a strict project (an Angular one is) rejects as
 * they are. `types`: what has to say its type, as it is and with it.
 */
export function typed(
  file: string,
  code: string,
  types: Readonly<Record<string, string>>,
): AngularVersion {
  return {
    file: file.replace(/\.js$/, '.ts'),
    note: 'Es igual que sin Angular: solo suma los tipos.',
    code: Object.entries(types).reduce(
      (done, [plain, withType]) => done.replace(plain, withType),
      code,
    ),
  };
}
