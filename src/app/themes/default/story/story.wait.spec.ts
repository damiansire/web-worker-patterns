import { Component, provideZonelessChangeDetection, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { underList, waitsUnseen } from './story.wait';

/** A go at a level: whether it runs, and what it was told. */
const aPlay = () => {
  const paused = signal(false);
  const told: string[] = [];
  return {
    paused,
    told,
    pause: () => {
      told.push('esperá');
      paused.set(true);
    },
    resume: (again = false) => {
      told.push(again ? 'seguí, con la frase entera' : 'seguí');
      paused.set(false);
    },
  };
};
const play = signal<ReturnType<typeof aPlay> | null>(null);

@Component({ selector: 'default-a-level', template: '' })
class ALevel {
  readonly held = waitsUnseen(play, underList());
}
@Component({
  imports: [ALevel],
  template: `<main [attr.inert]="list() ? '' : null"><default-a-level /></main>`,
})
class Shell {
  readonly list = signal(false);
  readonly level = viewChild.required(ALevel);
}

describe('lo que se juega espera mientras no se ve', () => {
  let fixture: ComponentFixture<Shell>;
  const list = async (open: boolean) => {
    fixture.componentInstance.list.set(open);
    await fixture.whenStable();
  };
  const held = () => fixture.componentInstance.level().held();

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideZonelessChangeDetection()] });
    play.set(aPlay());
    fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();
  });

  it('con la lista encima, el nivel espera, y al cerrarla sigue donde estaba', async () => {
    const { told, paused } = play()!;
    await list(true);
    expect(told).toEqual(['esperá']);
    expect(paused()).toBe(true);
    expect(held()).toBe(true);
    await list(false);
    expect(told).toEqual(['esperá', 'seguí, con la frase entera']);
    expect(held()).toBe(false);
  });

  it('si ya estaba en pausa, sigue en pausa al cerrarla', async () => {
    const { told, pause, paused } = play()!;
    pause();
    await list(true);
    expect(held()).toBe(false);
    await list(false);
    expect(paused()).toBe(true);
    expect(told).toEqual(['esperá']);
  });

  it('al irse del nivel no queda nadie mirando la lista', async () => {
    const { told } = play()!;
    const main = (fixture.nativeElement as HTMLElement).querySelector('main')!;
    fixture.destroy();
    main.setAttribute('inert', '');
    await Promise.resolve();
    expect(told).toEqual([]);
  });
});
