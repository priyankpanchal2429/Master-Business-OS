import React, { useCallback, useMemo, useState } from 'react';
import {
    closestCenter,
    DndContext,
    PointerSensor,
    useSensor,
    useSensors,
    type DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove, rectSortingStrategy, SortableContext } from '@dnd-kit/sortable';
import { RiUserAddLine } from '@remixicon/react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Counter } from '@/components/base/badges/counter';
import { Button } from '@/components/base/buttons/button';
import { Skeleton } from '@/components/base/skeleton/skeleton';
import { DirectionProvider } from '@/components/foundations/direction/direction';
import { SortableItem } from '@/components/ui/SortableItem';
import { useToast } from '@/components/ui/Toast';
import { useCachedFetch } from '@/contexts/DataCacheContext';
import {
    deleteEmployee,
    getEmployees,
    reorderEmployees as reorderEmployeesApi,
    updateEmployee,
    type Employee,
} from './employee.service';
import {
    mapEmployees,
    toEmployeeFormData,
    type BackendEmployee,
    type UIEmployee,
} from './employee.mapper';
import { DeleteEmployeeModal } from './DeleteEmployeeModal';
import { EmployeeCard } from './EmployeeCard';
import { EmployeeTable } from './EmployeeTable';
import {
    EmployeeToolbar,
    type EmployeeDirectoryTab,
    type EmployeeViewMode,
} from './EmployeeToolbar';
import { HireEmployeeModal } from './HireEmployeeModal';
import { LoanModal } from './LoanModal';
import { ResignedEmployeeProfile } from './ResignedEmployeeProfile';
import { ResignEmployeeModal } from './ResignEmployeeModal';

const BOARDUI_EASE = [0.22, 1, 0.36, 1] as const;

