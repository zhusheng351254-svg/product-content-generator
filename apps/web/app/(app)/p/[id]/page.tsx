import { notFound } from 'next/navigation';
import { Workbench } from './workbench';

export default function ProductWorkbenchPage({ params }: { params: { id: string } }) {
  if (!params.id) notFound();
  return <Workbench productId={params.id} />;
}
