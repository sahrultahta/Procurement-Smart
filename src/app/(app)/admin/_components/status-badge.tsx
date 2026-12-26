import { Badge } from '@/components/ui/badge';

export function UserStatusBadge({ status, passwordSet }: { status: 'active' | 'deactivated'; passwordSet: boolean }) {
  if (status === 'deactivated') return <Badge variant="danger">Deactivated</Badge>;
  if (!passwordSet) return <Badge variant="warning">Pending setup</Badge>;
  return <Badge variant="success">Active</Badge>;
}

export function ErrorPanel({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-md border border-destructive/50 p-4 text-sm text-destructive">
      {message}
    </div>
  );
}
