import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { of } from 'rxjs';

import { NO_ERRORS_SCHEMA } from '@angular/core';
import { commonMaterialModules, commonTestingProviders, stubPipes } from '@test/helpers/testing-providers';
import { CreateOrganisationComponent } from './create-organisation.component';

describe('CreateOrganisationComponent', () => {
  let component: CreateOrganisationComponent;
  let fixture: ComponentFixture<CreateOrganisationComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CreateOrganisationComponent, ...stubPipes()],
      // The template references these by export name (#x="matMenu"), which NO_ERRORS_SCHEMA
      // cannot satisfy.
      imports: [...commonMaterialModules()],
      providers: [...commonTestingProviders()],
      // Shallow smoke test: child components in the template are not declared here.
      schemas: [NO_ERRORS_SCHEMA]
    });
    fixture = TestBed.createComponent(CreateOrganisationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('CreateOrganisationComponent mandatory fields and state pre-fill', () => {
  let component: CreateOrganisationComponent
  let snackBar: any
  let directoryService: any

  const uttarPradesh: any = { orgName: 'Uttar Pradesh', mapId: 'map-up', sbOrgId: 'sb-up' }
  const goa: any = { orgName: 'Goa', mapId: 'map-goa', sbOrgId: 'sb-goa' }

  const build = (openMode = 'createNew', rootOrg: any = { isState: true, channel: 'Uttar Pradesh' }, statesList: any[] = [uttarPradesh, goa]) => {
    const configService: any = { unMappedUser: { rootOrg }, userProfile: { userId: 'u1', rootOrgId: 'root1' } }
    component = new CreateOrganisationComponent(
      new FormBuilder(),
      snackBar,
      directoryService,
      { snapshot: { parent: null } } as any,
      {} as any,
      configService
    )
    component.openMode = openMode
    component.dropdownList = { statesList, ministriesList: [] }
    component.ngOnInit()
  }

  beforeEach(() => {
    snackBar = { open: jest.fn() }
    directoryService = {
      searchOrgs: jest.fn().mockReturnValue(of({ result: { response: [{ orgName: 'Uttar Pradesh', mapId: 'map-up' }] } })),
      uploadOrganizationLogo: jest.fn().mockReturnValue(of({ result: { name: 'logo', url: 'u', qrcodepath: 'q' } })),
      createOrganisation: jest.fn(),
    }
  })

  afterEach(() => {
    component.ngOnDestroy()
  })

  describe('KB-16590 mandatory field validation', () => {
    beforeEach(() => build('createNew', null))

    it('should reject a whitespace-only name and description', () => {
      component.controls['organisationName'].setValue('   ')
      component.controls['description'].setValue('   ')
      expect(component.controls['organisationName'].hasError('required')).toBe(true)
      expect(component.controls['description'].hasError('required')).toBe(true)
    })

    it('should accept real values', () => {
      component.controls['organisationName'].setValue('Test Org')
      component.controls['description'].setValue('Some description')
      expect(component.controls['organisationName'].valid).toBe(true)
      expect(component.controls['description'].valid).toBe(true)
    })

    it('isMandatoryFilled should need a valid form and a logo', () => {
      component.controls['organisationName'].setValue('Test Org')
      component.controls['description'].setValue('Some description')
      component.controls['category'].setValue('state')
      component.controls['state'].setValue({ orgName: 'Goa', mapId: 'map-goa' })
      component.selectedLogo = ''
      expect(component.isMandatoryFilled).toBe(false)
      component.selectedLogo = 'logo.png'
      expect(component.isMandatoryFilled).toBe(true)
    })

    it('removeLogo should clear the logo state and flag it as touched', () => {
      component.selectedLogo = 'logo.png'
      component.selectedLogoName = 'logo.png'
      component.selectedLogoFile = {}
      component.uploadedLogoResponse = { name: 'n', url: 'u', qrcodepath: 'q' }
      component.removeLogo()
      expect(component.selectedLogo).toBeNull()
      expect(component.selectedLogoName).toBe('')
      expect(component.selectedLogoFile).toBeNull()
      expect(component.uploadedLogoResponse).toBeUndefined()
      expect(component.logoTouched).toBe(true)
    })

    it('should not submit and should mark everything touched while mandatory fields are missing', () => {
      component.onSubmitCreateOrganization()
      expect(directoryService.createOrganisation).not.toHaveBeenCalled()
      expect(component.logoTouched).toBe(true)
      expect(component.controls['organisationName'].touched).toBe(true)
    })

    it('should not submit while a logo upload is in progress', () => {
      component.isLoading = true
      component.onSubmitCreateOrganization()
      expect(directoryService.createOrganisation).not.toHaveBeenCalled()
    })

    it('uploadLogo should reset loading and name for an invalid file type', () => {
      const file: any = { name: 'a.gif', type: 'image/gif', size: 10 }
      component.uploadLogo({ target: { files: [file] } } as any)
      expect(component.isLoading).toBe(false)
      expect(component.selectedLogoName).toBe('')
      expect(component.logoTouched).toBe(true)
      expect(snackBar.open).toHaveBeenCalledWith('Invalid file type', 'X', { panelClass: ['error'] })
      expect(directoryService.uploadOrganizationLogo).not.toHaveBeenCalled()
    })

    it('uploadLogo should reset loading and name for an oversized file', () => {
      const file: any = { name: 'a.png', type: 'image/png', size: 6 * 1024 * 1024 }
      component.uploadLogo({ target: { files: [file] } } as any)
      expect(component.isLoading).toBe(false)
      expect(component.selectedLogoName).toBe('')
      expect(directoryService.uploadOrganizationLogo).not.toHaveBeenCalled()
    })
  })

  describe('KB-16591 state pre-fill for a State MDO leader', () => {
    it('should preselect and lock the state when the user channel matches a state', () => {
      build()
      expect(component.controls['category'].value).toBe('state')
      expect(component.controls['state'].value).toBe(uttarPradesh)
      expect(component.stateName).toBe('Uttar Pradesh')
      expect(component.disableStateBlock).toBe(true)
      expect(component.isStateLogin).toBe(true)
      expect(directoryService.searchOrgs).toHaveBeenCalledWith('Uttar Pradesh', 'state')
    })

    it('should ignore case and surrounding whitespace when matching the state', () => {
      build('createNew', { isState: true, channel: '  uttar PRADESH ' })
      expect(component.controls['state'].value).toBe(uttarPradesh)
      expect(component.stateName).toBe('Uttar Pradesh')
      expect(component.disableStateBlock).toBe(true)
    })

    it('should not pre-fill for a non-state user', () => {
      build('createNew', { isState: false, channel: 'Uttar Pradesh' })
      expect(component.disableStateBlock).toBe(false)
      expect(component.controls['category'].value).toBe('ministry')
    })

    it('should not pre-fill in edit mode', () => {
      build('editMode')
      expect(component.disableStateBlock).toBe(false)
      expect(directoryService.searchOrgs).not.toHaveBeenCalled()
    })

    it('should not pre-fill when the state is not in the list', () => {
      build('createNew', { isState: true, channel: 'Unknown' })
      expect(component.disableStateBlock).toBe(false)
      expect(component.controls['category'].value).toBe('ministry')
    })

    it('should not pre-fill when the matched state has no mapId', () => {
      build('createNew', undefined, [{ orgName: 'Uttar Pradesh' }])
      expect(component.disableStateBlock).toBe(false)
    })

    it('ngOnChanges should pre-fill once the states list arrives later', () => {
      build('createNew', undefined, [])
      expect(component.disableStateBlock).toBe(false)
      component.dropdownList = { statesList: [uttarPradesh], ministriesList: [] }
      component.ngOnChanges({ dropdownList: { firstChange: false } as any })
      expect(component.disableStateBlock).toBe(true)
      expect(component.controls['state'].value).toBe(uttarPradesh)
    })

    it('ngOnChanges should ignore the first change', () => {
      build('createNew', undefined, [])
      const spy = jest.spyOn(component, 'checkState')
      component.ngOnChanges({ dropdownList: { firstChange: true } as any })
      expect(spy).not.toHaveBeenCalled()
    })
  })
})
