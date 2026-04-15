import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { google } from 'googleapis';
import { GoogleIntegrationsService } from './google-integrations.service';

function isVerifiedLocation(loc: any): boolean {
  const meta = loc?.metadata || {};
  const verificationState =
    meta?.verificationState || loc?.verificationState || loc?.verification_state;

  if (String(verificationState).toUpperCase() === 'VERIFIED') return true;
  if (meta?.isVerified === true) return true;
  return false;
}

@Injectable()
export class GoogleBusinessService {
  private readonly supabase: SupabaseClient;

  constructor(
    private readonly configService: ConfigService,
    private readonly integrations: GoogleIntegrationsService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async listEligibleLocations(userId: string) {
    // 0) Single DB query: fetch both scopes and google_email.
    // If business.manage scope is missing the user connected without granting
    // Business Profile access — return a clear 403 so the frontend can prompt
    // them to re-authenticate.
    const { data: conn } = await this.supabase
      .from('google_oauth_connections')
      .select('scopes, google_email')
      .eq('user_id', userId)
      .eq('provider', 'google')
      .maybeSingle();

    const storedScopes: string[] = conn?.scopes || [];
    if (!storedScopes.includes('https://www.googleapis.com/auth/business.manage')) {
      throw new ForbiddenException(
        'missing_business_scope: Die Google-Verbindung hat keine Berechtigung für Google Business Profile. ' +
        'Bitte verbinde dein Google-Konto erneut und bestätige alle Berechtigungen.',
      );
    }

    // 1) Verify token validity and log
    const accessToken = await this.integrations.getAccessToken(userId);
    try {
      const tokenInfoResp = await fetch(`https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=${accessToken}`);
      const tokenInfo = await tokenInfoResp.json();
      console.log('[Google API] tokeninfo status:', tokenInfoResp.status);
      console.log('[Google API] tokeninfo response:', JSON.stringify(tokenInfo, null, 2));
    } catch (err) {
      console.log('[Google API] tokeninfo error:', err);
    }
    const auth = await this.integrations.getAuthorizedClient(userId);

    const googleEmail = String(conn?.google_email || '').toLowerCase();

    const am = google.mybusinessaccountmanagement({ version: 'v1', auth });
    const bi = google.mybusinessbusinessinformation({ version: 'v1', auth });

    // 2) List accounts
    const accountsResp = await am.accounts.list({});
    console.log('[Google API] accounts.list status:', accountsResp.status);
    console.log('[Google API] accounts.list response:', JSON.stringify(accountsResp.data, null, 2));
    const accounts = (accountsResp.data as any)?.accounts || [];

    const eligible: any[] = [];

    for (const acct of accounts) {
      const accountName = acct?.name;
      if (!accountName) continue;

      // 2) List locations for this account (no role filter)
      let locations: any[] = [];
      try {
        const locResp = await bi.accounts.locations.list({
          parent: accountName,
          readMask:
            'name,title,storefrontAddress,regularHours,phoneNumbers,metadata',
          pageSize: 100,
        } as any);
        console.log(`[Google API] accounts.locations.list status:`, locResp.status);
        console.log(`[Google API] accounts.locations.list response:`, JSON.stringify(locResp.data, null, 2));
        locations = (locResp.data as any)?.locations || [];
      } catch (e: any) {
        console.log(`[Google API] accounts.locations.list error:`, e);
        continue;
      }

      for (const loc of locations) {
        eligible.push({
          name: `${accountName}/${loc?.name}`,
          title: loc?.title || null,
          storefront_address: loc?.storefrontAddress || null,
          phone: loc?.phoneNumbers?.primaryPhone || loc?.phoneNumbers?.additionalPhones?.[0] || null,
          verification_state:
            loc?.metadata?.verificationState || loc?.verificationState || null,
          place_id: loc?.metadata?.placeId || null,
          user_role: null,
        });
      }
    }

    return { locations: eligible };
  }

  async linkLocation(userId: string, locationName: string, placeId?: string, title?: string) {
    if (!locationName || typeof locationName !== 'string' || !locationName.startsWith('accounts/')) {
      console.log('[Google API] linkLocation: invalid location_name:', locationName);
      throw new BadRequestException('Missing or invalid location_name. Expected format: accounts/{accountId}/locations/{locationId}');
    }


    // Instead of fetching from Google again, just store the resource name and minimal info.
    const accountName = String(locationName).split('/').slice(0, 2).join('/');
    if (!accountName.startsWith('accounts/')) {
      throw new BadRequestException('Invalid location resource name');
    }

    // The frontend must send the location object fields as well, or you can fetch from the DB if needed.
    // For now, just store the resource name and timestamp.
    let upsertResult;
    try {
      upsertResult = await this.supabase
        .from('google_business_location_links')
        .upsert(
          {
            user_id: userId,
            account_name: accountName,
            location_name: locationName,
            ...(placeId ? { place_id: placeId } : {}),
            ...(title ? { title } : {}),
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' },
        );
      if (upsertResult.error) {
        console.error('[Supabase] upsert error:', upsertResult.error);
        throw new InternalServerErrorException(
          `Failed to link business location: ${upsertResult.error.message}`,
        );
      }
    } catch (err) {
      console.error('[Supabase] upsert exception:', err);
      throw new InternalServerErrorException('Failed to link business location: ' + (err?.message || err));
    }

    return { linked: true };
  }

  async unlinkLocation(userId: string) {
    await this.supabase
      .from('google_business_location_links')
      .delete()
      .eq('user_id', userId);

    return { unlinked: true };
  }
}
