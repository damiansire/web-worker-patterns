import { Component, provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { provideThemeRegistry } from '../../../theming/theme.registry';
import { DefaultShellComponent } from './default-shell.component';

@Component({ selector: 'dummy-screen', template: '<button type="button">Seguir</button>' })
class DummyScreen {}

const FIRST = '/t/default/example/00-meet-main';

/** The list is a drawer over the screen, on a phone and on a big one: only there when asked for. */
describe('DefaultShell', () => {
  let fixture: ComponentFixture<DefaultShellComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  const find = (sel: string) => el().querySelector<HTMLElement>(sel);
  const press = async (sel: string) => {
    find(sel)!.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideRouter([
          { path: 't/:theme', component: DummyScreen },
          { path: 't/:theme/example/:id', component: DummyScreen },
        ]),
        provideThemeRegistry(),
      ],
    });
    fixture = TestBed.createComponent(DefaultShellComponent);
    await fixture.whenStable();
  });

  it('empieza cerrada, y la pantalla es toda para lo que se juega', () => {
    expect(find('.sh-side')!.hasAttribute('inert')).toBe(true);
    expect(find('.sh-main')!.hasAttribute('inert')).toBe(false);
    expect(find('.sh-menu')!.getAttribute('aria-expanded')).toBe('false');
  });

  it('abrir la lista tapa la pantalla: no se puede usar hasta cerrarla', async () => {
    await press('.sh-menu');
    expect(find('.sh-side')!.hasAttribute('inert')).toBe(false);
    expect(find('.sh-main')!.hasAttribute('inert')).toBe(true);
    await press('.sh-scrim');
    expect(find('.sh-main')!.hasAttribute('inert')).toBe(false);
  });

  it('Escape cierra la lista y devuelve el foco al botón que la abrió', async () => {
    await press('.sh-menu');
    find('.sh-side .ls-item')!.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(find('.sh-main')!.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(find('.sh-menu'));
  });

  it('elegir un nivel cierra la lista y el foco va a la pantalla nueva', async () => {
    await press('.sh-menu');
    find('.sh-side .ls-item')!.focus();
    await TestBed.inject(Router).navigateByUrl(FIRST);
    await fixture.whenStable();
    expect(find('.sh-main')!.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(find('.sh-main'));
  });

  it('elegir el nivel en el que ya estás también cierra la lista', async () => {
    await TestBed.inject(Router).navigateByUrl(FIRST);
    await press('.sh-menu');
    await TestBed.inject(Router).navigateByUrl(FIRST);
    await fixture.whenStable();
    expect(find('.sh-main')!.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(find('.sh-main'));
  });
});
