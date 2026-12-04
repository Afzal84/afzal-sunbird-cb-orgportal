
import { DestroyRef } from '@angular/core'
import { ActivatedRoute } from '@angular/router'
import { Subject } from 'rxjs'
import { TrainingPlanDataSharingService } from '../../services/training-plan-data-share.service'
import { StepperComponent } from './stepper.component'

describe('StepperComponent', () => {
    let component: StepperComponent
    let route: any
    let tpdsSvc: any
    let destroyRef: any
    let accessControlRef: any

    const savedGroup = (overrides: any = {}) => ({
        userGroupId: 'ug-1',
        userGroupName: 'Section officers',
        userGroupCriteriaList: [{ criteriaKey: 'designation', criteriaValue: ['Section Officer'] }],
        ...overrides,
    })

    /** The access control step, reporting the groups it holds. */
    const withAccessControl = (groups: any[]) => {
        accessControlRef = {
            processRequestCreation: jest.fn().mockResolvedValue({ accessControl: { userGroups: groups } }),
            callSnackbar: jest.fn(),
            userGroup: { length: groups.length },
        }
        ;(component as any).accessControlRef = accessControlRef
    }

    const saveAndMoveOn = () => (component as any).saveAccessControlThenMoveOn()
    const tabEvent = (index: number, textLabel: string) => ({ index, tab: { textLabel } })

    beforeEach(() => {
        jest.useFakeTimers()
        accessControlRef = undefined
        route = { snapshot: { data: {} } }
        tpdsSvc = {
            trainingPlanStepperData: {},
            saveAccessControlAndContinue: new Subject<void>(),
            getAccessControlUserGroupIds: jest.fn().mockReturnValue([]),
        }
        destroyRef = { onDestroy: jest.fn() }

        component = new StepperComponent(
            route as ActivatedRoute,
            tpdsSvc as TrainingPlanDataSharingService,
            destroyRef as DestroyRef
        )
    })

    afterEach(() => {
        jest.useRealTimers()
    })

    it('should create a instance of component', () => {
        expect(component).toBeTruthy()
    })

    describe('saveAccessControlThenMoveOn', () => {
        it('should do nothing while the access control step is not rendered', async () => {
            await saveAndMoveOn()

            expect(tpdsSvc.trainingPlanStepperData.accessControl).toBeUndefined()
            expect(component.tabIndexValue).toBe(0)
        })

        it('should ask for a condition when the step reports no groups', async () => {
            withAccessControl([])

            await saveAndMoveOn()

            expect(accessControlRef.callSnackbar).toHaveBeenCalledWith(
                'Please add at least one condition with a selection.', 'error')
            expect(component.tabIndexValue).toBe(0)
        })

        it('should ask for a condition when a group on the form is still incomplete', async () => {
            withAccessControl([savedGroup()])
            accessControlRef.userGroup = { length: 2 }

            await saveAndMoveOn()

            expect(accessControlRef.callSnackbar).toHaveBeenCalledWith(
                'Please add at least one condition with a selection.', 'error')
        })

        it('should name the group that has never been saved', async () => {
            withAccessControl([savedGroup({ userGroupId: '' })])

            await saveAndMoveOn()

            expect(accessControlRef.callSnackbar).toHaveBeenCalledWith(
                'Please save the user group "Section officers" before continuing.', 'error')
            expect(component.tabIndexValue).toBe(0)
        })

        it('should name every unsaved group', async () => {
            withAccessControl([
                savedGroup({ userGroupId: '', userGroupName: 'A' }),
                savedGroup({ userGroupId: '', userGroupName: 'B' }),
                savedGroup({ userGroupId: '', userGroupName: '' }),
            ])

            await saveAndMoveOn()

            expect(accessControlRef.callSnackbar).toHaveBeenCalledWith(
                'Please save the user groups "A", "B" and "User group 3" before continuing.', 'error')
        })

        it('should treat a saved group changed since its save as unsaved', async () => {
            ;(component as any).rememberSavedGroups([savedGroup()])
            withAccessControl([savedGroup({ userGroupName: 'Renamed officers' })])

            await saveAndMoveOn()

            expect(accessControlRef.callSnackbar).toHaveBeenCalledWith(
                'Please save the user group "Renamed officers" before continuing.', 'error')
        })

        /** Each group was saved from its own button, so the step only moves on, it never saves again. */
        it('should keep the saved groups and move to the timeline once every group is saved', async () => {
            const groups = [savedGroup(), savedGroup({ userGroupId: 'ug-2', userGroupName: 'Under secretaries' })]
            ;(component as any).rememberSavedGroups(groups)
            withAccessControl(groups)
            const emitted = jest.spyOn(component.addAccessSettingsIsInvalid, 'emit')

            await saveAndMoveOn()
            jest.runAllTimers()

            expect(accessControlRef.callSnackbar).not.toHaveBeenCalled()
            expect(component.tempSavedAccessControl).toEqual({ userGroups: groups, version: 1 })
            expect(tpdsSvc.trainingPlanStepperData.accessControl).toBe(component.tempSavedAccessControl)
            expect(component.addAccessSettingDisable).toBe(false)
            expect(component.addTimelineDisable).toBe(false)
            expect(component.tabIndexValue).toBe(3)
            expect(emitted).toHaveBeenCalledWith(false)
        })

        it('should keep the version the plan already carries', async () => {
            component.tempSavedAccessControl = { userGroups: [], version: 4 }
            withAccessControl([savedGroup()])

            await saveAndMoveOn()

            expect(component.tempSavedAccessControl.version).toBe(4)
        })

        it('should allow navigation with an existing saved user group reused by the plan', async () => {
            const group = savedGroup()
            tpdsSvc.trainingPlanStepperData.accessControl = { userGroups: [group], version: 1 }
            component.ngOnInit()
            withAccessControl([group])

            await saveAndMoveOn()

            expect(component.tabIndexValue).toBe(3)
            expect(accessControlRef.callSnackbar).not.toHaveBeenCalled()
        })

        it('should run when the plan asks to save and continue', async () => {
            component.ngOnInit()
            withAccessControl([savedGroup()])

            tpdsSvc.saveAccessControlAndContinue.next()
            await Promise.resolve()
            await Promise.resolve()

            expect(accessControlRef.processRequestCreation).toHaveBeenCalled()
            expect(component.tabIndexValue).toBe(3)
        })

        it('should keep breadcrumb navigation on access settings when a group save failed', async () => {
            component.ngOnInit()
            component.tabIndexValue = 2
            withAccessControl([savedGroup({ userGroupId: '', userGroupName: 'User Group 1' })])

            tpdsSvc.saveAccessControlAndContinue.next()
            await Promise.resolve()
            await Promise.resolve()

            expect(component.tabIndexValue).toBe(2)
            expect(accessControlRef.callSnackbar).toHaveBeenCalledWith(
                'Please save the user group "User Group 1" before continuing.', 'error')
        })

        it('should ignore another navigation attempt while validation is pending', async () => {
            let resolveRequest: any
            const request = new Promise(resolve => { resolveRequest = resolve })
            withAccessControl([savedGroup({ userGroupId: '' })])
            accessControlRef.processRequestCreation.mockReturnValue(request)

            const firstAttempt = saveAndMoveOn()
            await saveAndMoveOn()

            expect(accessControlRef.processRequestCreation).toHaveBeenCalledTimes(1)
            resolveRequest({ accessControl: { userGroups: [savedGroup({ userGroupId: '' })] } })
            await firstAttempt
            expect(accessControlRef.callSnackbar).toHaveBeenCalledTimes(1)
        })
    })

    describe('tabSelected', () => {
        let tabGroup: any

        beforeEach(() => {
            component.tabIndexValue = 2
            tabGroup = { selectedIndex: 3 }
            ;(component as any).tabGroup = tabGroup
        })

        it('should validate and block a direct timeline tab click for an unsaved group', async () => {
            withAccessControl([savedGroup({ userGroupId: '', userGroupName: 'User Group 1' })])
            const emitted = jest.spyOn(component.selectedTabType, 'emit')

            component.tabSelected(tabEvent(3, 'addTimeline'))
            jest.runOnlyPendingTimers()
            await Promise.resolve()
            await Promise.resolve()

            expect(tabGroup.selectedIndex).toBe(2)
            expect(component.tabIndexValue).toBe(2)
            expect(emitted).not.toHaveBeenCalled()
            expect(accessControlRef.callSnackbar).toHaveBeenCalledWith(
                'Please save the user group "User Group 1" before continuing.', 'error')
        })

        it('should allow a direct timeline tab click after every group is saved', async () => {
            const groups = [savedGroup(), savedGroup({ userGroupId: 'ug-2', userGroupName: 'Group 2' })]
            ;(component as any).rememberSavedGroups(groups)
            withAccessControl(groups)

            component.tabSelected(tabEvent(3, 'addTimeline'))
            jest.runOnlyPendingTimers()
            await Promise.resolve()
            await Promise.resolve()

            expect(component.tabIndexValue).toBe(3)
            expect(accessControlRef.callSnackbar).not.toHaveBeenCalled()
        })

        it('should schedule only one validation for repeated direct timeline clicks', () => {
            withAccessControl([savedGroup({ userGroupId: '' })])

            component.tabSelected(tabEvent(3, 'addTimeline'))
            component.tabSelected(tabEvent(3, 'addTimeline'))
            jest.runOnlyPendingTimers()

            expect(accessControlRef.processRequestCreation).toHaveBeenCalledTimes(1)
        })

        it('should preserve backward navigation from access settings', () => {
            const emitted = jest.spyOn(component.selectedTabType, 'emit')

            component.tabSelected(tabEvent(1, 'addContent'))

            expect(component.tabIndexValue).toBe(1)
            expect(emitted).toHaveBeenCalledWith('addContent')
        })

        it('should preserve navigation between the earlier steps', () => {
            component.tabIndexValue = 1
            const emitted = jest.spyOn(component.selectedTabType, 'emit')

            component.tabSelected(tabEvent(2, 'addAccessSettings'))

            expect(component.tabIndexValue).toBe(2)
            expect(emitted).toHaveBeenCalledWith('addAccessSettings')
            expect(accessControlRef).toBeUndefined()
        })
    })
})
