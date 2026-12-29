// @ts-check
import tseslint from 'typescript-eslint';
import angular from 'angular-eslint';

/**
 * ESLint config (flat) that defends what the repo preaches.
 *
 * Three axes, all in the gate: `scripts/test/guard-tests.mjs` runs ESLint before the
 * build and the tests, and `npm run lint` runs it alone.
 *   1. no-console in the code of the app (src/, not in scripts nor specs): a repo that
 *      teaches should not leave a console.* in production.
 *   2. prefer OnPush: the repo is zoneless and preaches OnPush, so the lint asks for it
 *      (prefer-on-push-component-change-detection) and it does not slip back.
 *   3. keyboard a11y in templates: whatever can be clicked has to work with the keyboard
 *      and take the focus (click/mouse-events-have-key-events, interactive-supports-focus).
 */
export default tseslint.config(
  {
    // Solo el código de la app. Scripts (Node) y artefactos quedan fuera.
    files: ['src/**/*.ts'],
    ignores: ['src/**/*.spec.ts'],
    extends: [...tseslint.configs.recommended, ...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      // (1) sin console.* en la lib.
      'no-console': 'error',
      // (2) OnPush obligatorio: el repo es zoneless y lo predica.
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      // Each theme uses its own selector prefix on purpose (today, `default-`): they are
      // families of components. That is a design choice, so no prefix is imposed here.
      '@angular-eslint/component-selector': 'off',
      '@angular-eslint/directive-selector': 'off',
    },
  },
  {
    // Paquetes publicables (agnósticos de framework, sin Angular). Antes no se
    // linteaban: para una lib que se publica a npm, el mismo piso de calidad que
    // la app (tseslint recommended + no-console en el código, no en specs).
    files: ['packages/**/*.ts'],
    ignores: ['packages/**/*.spec.ts', 'packages/**/dist/**'],
    extends: [...tseslint.configs.recommended],
    rules: {
      'no-console': 'error',
    },
  },
  {
    // Plantillas (HTML externo + plantillas inline procesadas arriba).
    files: ['src/**/*.html'],
    extends: [...angular.configs.templateRecommended],
    rules: {
      // `x != null` es el chequeo idiomático de null-y-undefined a la vez; permitirlo.
      '@angular-eslint/template/eqeqeq': ['error', { allowNullOrUndefined: true }],
      // (3) a11y de teclado: lo clickeable debe ser operable por teclado y enfocable.
      '@angular-eslint/template/click-events-have-key-events': 'error',
      '@angular-eslint/template/mouse-events-have-key-events': 'error',
      '@angular-eslint/template/interactive-supports-focus': 'error',
      '@angular-eslint/template/no-positive-tabindex': 'error',
      '@angular-eslint/template/role-has-required-aria': 'error',
      '@angular-eslint/template/valid-aria': 'error',
    },
  },
);
