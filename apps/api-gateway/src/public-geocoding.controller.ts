import { Body, Controller, Headers, Post, Req } from '@nestjs/common';
import { ValidationError, type Locale } from '@sipfas/shared-types';
import { ReverseGeocodeService, riskBucketFromIp } from '@sipfas/report-service';
import type { Request } from 'express';
import { requestId, readBodyRecord } from './admin-auth.js';

function strictKeys(value: Record<string, unknown>, allowed: readonly string[]): void {
  const unknown = Object.keys(value).find((key) => !allowed.includes(key));
  if (unknown) throw new ValidationError(`Field ${unknown} tidak dikenali.`);
}

function requiredCoordinate(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new ValidationError(`${field} harus berupa angka valid.`);
  }
  return value;
}

function parseReverseRequest(value: unknown): { latitude: number; longitude: number; locale: Locale } {
  const body = readBodyRecord(value);
  strictKeys(body, ['latitude', 'longitude', 'locale']);
  const locale = body.locale;
  if (locale !== 'id' && locale !== 'en') throw new ValidationError('locale harus berupa id atau en.');
  return {
    latitude: requiredCoordinate(body.latitude, 'latitude'),
    longitude: requiredCoordinate(body.longitude, 'longitude'),
    locale,
  };
}

@Controller('public/geocoding')
export class PublicGeocodingController {
  constructor(private readonly geocoding: ReverseGeocodeService) {}

  @Post('reverse')
  async reverse(
    @Req() request: Request,
    @Body() body: unknown,
    @Headers('content-length') contentLength?: string,
  ) {
    if (contentLength && Number(contentLength) > 16_384) {
      throw new ValidationError('Request geocoding terlalu besar.');
    }
    const input = parseReverseRequest(body);
    const result = await this.geocoding.execute(input, riskBucketFromIp(request.ip ?? request.socket.remoteAddress));
    return { data: result, meta: { requestId: requestId(request) } };
  }
}
