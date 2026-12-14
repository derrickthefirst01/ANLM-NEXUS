import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Plus, Upload } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import {
  DOCUMENT_ALLOWED_MIME,
  DOCUMENT_CATEGORIES,
  DOCUMENT_CATEGORY_LABELS,
  DOCUMENT_MAX_BYTES,
  type DocumentCategory,
  type DocumentDto,
} from '@anlm/shared';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { downloadDocument, fetchChildDocuments, uploadDocument } from './documents-api';

function documentsKey(childId: string) {
  return ['documents', 'child', childId] as const;
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${Math.round((bytes / (1024 * 1024)) * 10) / 10} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function UploadDialog({ childId, trigger }: { childId: string; trigger: ReactNode }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('academic_report');
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setCategory('academic_report');
    setFile(null);
    setError(null);
  }, [open]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Choose a PDF or image file.');
      if (!DOCUMENT_ALLOWED_MIME.includes(file.type as (typeof DOCUMENT_ALLOWED_MIME)[number])) {
        throw new Error('Only PDF, JPG or PNG files are accepted.');
      }
      if (file.size > DOCUMENT_MAX_BYTES) {
        throw new Error('The file is larger than 10 MB.');
      }
      if (title.trim().length < 2) {
        throw new Error('Enter a short document title.');
      }
      return uploadDocument({ childId, category, title: title.trim(), file });
    },
    onSuccess: (document) => {
      void queryClient.invalidateQueries({ queryKey: documentsKey(childId) });
      toast.success(`Uploaded ${document.title}.`);
      setOpen(false);
    },
  });

  const onSubmit = async () => {
    setError(null);
    try {
      await mutation.mutateAsync();
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload document</DialogTitle>
          <DialogDescription>
            PDF, JPG or PNG up to 10 MB. Files are stored on the server and access is permission
            controlled.
          </DialogDescription>
        </DialogHeader>
        {error ? <Alert variant="destructive">{error}</Alert> : null}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="document-title">Title</Label>
            <Input
              id="document-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Term 1 report card"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="document-category">Category</Label>
            <Select
              id="document-category"
              value={category}
              onChange={(event) => setCategory(event.target.value as DocumentCategory)}
            >
              {DOCUMENT_CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {DOCUMENT_CATEGORY_LABELS[value]}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="document-file">File</Label>
            <Input
              id="document-file"
              type="file"
              accept={DOCUMENT_ALLOWED_MIME.join(',')}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
            {file ? (
              <p className="text-xs text-muted-foreground">
                {file.name} · {formatSize(file.size)}
              </p>
            ) : null}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={() => void onSubmit()} disabled={mutation.isPending}>
            {mutation.isPending ? <Spinner className="h-4 w-4" /> : <Upload />}
            Upload
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ChildDocumentsPanel({
  childId,
  canUpload,
}: {
  childId: string;
  canUpload: boolean;
}) {
  const query = useQuery({
    queryKey: documentsKey(childId),
    queryFn: () => fetchChildDocuments(childId),
  });

  const downloadMutation = useMutation({
    mutationFn: (document: DocumentDto) => downloadDocument(document),
    onError: (err) => toast.error(errorMessage(err)),
  });

  if (query.isLoading) {
    return (
      <div className="space-y-2">
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <Alert variant="destructive" title="Could not load documents">
        <Button
          variant="link"
          className="h-auto p-0 text-red-900 underline"
          onClick={() => void query.refetch()}
        >
          Try again
        </Button>
      </Alert>
    );
  }

  const documents = query.data ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {documents.length === 0
            ? 'No documents uploaded.'
            : `${documents.length} document${documents.length === 1 ? '' : 's'} on file.`}
        </p>
        {canUpload ? (
          <UploadDialog
            childId={childId}
            trigger={
              <Button size="sm">
                <Plus />
                Upload document
              </Button>
            }
          />
        ) : null}
      </div>

      {documents.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents"
          description="Academic reports, school letters and other files can be attached here."
          action={
            canUpload ? (
              <UploadDialog
                childId={childId}
                trigger={
                  <Button size="sm" variant="outline">
                    <Plus />
                    Upload document
                  </Button>
                }
              />
            ) : undefined
          }
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead className="hidden sm:table-cell">Category</TableHead>
                  <TableHead className="hidden md:table-cell">Uploaded</TableHead>
                  <TableHead className="w-24 text-right">Download</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {documents.map((document) => (
                  <TableRow key={document.id}>
                    <TableCell>
                      <p className="font-medium">{document.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {document.originalName} · {formatSize(document.size)}
                      </p>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <Badge variant="secondary">
                        {DOCUMENT_CATEGORY_LABELS[document.category]}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell text-xs text-muted-foreground">
                      {formatDateTime(document.createdAt)}
                      {document.uploadedByName ? (
                        <p>by {document.uploadedByName}</p>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={downloadMutation.isPending}
                        onClick={() => downloadMutation.mutate(document)}
                        aria-label={`Download ${document.title}`}
                      >
                        {downloadMutation.isPending &&
                        downloadMutation.variables?.id === document.id ? (
                          <Spinner className="h-4 w-4" />
                        ) : (
                          <Download />
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
