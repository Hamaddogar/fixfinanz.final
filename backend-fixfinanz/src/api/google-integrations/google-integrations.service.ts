import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { google } from 'googleapis';
import { OAuth2Client } from 'google-auth-library';
import { EncryptionService } from './encryption.service';
import { signGoogleOauthState, verifyGoogleOauthState } from './oauth-state';

const DEFAULT_SCOPES = [
  'openid',
  'email',
  'profile',
  // Business Profile
  'https://www.googleapis.com/auth/business.manage',
  // Calendar
  'https://www.googleapis.com/auth/calendar',
];

@Injectable()
export class GoogleIntegrationsService {
  private readonly supabase: SupabaseClient;

  constructor(
    private readonly configService: ConfigService,
    private readonly encryption: EncryptionService,
  ) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  private getOauthClient(): OAuth2Client {
    const clientId =
      this.configService.get<string>('GOOGLE_OAUTH_CLIENT_ID') ||
      this.configService.get<string>('GOOGLE_CLIENT_ID');
    const clientSecret =
      this.configService.get<string>('GOOGLE_OAUTH_CLIENT_SECRET') ||
      this.configService.get<string>('GOOGLE_CLIENT_SECRET');

    // For local dev vs production, we derive the redirect URI from FRONTEND_URL when not explicitly set.
    // This avoids redirect_uri_mismatch errors when running on localhost.
    const frontendUrl = this.configService.get<string>('FRONTEND_URL');
    const redirectUri =
      this.configService.get<string>('GOOGLE_OAUTH_REDIRECT_URI') ||
      this.configService.get<string>('GOOGLE_REDIRECT_URI') ||
      (frontendUrl ? `${frontendUrl.replace(/\/+$/g, '')}/auth/google/callback` : undefined) ||
      'https://fixfinanz.de/auth/google/callback';

    if (!clientId || !clientSecret || !redirectUri) {
      throw new InternalServerErrorException(
        'Google OAuth is not configured (missing client ID/secret/redirect URI)',
      );
    }

    return new google.auth.OAuth2(clientId, clientSecret, redirectUri);
  }

  async getOauthUrl(userId: string, returnPath?: string) {
    const stateSecret =
      this.configService.get<string>('GOOGLE_OAUTH_STATE_SECRET') ||
      this.configService.get<string>('JWT_AT_SECRET') ||
      'insecure-dev-secret';

    const now = Math.floor(Date.now() / 1000);
    const state = signGoogleOauthState(
      {
        uid: userId,
        rp: returnPath || '/my-profile',
        iat: now,
        exp: now + 10 * 60, // 10 minutes
      },
      stateSecret,
    );

    const client = this.getOauthClient();
    const url = client.generateAuthUrl({
      access_type: 'offline',
      prompt: 'consent',
      scope: DEFAULT_SCOPES,
      state,
      include_granted_scopes: true,
    });

    return { url };
  }

