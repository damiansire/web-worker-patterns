import { Component, inject, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ExampleLayoutController } from '../../../core/presentation/example-layout.controller';
import { StoryProgress } from '../story/story-progress.service';
import { LessonStage } from './lesson-stage.service';

const LESSON = '03-basic-communication';
const answered = signal(false);
const alone = signal(false);

@Component({ template: '' })
class Demo {
  constructor() {
    inject(LessonStage).play({
      line: () => ({ who: 'main', text: 'Mandale algo.' }),
      done: () => answered(),
      mission: () => (alone() ? 'Contestate vos.' : null),
    });
  }
}

describe('LessonStage', () => {
  beforeEach(() => {
    localStorage.clear();
    answered.set(false);
    alone.set(false);
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        LessonStage,
        { provide: ExampleLayoutController, useValue: { example: signal({ id: LESSON }) } },
      ],
    });
  });

  it('the mission marks itself, and the way out opens', async () => {
    const stage = TestBed.inject(LessonStage);
    const fixture = TestBed.createComponent(Demo);
    await fixture.whenStable();
    expect(stage.missionDone()).toBe(false);

    answered.set(true);
    await fixture.whenStable();
    expect(stage.missionDone()).toBe(true);
    expect(TestBed.inject(StoryProgress).isLessonDone(LESSON)).toBe(true);
  });

  it('nobody is left talking when the demo goes away; what was done stays done', async () => {
    const stage = TestBed.inject(LessonStage);
    const fixture = TestBed.createComponent(Demo);
    answered.set(true);
    await fixture.whenStable();
    expect(stage.line()?.text).toBe('Mandale algo.');

    fixture.destroy();
    expect(stage.line()).toBeNull();
    expect(stage.accomplished()).toBe(false);
    expect(stage.missionDone()).toBe(true);
  });

  it('where the mission cannot be done, the demo asks for another one', () => {
    const stage = TestBed.inject(LessonStage);
    TestBed.createComponent(Demo);
    expect(stage.mission()).toBeNull();
    alone.set(true);
    expect(stage.mission()).toBe('Contestate vos.');
  });

  it('without the cast on the page nothing flies, and nobody waits for it', async () => {
    const stage = TestBed.inject(LessonStage);
    await stage.fly({ from: 'main', text: 'hola' });
    expect(stage.flying()).toBe(false);
  });
});
