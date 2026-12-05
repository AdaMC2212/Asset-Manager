import { getMoneyManagerData } from '../../../actions';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!process.env.GOOGLE_SERVICE_ACCOUNT_KEY) {
    return Response.json({ error: 'Google Sheets is not configured' }, { status: 503 });
  }

  try {
    await getMoneyManagerData();
    return Response.json({ status: 'ok' });
  } catch (error) {
    console.error('Scheduled auto-debit processing failed:', error);
    return Response.json({ error: 'Auto-debit processing failed' }, { status: 500 });
  }
}
