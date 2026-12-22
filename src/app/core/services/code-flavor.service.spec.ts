import { TestBed } from '@angular/core/testing';
import { CodeFlavorService } from './code-flavor.service';

const create = () => {
  TestBed.resetTestingModule();
  return TestBed.inject(CodeFlavorService);
};

describe('CodeFlavorService', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  it('starts in JavaScript', () => {
    expect(create().flavor()).toBe('js');
  });

  it('remembers the choice between visits', () => {
    create().choose('angular');
    expect(create().flavor()).toBe('angular');
    create().choose('js');
    expect(create().flavor()).toBe('js');
  });

  it('ignores a stored value it does not know', () => {
    localStorage.setItem('wwp-code-flavor', 'cobol');
    expect(create().flavor()).toBe('js');
  });
});
