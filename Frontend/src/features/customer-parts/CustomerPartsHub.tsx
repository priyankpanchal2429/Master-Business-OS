import React, { useCallback, useEffect, useMemo, useState, type ComponentType } from 'react';
import {
    RiAddLine,
    RiDeleteBin6Line,
    RiEditLine,
    RiFileList3Line,
    RiMore2Fill,
    RiPhoneLine,
    RiPrinterLine,
} from '@remixicon/react';
import { Focusable } from 'react-aria-components';
import { Icons } from '@/components/Icons';
import { Chip } from '@/components/base/badges/chip';
import { Button as BoardButton } from '@/components/base/buttons/button';
import {
    Dropdown,
    DropdownGroup,
    DropdownItem,
    DropdownPopover,
    DropdownTrigger,
} from '@/components/base/dropdown/dropdown';
import { Pagination } from '@/components/base/pagination/pagination';
import { SearchField } from '@/components/base/search-field/search-field';
import { Select, SelectItem } from '@/components/base/select/select';
import { Skeleton } from '@/components/base/skeleton/skeleton';
import {
    Table,
    TableBody,
    TableCell,
    TableColumn,
    TableHeader,
    TableRow,
} from '@/components/base/table/table';
import { Tooltip, TooltipTrigger } from '@/components/base/tooltip/tooltip';
import { DirectionProvider } from '@/components/foundations/direction/direction';
import { Button } from '@/components/ui/Button';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { PageHeader } from '@/components/ui/PageHeader';
import { useToast } from '@/components/ui/Toast';
import { deleteSheet, getSheets, ICustomerPartsSheet } from '@/services/customerParts.service';
import { CustomerPartsForm } from './CustomerPartsForm';
import { CustomerPartsPrintView } from './CustomerPartsPrintView';

type SortOrder = 'newest' | 'oldest' | 'customer_asc' | 'customer_desc';

type IconComponent = ComponentType<{
    className?: string;
    'aria-hidden'?: boolean | 'true' | 'false';
}>;

const PAGE_SIZE = 10;

function RowIconAction({
    icon,
    label,
    onClick,
}: {
    icon: IconComponent;
    label: string;
    onClick: () => void;
}) {
    return (
        <TooltipTrigger delay={200}>
            <Focusable>
                <BoardButton
                    variant="secondary"
                    size="small"
                    iconOnly
                    leadingIcon={icon}
                    aria-label={label}
                    onClick={onClick}
                />
            </Focusable>
            <Tooltip size="sm">{label}</Tooltip>
        </TooltipTrigger>
    );
}

