import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { DefaultButton } from '../themes/default/primitives/default-button.component';
import { ButtonBehavior } from './button-behavior.directive';
import { provideButtonOptions } from './button.options';

describe('ButtonBehavior (host directive) + button options', () => {
  function createButton(): HTMLButtonElement {
    const fixture = TestBed.createComponent(DefaultButton);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('button')!;
  }

  it('usa "ghost" como variant por defecto desde el token de opciones', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    expect(createButton().getAttribute('data-variant')).toBe('ghost');
  });

  it('respeta el default provisto por DI (provideButtonOptions)', () => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideButtonOptions({ variant: 'solid' })],
    });
    expect(createButton().getAttribute('data-variant')).toBe('solid');
  });

  it('mantiene la API pública (variant/disabled/pressed) vía hostDirectives', () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    const fixture = TestBed.createComponent(DefaultButton);
    fixture.componentRef.setInput('variant', 'solid');
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    let presses = 0;
    fixture.debugElement.injector.get(ButtonBehavior).pressed.subscribe(() => presses++);
    expect(button.getAttribute('data-variant')).toBe('solid');

    // Not the native `disabled`: the focus of whoever plays with the keyboard would be lost.
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.disabled).toBe(false);
    button.click();
    expect(presses).toBe(0);

    fixture.componentRef.setInput('disabled', false);
    fixture.detectChanges();
    expect(button.hasAttribute('aria-disabled')).toBe(false);
    button.click();
    expect(presses).toBe(1);
  });
});
