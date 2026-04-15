'use client';

import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/redux/store';
import {
  fetchOfferSubmissions,
  updateOfferSubmission,
  deleteOfferSubmission,
  fetchInsurancePolicyTemplates,
} from '@/redux/slices/offerSubmissionsSlice';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { IOfferSubmissionQuery } from '@/types/OfferSubmission';
import {
  OCCUPATIONAL_GROUP_LABELS,
  OCCUPATIONAL_GROUP_OPTIONS,
  TARGET_GROUP_LABELS,
  TARGET_GROUP_OPTIONS,
} from '@/components/admin/myMarketing/myOfferSection';

type EditingCell = {
  id: string;
  field: keyof IOfferSubmissionQuery;
  value: string;
} | null;

// =============================================
// ВНЕ Page — компоненты стабильны между рендерами
// =============================================

const EditableCell = ({
  submission,
  field,
  multiline = false,
  editingCell,
  setEditingCell,
}: {
  submission: IOfferSubmissionQuery;
  field: keyof IOfferSubmissionQuery;
  multiline?: boolean;
  editingCell: EditingCell;
  setEditingCell: (cell: EditingCell) => void;
}) => {
  const isEditing =
    editingCell?.id === submission.id && editingCell?.field === field;
  const value = submission[field] as string;

  if (isEditing) {
    return multiline ? (
      <Textarea
        autoFocus
        value={editingCell.value}
        onChange={(e) =>
          setEditingCell({ ...editingCell, value: e.target.value })
        }
        className="min-h-30 text-sm resize-none"
      />
    ) : (
      <Input
        autoFocus
        value={editingCell.value}
        onChange={(e) =>
          setEditingCell({ ...editingCell, value: e.target.value })
        }
        className="text-xs h-8"
      />
    );
  }

  return (
    <div
      onClick={() => setEditingCell({ id: submission.id, field, value })}
      className="cursor-pointer hover:bg-blue-50 rounded px-1 py-0.5 min-h-6 text-sm"
      title="Click to edit"
    >
      {value || <span className="text-gray-400 italic">—</span>}
    </div>
  );
};