  async exchangeCode(userId: string, code: string, state?: string) {
    if (!code) {
      throw new BadRequestException('Missing authorization code');
    }

    const stateSecret =
      this.configService.get<string>('GOOGLE_OAUTH_STATE_SECRET') ||
      this.configService.get<string>('JWT_AT_SECRET') ||
      'insecure-dev-secret';

    const parsed = verifyGoogleOauthState(state, stateSecret);
    if (parsed && parsed.uid !== userId) {
      throw new UnauthorizedException('Invalid OAuth state');
    }

    const client = this.getOauthClient();

    let tokens;
    try {
      const resp = await client.getToken(code);
      tokens = resp.tokens;
    } catch (e: any) {
      throw new BadRequestException(
        `Failed to exchange Google code: ${e?.message || String(e)}`,
      );
    }

    const refreshToken = tokens?.refresh_token;
    if (!refreshToken) {
      throw new BadRequestException(
        'Google did not return a refresh token. Ensure access_type=offline and prompt=consent.',
      );
    }

    if (!this.encryption.isEnabled()) {
      throw new InternalServerErrorException(
        'Google connection failed because token encryption is not configured. Set GOOGLE_TOKEN_ENCRYPTION_KEY (AES-256 key) on the backend and retry.',
      );
    }

    const refresh_token_enc = this.encryption.encrypt(refreshToken);

    // Fetch Google profile email/sub for diagnostics + filtering
    let googleEmail: string | null = null;
    let googleSub: string | null = null;
    try {
      client.setCredentials({ access_token: tokens.access_token });
      const oauth2 = google.oauth2({ version: 'v2', auth: client });
      const me = await oauth2.userinfo.get();
      googleEmail = (me.data as any)?.email || null;
      googleSub = (me.data as any)?.id || null;
    } catch {
      // Non-fatal
    }

    const scopes = Array.isArray(tokens.scope)
      ? (tokens.scope as any)
      : String(tokens.scope || '')
          .split(' ')
          .map((s) => s.trim())
          .filter(Boolean);

    const { error } = await this.supabase
      .from('google_oauth_connections')
      .upsert(
        {
          user_id: userId,
          provider: 'google',
          scopes,
          refresh_token_enc,
          google_email: googleEmail,
          google_sub: googleSub,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,provider' },
      );

    if (error) {
      throw new InternalServerErrorException(
        `Failed to store Google connection: ${error.message}`,
      );
    }

    return {
      connected: true,
      google_email: googleEmail,
      returnPath: parsed?.rp || null,
    };
  }

  async disconnect(userId: string) {
    await this.supabase
      .from('google_oauth_connections')
      .delete()
      .eq('user_id', userId)
      .eq('provider', 'google');

    await this.supabase
      .from('google_business_location_links')
      .delete()
      .eq('user_id', userId);

    // Keep historical google reviews even after disconnect so they stay visible on the profile.

    // Disconnect calendar settings
    await this.supabase
      .from('calendar_settings')
      .update({
        google_calendar_connected: false,
        google_calendar_selected_id: null,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', userId);

    return { disconnected: true };
  }

  async getStatus(userId: string) {
    const { data: conn } = await this.supabase
      .from('google_oauth_connections')
      .select('google_email, scopes, updated_at')
      .eq('user_id', userId)
      .eq('provider', 'google')
      .maybeSingle();

    const { data: office } = await this.supabase
      .from('google_business_location_links')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    const { data: cal } = await this.supabase
      .from('calendar_settings')
      .select('google_calendar_connected, google_calendar_selected_id, google_calendar_id')
      .eq('user_id', userId)
      .maybeSingle();

    const scopes: string[] = conn?.scopes || [];
    const hasBusinessScope = scopes.includes('https://www.googleapis.com/auth/business.manage');
    const hasCalendarScope = scopes.includes('https://www.googleapis.com/auth/calendar');

    return {
      connected: Boolean(conn),
      google_email: conn?.google_email || null,
      scopes,
      has_business_scope: hasBusinessScope,
      has_calendar_scope: hasCalendarScope,
      needs_reauth: Boolean(conn) && !hasBusinessScope,
      last_updated: conn?.updated_at || null,
      linked_office: office || null,
      calendar: cal || null,
    };
  }

  async getAuthorizedClient(userId: string): Promise<OAuth2Client> {
    const { data: conn, error } = await this.supabase
      .from('google_oauth_connections')
      .select('refresh_token_enc')
      .eq('user_id', userId)
      .eq('provider', 'google')
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(
        `Failed to load Google connection: ${error.message}`,
      );
    }
    if (!conn?.refresh_token_enc) {
      throw new BadRequestException('Google account is not connected');
    }

    const refreshToken = this.encryption.decrypt(conn.refresh_token_enc);
    const client = this.getOauthClient();
    client.setCredentials({ refresh_token: refreshToken });

    return client;
  }

  async getAccessToken(userId: string): Promise<string> {
    const client = await this.getAuthorizedClient(userId);
    const tokenResp = await client.getAccessToken();
    const token = tokenResp?.token;
    if (!token) {
      throw new InternalServerErrorException('Failed to refresh Google access token');
    }
    return token;
  }
}
