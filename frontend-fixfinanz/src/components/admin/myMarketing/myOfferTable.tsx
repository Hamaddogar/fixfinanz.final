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
  TARGET_GROUP_LABELS,
  OCCUPATIONAL_GROUP_LABELS,
} from './myOfferSection';
import { Button } from '@/components/ui/button';

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

const getPageNumbers = (current: number, total: number): (number | '...')[] => {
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

export const MyOfferTable = ({
  submissions,
  pagination,
  onPageChange,
}: {
  submissions: IOfferSubmissionQuery[];
  pagination: Pagination;
  onPageChange: (page: number) => void;
}) => {
  if (submissions.length === 0) return null;

  return (
    <div className="mt-6">
      <h3 className="text-sm font-semibold text-gray-700 mb-2">
        Recent Submissions
      </h3>
      <div className="rounded-xl border border-gray-200 overflow-hidden bg-white shadow-sm mb-6">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead className="w-[110px]">Date</TableHead>
              <TableHead className="w-[140px]">Target group</TableHead>
              <TableHead className="w-[160px]">Occupation</TableHead>
              <TableHead className="w-[130px]">Insurance</TableHead>
              <TableHead>Problem</TableHead>
              <TableHead>USP</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {submissions.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                  {new Date(s.created_at).toLocaleDateString('de-DE', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}
                </TableCell>
                <TableCell className="text-sm">
                  {TARGET_GROUP_LABELS[s.target_group] || s.target_group}
                </TableCell>
                <TableCell className="text-sm">
                  {OCCUPATIONAL_GROUP_LABELS[s.occupational_group] ||
                    s.occupational_group}
                </TableCell>
                <TableCell className="text-sm">{s.insurance_topic}</TableCell>
                <TableCell className="text-sm text-gray-600 max-w-[200px] truncate">
                  {s.problem_description}
                </TableCell>
                <TableCell className="text-sm text-gray-600 max-w-[200px] truncate">
                  {s.solution_description}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {pagination.totalPages > 1 && (
        <div className="flex justify-center items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(pagination.page - 1)}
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
                  onClick={() => onPageChange(page)}
                >
                  {page}
                </Button>
              ),
          )}
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(pagination.page + 1)}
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
