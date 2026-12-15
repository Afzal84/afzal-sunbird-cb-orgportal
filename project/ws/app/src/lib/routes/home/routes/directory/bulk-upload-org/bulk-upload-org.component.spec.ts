import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NO_ERRORS_SCHEMA } from '@angular/core';
import { commonTestingProviders, stubPipes } from '@test/helpers/testing-providers';
import { BulkUploadOrgComponent } from './bulk-upload-org.component';

describe('BulkUploadOrgComponent', () => {
  let component: BulkUploadOrgComponent;
  let fixture: ComponentFixture<BulkUploadOrgComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [BulkUploadOrgComponent, ...stubPipes()],
      providers: [...commonTestingProviders({
        // ngOnInit reads the framework id straight off the dialog payload and splits it,
        // with no guard, so the dialog data has to carry one.
        dialogData: {
          bulkUploadConfig: {
            frameworkData: { orgHierarchyFrameworkId: 'test-org_framework' },
            // The template guards bulkUploadConfig but then reaches through
            // sampleFileDownloadInstructuons without one (note the spelling).
            sampleFileDownloadInstructuons: { instructions: [] },
          },
        },
      })],
      // Shallow smoke test: child components in the template are not declared here.
      schemas: [NO_ERRORS_SCHEMA]
    });
    fixture = TestBed.createComponent(BulkUploadOrgComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('onFileSelected file size limit (KB-16589)', () => {
    const xlsxType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    const fileOfSize = (size: number, type = xlsxType): any => ({ name: 'org.xlsx', type, size })

    beforeEach(() => {
      jest.spyOn(component, 'uploadExcelFile').mockResolvedValue(undefined)
      jest.spyOn(component, 'showMessage').mockImplementation(() => undefined)
    })

    it('should allow a 100 MB file', () => {
      const file = fileOfSize(100 * 1024 * 1024)
      component.onFileSelected({ target: { files: [file] } })
      expect(component.uploadExcelFile).toHaveBeenCalledWith(file)
      expect(component.showMessage).not.toHaveBeenCalled()
    })

    it('should allow a file larger than the old 5 MB limit', () => {
      component.onFileSelected({ target: { files: [fileOfSize(20 * 1024 * 1024)] } })
      expect(component.uploadExcelFile).toHaveBeenCalled()
    })

    it('should reject a file over 100 MB', () => {
      component.onFileSelected({ target: { files: [fileOfSize(100 * 1024 * 1024 + 1)] } })
      expect(component.showMessage).toHaveBeenCalledWith('File size should not exceed 100MB')
      expect(component.uploadExcelFile).not.toHaveBeenCalled()
    })

    it('should reject a non-excel file before checking its size', () => {
      component.onFileSelected({ target: { files: [fileOfSize(10, 'application/pdf')] } })
      expect(component.showMessage).toHaveBeenCalledWith('Please select a valid Excel file (.xlsx)')
      expect(component.uploadExcelFile).not.toHaveBeenCalled()
    })
  })
});