const SelectableCell = ({
  submission,
  field,
  options,
  labels,
  editingCell,
  setEditingCell,
  onSave,
}: {
  submission: IOfferSubmissionQuery;
  field: keyof IOfferSubmissionQuery;
  options: { value: string; label: string }[];
  labels: Record<string, string>;
  editingCell: EditingCell;
  setEditingCell: (cell: EditingCell) => void;
  onSave: () => void;
}) => {
  const isEditing =
    editingCell?.id === submission.id && editingCell?.field === field;
  const value = submission[field] as string;

  if (isEditing) {
    return (
      <select
        autoFocus
        value={editingCell.value}
        onChange={(e) =>
          setEditingCell({ ...editingCell, value: e.target.value })
        }
        onBlur={onSave}
        onKeyDown={(e) => e.key === 'Escape' && setEditingCell(null)}
        className="text-sm border border-gray-300 rounded px-2 py-1 bg-white w-full"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  }

  return (
    <div
      onClick={() => setEditingCell({ id: submission.id, field, value })}
      className="cursor-pointer hover:bg-blue-50 rounded px-1 py-0.5 min-h-6 text-sm"
      title="Click to edit"
    >
      {labels[value] || value || (
        <span className="text-gray-400 italic">—</span>
      )}
    </div>
  );
};

// =============================================
// Page
// =============================================

const Page = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { submissions, pagination, loading, error, insuranceTemplates } =
    useSelector((state: RootState) => state.offerSubmissions);

  const [editingCell, setEditingCell] = useState<EditingCell>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    dispatch(fetchOfferSubmissions({ page: 1 }));
    dispatch(fetchInsurancePolicyTemplates());
  }, [dispatch]);

  const handlePageChange = (page: number) => {
    dispatch(fetchOfferSubmissions({ page }));
  };

  const fieldToCamel: Partial<Record<keyof IOfferSubmissionQuery, string>> = {
    target_group: 'targetGroup',
    occupational_group: 'occupationalGroup',
    insurance_topic: 'insuranceTopic',
    problem_description: 'problemDescription',
    solution_description: 'solutionDescription',
  };

  const getInsuranceOptions = (targetGroup: string) => {
    if (targetGroup === 'private')
      return insuranceTemplates.filter((t) => t.visible_role11);
    if (targetGroup === 'business')
      return insuranceTemplates.filter((t) => t.visible_role10);
    return insuranceTemplates;
  };

  const saveEdit = async () => {
    if (!editingCell) return;
    const camelField = fieldToCamel[editingCell.field];
    if (!camelField) return;
    await dispatch(
      updateOfferSubmission({
        id: editingCell.id,
        data: { [camelField]: editingCell.value },
      }),
    );
    setEditingCell(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') setEditingCell(null);
    if (e.key === 'Enter' && !(e.target instanceof HTMLTextAreaElement))
      saveEdit();
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this submission?')) return;
    setDeletingId(id);
    await dispatch(deleteOfferSubmission(id));
    setDeletingId(null);
  };

  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleDateString('de-DE', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

  const getPageNumbers = (
    current: number,
    total: number,
  ): (number | '...')[] => {
    if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
    const pages: (number | '...')[] = [1];
    if (current > 3) pages.push('...');
    const start = Math.max(2, current - 1);
    const end = Math.min(total - 1, current + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (current < total - 2) pages.push('...');
    pages.push(total);
    return pages;
  };

  if (loading && submissions.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500 mx-auto mb-4" />
        <p className="text-gray-500">Loading submissions...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 py-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {editingCell && (
        <div className="flex items-center gap-2 bg-blue-50 border border-blue-200 px-4 py-2 rounded-lg text-sm text-blue-700">
          <span>
            Press <strong>save</strong> or <strong>cancel</strong>
          </span>
          <Button size="sm" onClick={saveEdit} className="ml-auto h-7">
            Save
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditingCell(null)}
            className="h-7"
          >
            Cancel
          </Button>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead className="w-[140px]">Date</TableHead>
              <TableHead className="w-[140px]">Consultant</TableHead>
              <TableHead className="w-[120px]">Target group</TableHead>
              <TableHead className="w-[140px]">Occupation</TableHead>
              <TableHead className="w-[120px]">Insurance</TableHead>
              <TableHead>Problem</TableHead>
              <TableHead>USP</TableHead>
              <TableHead className="w-[50px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {submissions.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-12 text-gray-400"
                >
                  No submissions yet
                </TableCell>
              </TableRow>
            ) : (
              submissions.map((submission) => (
                <TableRow key={submission.id}>
                  <TableCell className="text-xs text-muted-foreground align-top">
                    {formatDate(submission.created_at)}
                  </TableCell>
                  <TableCell className="align-top text-sm">
                    {submission.advisors?.users ? (
                      `${submission.advisors.users.first_name} ${submission.advisors.users.last_name}`
                    ) : (
                      <span className="text-gray-400">—</span>
                    )}
                  </TableCell>
                  <TableCell className="align-top">
                    <SelectableCell
                      submission={submission}
                      field="target_group"
                      options={TARGET_GROUP_OPTIONS}
                      labels={TARGET_GROUP_LABELS}
                      editingCell={editingCell}
                      setEditingCell={setEditingCell}
                      onSave={saveEdit}
                    />
                  </TableCell>
                  <TableCell className="align-top">
                    <SelectableCell
                      submission={submission}
                      field="occupational_group"
                      options={OCCUPATIONAL_GROUP_OPTIONS}
                      labels={OCCUPATIONAL_GROUP_LABELS}
                      editingCell={editingCell}
                      setEditingCell={setEditingCell}
                      onSave={saveEdit}
                    />
                  </TableCell>
                  <TableCell className="align-top">
                    <SelectableCell
                      submission={submission}
                      field="insurance_topic"
                      options={getInsuranceOptions(submission.target_group).map(
                        (t) => ({ value: t.name, label: t.name }),
                      )}
                      labels={Object.fromEntries(
                        insuranceTemplates.map((t) => [t.name, t.name]),
                      )}
                      editingCell={editingCell}
                      setEditingCell={setEditingCell}
                      onSave={saveEdit}
                    />
                  </TableCell>
                  <TableCell className="align-top max-w-[260px]">
                    <EditableCell
                      submission={submission}
                      field="problem_description"
                      multiline
                      editingCell={editingCell}
                      setEditingCell={setEditingCell}
                    />
                  </TableCell>
                  <TableCell className="align-top max-w-[260px]">
                    <EditableCell
                      submission={submission}
                      field="solution_description"
                      multiline
                      editingCell={editingCell}
                      setEditingCell={setEditingCell}
                    />
                  </TableCell>
                  <TableCell className="align-top">
                    <Button
                      onClick={() => handleDelete(submission.id)}
                      disabled={deletingId === submission.id}
                      variant="destructive"
                      title="Delete"
                    >
                      {deletingId === submission.id ? (
                        <span className="text-xs">...</span>
                      ) : (
                        <svg
                          className="w-4 h-4"
                          fill="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z" />
                        </svg>
                      )}
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex justify-center items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(pagination.page - 1)}
            disabled={pagination.page === 1}
          >
            ← Zurück
          </Button>
          {getPageNumbers(pagination.page, pagination.totalPages).map(
            (page, i) =>
              page === '...' ? (
                <span
                  key={`dots-${i}`}
                  className="px-1 text-gray-400 select-none"
                >
                  ...
                </span>
              ) : (
                <Button
                  key={page}
                  variant={page === pagination.page ? 'default' : 'outline'}
                  size="sm"
                  onClick={() => handlePageChange(page)}
                >
                  {page}
                </Button>
              ),
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => handlePageChange(pagination.page + 1)}
            disabled={pagination.page === pagination.totalPages}
          >
            Weiter →
          </Button>
        </div>
      )}

      <p className="text-xs text-gray-400 text-center">
        {pagination.total} total submissions
      </p>
    </div>
  );
};

export default Page;
