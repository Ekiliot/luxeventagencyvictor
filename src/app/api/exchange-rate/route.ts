import { NextRequest, NextResponse } from 'next/server';
import { getOfficialEurMdlRate } from '@/lib/bnmRate';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const refresh = searchParams.get('refresh') === '1';
  const result = await getOfficialEurMdlRate(refresh);
  return NextResponse.json(result);
}
