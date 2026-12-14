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
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Icons } from '@/components/Icons';
import { Skeleton } from '@/components/base/skeleton/skeleton';
import { DirectionProvider } from '@/components/foundations/direction/direction';
import { Button } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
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
import { EmployeeEmptyState } from './EmployeeEmptyState';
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

    // Crisp BoardUI fade transition without heavy per-card filter blurs
    const viewTransition = reduceMotion
        ? {
              initial: { opacity: 0 },
              animate: { opacity: 1, transition: { duration: 0.12 } },
              exit: { opacity: 0, transition: { duration: 0.08 } },
          }
        : {
              initial: { opacity: 0, y: 4 },
              animate: {
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.18, ease: BOARDUI_EASE },
              },
              exit: {
                  opacity: 0,
                  y: -2,
                  transition: { duration: 0.12, ease: 'easeIn' as const },
              },
          };

    const currentTabCount = activeTab === 'active' ? activeCount : resignedCount;
    const footerLabel = `Showing ${filteredEmployees.length} of ${currentTabCount} ${activeTab} ${currentTabCount === 1 ? 'employee' : 'employees'}`;

    return (
        <DirectionProvider locale="en-US">
            <div className="flex flex-col font-['DM_Sans',sans-serif]">
                <PageHeader
                    title="Employees"
                    subtitle="Manage daily pay, shift roster, loans, and staff records."
                    actions={
                        <Button
                            onClick={() => setShowAddModal(true)}
                            icon={<Icons.Plus className="w-4 h-4" />}
                        >
                            New Hire
                        </Button>
                    }
                />

                {/* Unified Main Directory Card (matches Vendors / Inventory / Floor Orders shell) */}
                <section className="flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card shadow-sm">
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
                                    footerLabel={footerLabel}
                                />
                            ) : (
                                <div className="border-t border-separator-border">
                                    {loading && employeeList.length === 0 ? (
                                        <div
                                            className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
                                            aria-busy="true"
                                        >
                                            {Array.from({ length: 8 }).map((_, idx) => (
                                                <div
                                                    key={idx}
                                                    className="flex flex-col gap-3.5 rounded-2xl border border-slate-200 dark:border-dark-border bg-background-secondary-default p-4 shadow-2xs"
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
                                                    <Skeleton className="h-14 w-full rounded-xl" />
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
                                        <EmployeeEmptyState
                                            hasSearch={hasSearch}
                                            isResignedView={activeTab === 'resigned'}
                                            onAddNew={() => setShowAddModal(true)}
                                            onClearSearch={() => setSearch('')}
                                        />
                                    ) : (
                                        <>
                                            <DndContext
                                                sensors={sensors}
                                                collisionDetection={closestCenter}
                                                onDragEnd={handleDragEnd}
                                            >
                                                <SortableContext
                                                    items={filteredEmployees.map((e) => e.id)}
                                                    strategy={rectSortingStrategy}
                                                >
                                                    <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                                                        {filteredEmployees.map((emp) => (
                                                            <SortableItem
                                                                key={emp.id}
                                                                id={emp.id}
                                                                disabled={!canReorder}
                                                                className="h-full"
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
                                                            </SortableItem>
                                                        ))}
                                                    </div>
                                                </SortableContext>
                                            </DndContext>
                                            <div className="flex items-center justify-between border-t border-separator-border px-5 py-3 text-caption-1-regular text-text-secondary">
                                                <span className="tabular-nums">{footerLabel}</span>
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>
                </section>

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
