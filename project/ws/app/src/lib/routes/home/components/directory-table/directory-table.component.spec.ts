import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NO_ERRORS_SCHEMA } from '@angular/core';
import { of } from 'rxjs';
import { commonMaterialModules, commonTestingProviders, stubPipes } from '@test/helpers/testing-providers';
import { DirectoryTableComponent } from './directory-table.component';

describe('DirectoryTableComponent', () => {
  let component: DirectoryTableComponent;
  let fixture: ComponentFixture<DirectoryTableComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [DirectoryTableComponent, ...stubPipes()],
      // The template references these by export name (#x="matMenu"), which NO_ERRORS_SCHEMA
      // cannot satisfy.
      imports: [...commonMaterialModules()],
      providers: [...commonTestingProviders()],
      // Shallow smoke test: child components in the template are not declared here.
      schemas: [NO_ERRORS_SCHEMA]
    });
    fixture = TestBed.createComponent(DirectoryTableComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initializeValuesAndAPIs (KB-16591)', () => {
    const respond = (content: any[]) => of({ result: { response: { content } } });

    it('should load the states list sorted by name', () => {
      const getStatesOrMinisteries = jest.fn((type: string) => respond(type === 'state'
        ? [{ orgName: 'Uttar Pradesh' }, { orgName: 'Goa' }]
        : [{ orgName: 'Ministry B' }, { orgName: 'Ministry A' }]));
      (component as any).directoryService = { getStatesOrMinisteries };
      component.initializeValuesAndAPIs();
      expect(getStatesOrMinisteries).toHaveBeenCalledWith('state');
      expect(getStatesOrMinisteries).toHaveBeenCalledWith('ministry');
      expect(component.dropdownList.statesList.map((s: any) => s.orgName)).toEqual(['Goa', 'Uttar Pradesh']);
      expect(component.dropdownList.ministriesList.map((m: any) => m.orgName)).toEqual(['Ministry A', 'Ministry B']);
    });

    it('should leave the states list unchanged when the response has no content', () => {
      (component as any).directoryService = { getStatesOrMinisteries: jest.fn(() => of({ result: {} })) };
      component.dropdownList.statesList = [];
      component.initializeValuesAndAPIs();
      expect(component.dropdownList.statesList).toEqual([]);
    });
  });
});
