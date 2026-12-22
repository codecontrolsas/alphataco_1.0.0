import { Card, CardContent } from '@/components/ui/card';
import { getDocumentControlOverview } from '../actions/settings';
import { _DocumentControlForm } from './_DocumentControlForm';

/** Configuración → Tipos de documento → Control documental. */
export async function DocumentControlSettings() {
  const overview = await getDocumentControlOverview();
  return (
    <Card>
      <CardContent>
        <_DocumentControlForm overview={overview} />
      </CardContent>
    </Card>
  );
}
