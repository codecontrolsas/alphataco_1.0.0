import { runPriceRevisionsDueJob } from '@/features/Jobs/jobs/price-revisions-due';
import { createJobHandler } from '@/features/Jobs/lib/handler';

/**
 * Activa los precios de ítems de contrato cuya vigencia empieza hoy. Lo dispara el contenedor `cron` con `curl`
 * (`docker/cron/crontab`, todos los días 00:05 AR). `GET` para el cron, `POST` para dispararlo a mano. La lógica vive en
 * `runPriceRevisionsDueJob`.
 */
const handler = createJobHandler('price-revisions-due', () => runPriceRevisionsDueJob());

export { handler as GET, handler as POST };