/** Workshop Job Cards hub aligned with BoardUI and the shared Master-Business-OS page shell. */
export const CustomerPartsHub: React.FC = () => {
    const { showToast } = useToast();
    const [sheets, setSheets] = useState<ICustomerPartsSheet[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeSheet, setActiveSheet] = useState<ICustomerPartsSheet | null>(null);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [printSheet, setPrintSheet] = useState<ICustomerPartsSheet | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [sortBy, setSortBy] = useState<SortOrder>('newest');
    const [page, setPage] = useState(1);
    const [sheetToDelete, setSheetToDelete] = useState<ICustomerPartsSheet | null>(null);

    const fetchSheets = useCallback(async () => {
        try {
            setLoading(true);
            const raw = (await getSheets()) as
                | ICustomerPartsSheet[]
                | { data?: ICustomerPartsSheet[] }
                | null
                | undefined;
            const list = Array.isArray(raw)
                ? raw
                : Array.isArray(raw?.data)
                  ? raw.data
                  : [];
            setSheets(list);
        } catch (error) {
            console.error('Error fetching job cards:', error);
            showToast('Failed to load job cards', 'error');
        } finally {
            setLoading(false);
        }
    }, [showToast]);

    useEffect(() => {
        void fetchSheets();
    }, [fetchSheets]);

    const handleDelete = async (id: string) => {
        try {
            await deleteSheet(id);
            setSheets((prev) => prev.filter((s) => s._id !== id));
            setSheetToDelete(null);
            showToast('Job card deleted successfully', 'success');
        } catch (error) {
            console.error('Error deleting job card:', error);
            showToast('Failed to delete job card', 'error');
        }
    };

    const handleCreateNew = () => {
        setActiveSheet(null);
        setIsFormOpen(true);
    };

    const handleEdit = (sheet: ICustomerPartsSheet) => {
        setActiveSheet(sheet);
        setIsFormOpen(true);
    };

    const handleFormSubmit = () => {
        setIsFormOpen(false);
        setActiveSheet(null);
        void fetchSheets();
    };

    const handlePrint = (sheet: ICustomerPartsSheet, computedJobCardNo?: string) => {
        setPrintSheet({
            ...sheet,
            job_card_no: sheet.job_card_no || computedJobCardNo,
        });
    };

    const refById = useMemo(() => {
        const map = new Map<string, string>();
        sheets.forEach((s, index) => {
            if (!s._id) return;
            const chronologicalIndex = sheets.length - index;
            map.set(s._id, s.job_card_no || `REJOB${String(chronologicalIndex).padStart(3, '0')}`);
        });
        return map;
    }, [sheets]);

    const filteredSheets = useMemo(() => {
        const q = searchQuery.toLowerCase().trim();
        const result = sheets.filter((s) => {
            if (!q) return true;
            const refNo = ((s._id && refById.get(s._id)) || s.job_card_no || '').toLowerCase();
            const hasMatchingPart = (s.parts || []).some(
                (p) =>
                    (p.part_name || '').toLowerCase().includes(q) ||
                    (p.machine_name || '').toLowerCase().includes(q) ||
                    (p.model_name || '').toLowerCase().includes(q),
            );
            return (
                (s.customer_name || '').toLowerCase().includes(q) ||
                (s.location_name || '').toLowerCase().includes(q) ||
                (s.contact_person || '').toLowerCase().includes(q) ||
                (s.phone_number || '').toLowerCase().includes(q) ||
                (s.machine_id?.name || '').toLowerCase().includes(q) ||
                (s.model_id?.model_number || '').toLowerCase().includes(q) ||
                refNo.includes(q) ||
                hasMatchingPart
            );
        });

        return result.sort((a, b) => {
            if (sortBy === 'newest') {
                return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
            }
            if (sortBy === 'oldest') {
                return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
            }
            if (sortBy === 'customer_asc') {
                return (a.customer_name || '').localeCompare(b.customer_name || '');
            }
            return (b.customer_name || '').localeCompare(a.customer_name || '');
        });
    }, [refById, searchQuery, sheets, sortBy]);

    const totalPages = Math.max(1, Math.ceil(filteredSheets.length / PAGE_SIZE));

    useEffect(() => {
        if (page > totalPages) {
            setPage(1);
        }
    }, [page, totalPages]);

    const pagedSheets = useMemo(() => {
        const start = (page - 1) * PAGE_SIZE;
        return filteredSheets.slice(start, start + PAGE_SIZE);
    }, [filteredSheets, page]);

    if (printSheet) {
        return <CustomerPartsPrintView sheet={printSheet} onClose={() => setPrintSheet(null)} />;
    }

    if (isFormOpen) {
        return (
            <CustomerPartsForm
                sheet={activeSheet}
                onSaved={handleFormSubmit}
                onClose={() => {
                    setIsFormOpen(false);
                    setActiveSheet(null);
                }}
            />
        );
    }

    const hasSearch = searchQuery.trim().length > 0;
    const footerLabel = `Showing ${pagedSheets.length} of ${filteredSheets.length} ${
        filteredSheets.length === 1 ? 'job card' : 'job cards'
    }`;

    return (
        <DirectionProvider locale="en-US">
            <div className="flex flex-col font-['DM_Sans',sans-serif]">
                <PageHeader
                    title="Job Cards"
                    subtitle="Workshop job cards and parts requisitions."
                    actions={
                        <Button
                            onClick={handleCreateNew}
                            icon={<Icons.Plus className="w-4 h-4" />}
                        >
                            New Job Card
                        </Button>
                    }
                />

                <section
                    aria-busy={loading || undefined}
                    className="flex w-full flex-col overflow-hidden rounded-2xl border border-slate-200 dark:border-dark-border bg-white dark:bg-dark-card shadow-sm"
                >
                    {/* Minimal Single-Row Toolbar */}
                    <div className="flex flex-col justify-between gap-3 px-5 py-3.5 sm:flex-row sm:items-center">
                        <SearchField
                            size="small"
                            shape="rounded"
                            aria-label="Search job cards"
                            placeholder="Search customer, machine, or ref..."
                            value={searchQuery}
                            onChange={(next) => {
                                setSearchQuery(next);
                                setPage(1);
                            }}
                            className="w-full sm:w-80"
                        />

                        <div className="flex items-center justify-between gap-3 sm:justify-end">
                            <span className="text-caption-1-medium text-text-secondary tabular-nums">
                                {filteredSheets.length}{' '}
                                {filteredSheets.length === 1 ? 'card' : 'cards'}
                            </span>

                            <Select
                                size="sm"
                                aria-label="Sort job cards"
                                selectedKey={sortBy}
                                onSelectionChange={(key) => {
                                    const next = String(key) as SortOrder;
                                    setSortBy(next);
                                    setPage(1);
                                }}
                                triggerClassName="min-w-[144px]"
                            >
                                <SelectItem id="newest">Newest first</SelectItem>
                                <SelectItem id="oldest">Oldest first</SelectItem>
                                <SelectItem id="customer_asc">Customer (A–Z)</SelectItem>
                                <SelectItem id="customer_desc">Customer (Z–A)</SelectItem>
                            </Select>
                        </div>
                    </div>

                    {/* Calm 5-Column BoardUI Table */}
                    <Table
                        aria-label="Workshop job cards"
                        size="md"
                        selectionMode="none"
                        className="min-w-[700px]"
                    >
                        <TableHeader>
                            <TableColumn id="customer" isRowHeader>
                                Customer &amp; Ref
                            </TableColumn>
                            <TableColumn id="machine">Machine</TableColumn>
                            <TableColumn id="items">Items</TableColumn>
                            <TableColumn id="date">Date</TableColumn>
                            <TableColumn id="actions" className="text-end">
                                <span className="block text-end">Actions</span>
                            </TableColumn>
                        </TableHeader>

                        <TableBody
                            renderEmptyState={() => (
                                <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
                                    <div className="flex size-11 items-center justify-center rounded-xl border border-separator-border bg-background-secondary-default text-foreground-icon-tertiary">
                                        <RiFileList3Line className="size-5" aria-hidden />
                                    </div>
                                    <div className="space-y-1">
                                        <p className="text-headline-medium text-text-primary">
                                            {hasSearch ? 'No matching job cards' : 'No job cards yet'}
                                        </p>
                                        <p className="max-w-sm text-body-regular text-text-secondary">
                                            {hasSearch
                                                ? `No records matched "${searchQuery}". Try another keyword.`
                                                : 'Create a workshop job card to track parts requisitions and print sheets.'}
                                        </p>
                                    </div>
                                    {hasSearch ? (
                                        <BoardButton
                                            variant="secondary"
                                            size="small"
                                            onClick={() => setSearchQuery('')}
                                        >
                                            Clear search
                                        </BoardButton>
                                    ) : (
                                        <BoardButton
                                            size="small"
                                            leadingIcon={RiAddLine}
                                            onClick={handleCreateNew}
                                        >
                                            New job card
                                        </BoardButton>
                                    )}
                                </div>
                            )}
                        >
                            {loading
                                ? Array.from({ length: 6 }).map((_, index) => (
                                      <TableRow key={`loading-${index}`} id={`loading-${index}`}>
                                          <TableCell>
                                              <div className="flex flex-col gap-1.5">
                                                  <Skeleton shape="text" className="h-3.5 w-40" />
                                                  <Skeleton shape="text" className="h-3 w-52" />
                                              </div>
                                          </TableCell>
                                          <TableCell>
                                              <Skeleton shape="text" className="h-3.5 w-36" />
                                          </TableCell>
                                          <TableCell>
                                              <Skeleton shape="text" className="h-3.5 w-24" />
                                          </TableCell>
                                          <TableCell>
                                              <Skeleton shape="text" className="h-3.5 w-24" />
                                          </TableCell>
                                          <TableCell>
                                              <div className="flex justify-end gap-1.5">
                                                  <Skeleton className="size-8 rounded-lg" />
                                                  <Skeleton className="size-8 rounded-lg" />
                                                  <Skeleton className="size-8 rounded-lg" />
                                              </div>
                                          </TableCell>
                                      </TableRow>
                                  ))
                                : pagedSheets.map((sheet, index) => {
                                      const rowId = sheet._id || `sheet-${index}`;
                                      const computedJobCardNo =
                                          (sheet._id && refById.get(sheet._id)) ||
                                          sheet.job_card_no ||
                                          `REJOB${String(index + 1).padStart(3, '0')}`;

                                      const formattedDate = new Date(
                                          sheet.createdAt || Date.now(),
                                      ).toLocaleDateString('en-GB', {
                                          day: '2-digit',
                                          month: 'short',
                                          year: 'numeric',
                                      });

                                      const uniqueMachines = new Set<string>();
                                      (sheet.parts || []).forEach((p) => {
                                          if (p.machine_name) uniqueMachines.add(p.machine_name);
                                      });
                                      if (sheet.machine_id?.name) {
                                          uniqueMachines.add(sheet.machine_id.name);
                                      }

                                      const primaryMachine =
                                          sheet.machine_id?.name ||
                                          sheet.parts?.[0]?.machine_name ||
                                          'General equipment';
                                      const primaryModel =
                                          sheet.model_id?.model_number ||
                                          sheet.parts?.[0]?.model_name ||
                                          '';
                                      const extraMachinesCount = Math.max(0, uniqueMachines.size - 1);

                                      const partsCount = (sheet.parts || []).length;
                                      const unitsCount = (sheet.parts || []).reduce(
                                          (sum, p) => sum + (Number(p.quantity) || 0),
                                          0,
                                      );

                                      return (
                                          <TableRow key={rowId} id={rowId}>
                                              <TableCell>
                                                  <div className="flex min-w-0 flex-col">
                                                      <button
                                                          type="button"
                                                          onClick={() => handleEdit(sheet)}
                                                          className="cursor-pointer truncate text-start text-body-medium text-text-primary transition-colors duration-150 hover:text-accent-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                                                      >
                                                          {sheet.customer_name}
                                                      </button>
                                                      <div className="flex flex-wrap items-center gap-1.5 text-caption-1-regular text-text-secondary tabular-nums">
                                                          <span className="font-mono font-medium">
                                                              {computedJobCardNo}
                                                          </span>
                                                          {sheet.contact_person && (
                                                              <span>· {sheet.contact_person}</span>
                                                          )}
                                                          {sheet.location_name && (
                                                              <span>· {sheet.location_name}</span>
                                                          )}
                                                          {sheet.phone_number && (
                                                              <span className="inline-flex items-center gap-1">
                                                                  ·{' '}
                                                                  <RiPhoneLine
                                                                      className="size-3 shrink-0"
                                                                      aria-hidden
                                                                  />
                                                                  {sheet.phone_number}
                                                              </span>
                                                          )}
                                                      </div>
                                                  </div>
                                              </TableCell>

                                              <TableCell>
                                                  <div className="flex flex-wrap items-center gap-1.5">
                                                      <span className="text-body-medium text-text-primary">
                                                          {primaryMachine}
                                                      </span>
                                                      {primaryModel && (
                                                          <span className="text-caption-1-regular text-text-secondary">
                                                              · {primaryModel}
                                                          </span>
                                                      )}
                                                      {extraMachinesCount > 0 && (
                                                          <Chip variant="caption" color="blue">
                                                              +{extraMachinesCount}
                                                          </Chip>
                                                      )}
                                                  </div>
                                              </TableCell>

                                              <TableCell>
                                                  <span className="whitespace-nowrap text-body-medium text-text-primary tabular-nums">
                                                      {partsCount}{' '}
                                                      {partsCount === 1 ? 'part' : 'parts'}
                                                      <span className="font-normal text-text-secondary">
                                                          {' '}
                                                          · {unitsCount} pcs
                                                      </span>
                                                  </span>
                                              </TableCell>

                                              <TableCell>
                                                  <span className="whitespace-nowrap text-body-regular text-text-secondary tabular-nums">
                                                      {formattedDate}
                                                  </span>
                                              </TableCell>

                                              <TableCell>
                                                  <div className="flex items-center justify-end gap-1.5">
                                                      <RowIconAction
                                                          icon={RiPrinterLine}
                                                          label="Print job card"
                                                          onClick={() =>
                                                              handlePrint(sheet, computedJobCardNo)
                                                          }
                                                      />
                                                      <RowIconAction
                                                          icon={RiEditLine}
                                                          label="Edit job card"
                                                          onClick={() => handleEdit(sheet)}
                                                      />
                                                      <Dropdown>
                                                          <TooltipTrigger delay={200}>
                                                              <DropdownTrigger
                                                                  aria-label={`More actions for ${sheet.customer_name}`}
                                                                  className="relative inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-border-button-default bg-background-primary-default text-foreground-icon-primary shadow-xs transition-[background-color,border-color,color] duration-150 ease hover:border-border-button-hover hover:bg-background-primary-hover active:bg-background-primary-active"
                                                              >
                                                                  <RiMore2Fill
                                                                      className="size-[18px] shrink-0"
                                                                      aria-hidden
                                                                  />
                                                              </DropdownTrigger>
                                                              <Tooltip size="sm">More</Tooltip>
                                                          </TooltipTrigger>
                                                          <DropdownPopover
                                                              aria-label={`Actions for ${sheet.customer_name}`}
                                                              placement="bottom end"
                                                              variant="compact"
                                                          >
                                                              <DropdownGroup>
                                                                  <DropdownItem
                                                                      onSelect={() =>
                                                                          setSheetToDelete(sheet)
                                                                      }
                                                                      className="text-text-error-primary hover:bg-background-tertiary-error"
                                                                  >
                                                                      <RiDeleteBin6Line
                                                                          className="size-4"
                                                                          aria-hidden
                                                                      />
                                                                      <span>Delete job card</span>
                                                                  </DropdownItem>
                                                              </DropdownGroup>
                                                          </DropdownPopover>
                                                      </Dropdown>
                                                  </div>
                                              </TableCell>
                                          </TableRow>
                                      );
                                  })}
                        </TableBody>
                    </Table>

                    {!loading && filteredSheets.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-separator-border px-5 py-3 text-caption-1-regular text-text-secondary">
                            <span className="tabular-nums">{footerLabel}</span>
                            {totalPages > 1 && (
                                <Pagination
                                    page={page}
                                    totalPages={totalPages}
                                    onChange={setPage}
                                />
                            )}
                        </div>
                    )}
                </section>

                <ConfirmDialog
                    isOpen={!!sheetToDelete}
                    title="Delete Job Card?"
                    message={`Are you sure you want to delete the job card for "${sheetToDelete?.customer_name}"? This action cannot be undone.`}
                    confirmLabel="Delete Job Card"
                    variant="danger"
                    onConfirm={() => {
                        if (sheetToDelete?._id) void handleDelete(sheetToDelete._id);
                    }}
                    onCancel={() => setSheetToDelete(null)}
                />
            </div>
        </DirectionProvider>
    );
};