/** Minimal Team Directory built from BoardUI components and BoardUI motion specs. */
export const EmployeeList: React.FC = () => {
    const { showToast } = useToast();
    const reduceMotion = useReducedMotion();

    const fetchEmployees = useCallback(async () => {
        const data = (await getEmployees()) as BackendEmployee[] | { data?: BackendEmployee[] };
        return mapEmployees(data);
    }, []);

    const {
        data: employees,
        isLoading: loading,
        refresh: loadData,
        setData: setEmployees,
    } = useCachedFetch<UIEmployee[]>('employees', fetchEmployees);

    const [activeTab, setActiveTab] = useState<EmployeeDirectoryTab>('active');
    const [viewMode, setViewMode] = useState<EmployeeViewMode>('table');
    const [search, setSearch] = useState('');

    const [showAddModal, setShowAddModal] = useState(false);
    const [editingEmployee, setEditingEmployee] = useState<Partial<Employee> | null>(null);
    const [viewingResignedEmployee, setViewingResignedEmployee] = useState<UIEmployee | null>(null);
    const [loanEmployee, setLoanEmployee] = useState<UIEmployee | null>(null);
    const [resigningEmployee, setResigningEmployee] = useState<UIEmployee | null>(null);
    const [deletingEmployee, setDeletingEmployee] = useState<UIEmployee | null>(null);

    const employeeList = useMemo(() => employees ?? [], [employees]);

    const activeCount = useMemo(
        () => employeeList.filter((e) => e.status !== 'Resigned').length,
        [employeeList],
    );
    const resignedCount = useMemo(
        () => employeeList.filter((e) => e.status === 'Resigned').length,
        [employeeList],
    );

    const filteredEmployees = useMemo(() => {
        const query = search.trim().toLowerCase();
        return employeeList.filter((emp) => {
            const matchesTab =
                activeTab === 'active'
                    ? emp.status !== 'Resigned'
                    : emp.status === 'Resigned';
            if (!matchesTab) return false;
            if (!query) return true;

            return (
                emp.name.toLowerCase().includes(query) ||
                emp.role.toLowerCase().includes(query) ||
                emp.email.toLowerCase().includes(query) ||
                emp.department.toLowerCase().includes(query) ||
                Boolean(emp.mobile_number?.includes(query))
            );
        });
    }, [activeTab, employeeList, search]);

    const hasSearch = search.trim().length > 0;
    const canReorder = !hasSearch;

    const handleEditClick = useCallback((emp: UIEmployee) => {
        if (emp.status === 'Resigned') {
            setViewingResignedEmployee(emp);
            return;
        }
        setEditingEmployee(toEmployeeFormData(emp));
    }, []);

    const handleDeleteEmployee = async (emp: UIEmployee) => {
        try {
            await deleteEmployee(emp.id);
            setEmployees(employeeList.filter((item) => item.id !== emp.id));
            showToast('Employee deleted successfully.', 'success');
            setDeletingEmployee(null);
        } catch (err) {
            console.error('Delete failed', err);
            showToast('Failed to delete employee.', 'error');
            throw err;
        }
    };

    const handleResignConfirm = async (payload: {
        employeeId: string;
        resign_date: string;
        last_working_day: string;
        resignation_reason: string;
    }) => {
        try {
            await updateEmployee(payload.employeeId, {
                status: 'RESIGNED',
                resign_date: payload.resign_date,
                last_working_day: payload.last_working_day,
                resignation_reason: payload.resignation_reason,
            });
            await loadData();
            setResigningEmployee(null);
            showToast('Employee marked as resigned.', 'success');
        } catch (err) {
            console.error('Resignation update failed', err);
            showToast('Failed to update resignation status.', 'error');
        }
    };

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: { distance: 8 },
        }),
    );

    const handleDragEnd = async (event: DragEndEvent) => {
        const { active, over } = event;
        if (!over || active.id === over.id || !employees) return;

        if (!canReorder) {
            showToast('Clear search to reorder employees.', 'info');
            return;
        }

        const oldIndex = employees.findIndex((e) => e.id === active.id);
        const newIndex = employees.findIndex((e) => e.id === over.id);
        if (oldIndex < 0 || newIndex < 0) return;

        const reordered = arrayMove(employees, oldIndex, newIndex);
        setEmployees(reordered);

        try {
            await reorderEmployeesApi(reordered.map((e) => e.id));
        } catch (err) {
            console.error('Reorder failed', err);
            showToast('Failed to save order.', 'error');
            loadData();
        }
    };

    // BoardUI soft blur-in entrance & faster exit
    const viewTransition = reduceMotion
        ? {
              initial: { opacity: 0 },
              animate: { opacity: 1, transition: { duration: 0.15 } },
              exit: { opacity: 0, transition: { duration: 0.1 } },
          }
        : {
              initial: { opacity: 0, scale: 0.99, filter: 'blur(2px)' },
              animate: {
                  opacity: 1,
                  scale: 1,
                  filter: 'blur(0px)',
                  transition: { duration: 0.24, ease: BOARDUI_EASE },
              },
              exit: {
                  opacity: 0,
                  scale: 0.99,
                  filter: 'blur(2px)',
                  transition: { duration: 0.14, ease: 'easeIn' as const },
              },
          };

    return (
        <DirectionProvider locale="en-US">
            <div className="flex w-full flex-col gap-5">
                {/* Simple Header */}
                <header className="flex items-center justify-between gap-4">
                    <div className="flex items-center gap-2.5">
                        <h1 className="text-title-1-medium text-text-primary">Team Directory</h1>
                        <Counter color="neutral">{employeeList.length}</Counter>
                    </div>

                    <Button leadingIcon={RiUserAddLine} onClick={() => setShowAddModal(true)}>
                        New hire
                    </Button>
                </header>

                {/* Minimal Toolbar */}
                <EmployeeToolbar
                    activeTab={activeTab}
                    onTabChange={setActiveTab}
                    activeCount={activeCount}
                    resignedCount={resignedCount}
                    search={search}
                    onSearchChange={setSearch}
                    viewMode={viewMode}
                    onViewModeChange={setViewMode}
                    isLoading={loading && employeeList.length > 0}
                />

                {/* Animated Directory View */}
                <AnimatePresence mode="wait">
                    <motion.div
                        key={`${viewMode}-${activeTab}`}
                        initial={viewTransition.initial}
                        animate={viewTransition.animate}
                        exit={viewTransition.exit}
                        className="transform-gpu"
                    >
                        {viewMode === 'table' ? (
                            <EmployeeTable
                                employees={filteredEmployees}
                                isLoading={loading}
                                isResignedView={activeTab === 'resigned'}
                                hasSearch={hasSearch}
                                onEdit={handleEditClick}
                                onManageLoans={setLoanEmployee}
                                onResign={setResigningEmployee}
                                onDelete={setDeletingEmployee}
                                onAddNew={() => setShowAddModal(true)}
                                onClearSearch={() => setSearch('')}
                            />
                        ) : loading && employeeList.length === 0 ? (
                            <div
                                className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                                aria-busy="true"
                            >
                                {Array.from({ length: 8 }).map((_, idx) => (
                                    <div
                                        key={idx}
                                        className="flex flex-col gap-3.5 rounded-3xl border border-border-button-default bg-background-primary-default p-4 shadow-2xs"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-3">
                                                <Skeleton shape="circle" className="size-11 shrink-0" />
                                                <div className="flex flex-col gap-1.5">
                                                    <Skeleton shape="text" className="h-4 w-28" />
                                                    <Skeleton shape="text" className="h-3 w-20" />
                                                </div>
                                            </div>
                                            <Skeleton className="h-5 w-14 rounded-md" />
                                        </div>
                                        <Skeleton className="h-14 w-full rounded-2xl" />
                                        <div className="flex items-center justify-between gap-2">
                                            <Skeleton shape="text" className="h-3 w-16" />
                                            <div className="flex gap-1.5">
                                                <Skeleton className="h-8 w-16 rounded-lg" />
                                                <Skeleton className="h-8 w-16 rounded-lg" />
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : filteredEmployees.length === 0 ? (
                            <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-border-button-default bg-background-primary-default px-6 py-16 text-center">
                                <p className="text-headline-medium text-text-primary">
                                    {hasSearch
                                        ? 'No matching employees'
                                        : activeTab === 'resigned'
                                          ? 'No resigned employees'
                                          : 'No team members yet'}
                                </p>
                                <p className="max-w-sm text-body-regular text-text-secondary">
                                    {hasSearch
                                        ? 'Try a different name, role, or phone number.'
                                        : activeTab === 'resigned'
                                          ? 'Resigned employees will appear here.'
                                          : 'Add your first employee to get started.'}
                                </p>
                                {hasSearch ? (
                                    <Button variant="secondary" size="small" onClick={() => setSearch('')}>
                                        Clear search
                                    </Button>
                                ) : activeTab === 'active' ? (
                                    <Button
                                        size="small"
                                        leadingIcon={RiUserAddLine}
                                        onClick={() => setShowAddModal(true)}
                                    >
                                        New hire
                                    </Button>
                                ) : null}
                            </div>
                        ) : (
                            <DndContext
                                sensors={sensors}
                                collisionDetection={closestCenter}
                                onDragEnd={handleDragEnd}
                            >
                                <SortableContext
                                    items={filteredEmployees.map((e) => e.id)}
                                    strategy={rectSortingStrategy}
                                >
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                        {filteredEmployees.map((emp, index) => (
                                            <SortableItem
                                                key={emp.id}
                                                id={emp.id}
                                                disabled={!canReorder}
                                                className="h-full"
                                            >
                                                <motion.div
                                                    initial={
                                                        reduceMotion
                                                            ? { opacity: 0 }
                                                            : { opacity: 0, scale: 0.98, filter: 'blur(2px)' }
                                                    }
                                                    animate={
                                                        reduceMotion
                                                            ? { opacity: 1, transition: { duration: 0.15 } }
                                                            : {
                                                                  opacity: 1,
                                                                  scale: 1,
                                                                  filter: 'blur(0px)',
                                                                  transition: {
                                                                      duration: 0.24,
                                                                      delay: Math.min(index * 0.02, 0.2),
                                                                      ease: BOARDUI_EASE,
                                                                  },
                                                              }
                                                    }
                                                    className="h-full transform-gpu"
                                                >
                                                    <EmployeeCard
                                                        employee={emp}
                                                        onEdit={() => handleEditClick(emp)}
                                                        onManageLoans={() => setLoanEmployee(emp)}
                                                        onResign={() => setResigningEmployee(emp)}
                                                        onDelete={() => setDeletingEmployee(emp)}
                                                        isResignedView={activeTab === 'resigned'}
                                                        canDrag={canReorder}
                                                    />
                                                </motion.div>
                                            </SortableItem>
                                        ))}
                                    </div>
                                </SortableContext>
                            </DndContext>
                        )}
                    </motion.div>
                </AnimatePresence>

                {/* Modals & Drawers */}
                {(showAddModal || editingEmployee !== null) && (
                    <HireEmployeeModal
                        isOpen={true}
                        onClose={() => {
                            setShowAddModal(false);
                            setEditingEmployee(null);
                        }}
                        onSuccess={() => {
                            loadData();
                        }}
                        initialData={editingEmployee ?? undefined}
                    />
                )}

                <DeleteEmployeeModal
                    employee={deletingEmployee}
                    onClose={() => setDeletingEmployee(null)}
                    onConfirm={handleDeleteEmployee}
                />

                {loanEmployee && (
                    <LoanModal
                        employeeId={loanEmployee.id}
                        employeeName={loanEmployee.name}
                        onClose={() => setLoanEmployee(null)}
                    />
                )}

                <ResignEmployeeModal
                    employee={resigningEmployee}
                    onClose={() => setResigningEmployee(null)}
                    onConfirm={handleResignConfirm}
                />

                {viewingResignedEmployee && (
                    <ResignedEmployeeProfile
                        employee={viewingResignedEmployee}
                        onClose={() => setViewingResignedEmployee(null)}
                    />
                )}
            </div>
        </DirectionProvider>
    );
};
