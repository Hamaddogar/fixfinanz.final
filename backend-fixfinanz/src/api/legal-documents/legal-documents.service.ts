import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient } from '@supabase/supabase-js';
import * as puppeteer from 'puppeteer';
// eslint-disable-next-line @typescript-eslint/no-var-requires
import chromium = require('@sparticuz/chromium');
import {
  ILegalDocument,
  LegalDocumentType,
  IUserConsent,
} from '@api/types/legal-document.types';

@Injectable()
export class LegalDocumentsService {
  private supabase: SupabaseClient;

  constructor(private readonly configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey = this.configService.getOrThrow<string>(
      'SUPABASE_SECRET',
    );

    this.supabase = new SupabaseClient(supabaseUrl, supabaseServiceKey);
  }

  private async launchBrowser(): Promise<puppeteer.Browser> {
    const isLinux = process.platform === 'linux';

    // On Linux (Render, other server environments), always use @sparticuz/chromium
    if (isLinux) {
      const executablePath = await chromium.executablePath();

      return puppeteer.launch({
        args: chromium.args,
        defaultViewport: chromium.defaultViewport,
        executablePath,
        // chromium.headless can be true | 'new'; cast to satisfy Puppeteer types
        headless: chromium.headless as boolean,
      });
    }

    // Local dev on macOS/Windows: fall back to default Chromium/Chrome
    return puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
  }

  async getAllByType(type: LegalDocumentType): Promise<ILegalDocument[]> {
    const { data, error } = await this.supabase
      .from('legal_documents')
      .select('*')
      .eq('type', type)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []) as ILegalDocument[];
  }

  async getLatestByType(type: LegalDocumentType): Promise<ILegalDocument> {
    const { data, error } = await this.supabase
      .from('legal_documents')
      .select('*')
      .eq('type', type)
      .eq('is_active', true)
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      throw new NotFoundException(
        `No active legal document found for type "${type}"`,
      );
    }

    return data as ILegalDocument;
  }

  async getById(id: string): Promise<ILegalDocument> {
    const { data, error } = await this.supabase
      .from('legal_documents')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    if (!data) {
      throw new NotFoundException(`Legal document with id ${id} not found`);
    }

    return data as ILegalDocument;
  }

  private getNextVersion(previousVersion?: string | null): string {
    if (!previousVersion) {
      return '1.0';
    }

    const [majorStr, minorStr] = previousVersion.split('.');
    const major = Number.isNaN(parseInt(majorStr, 10))
      ? 1
      : parseInt(majorStr, 10);
    const minor = Number.isNaN(parseInt(minorStr || '0', 10))
      ? 0
      : parseInt(minorStr || '0', 10);

    return `${major}.${minor + 1}`;
  }

  async createNewVersion(
    type: LegalDocumentType,
    content: string,
  ): Promise<ILegalDocument> {
    // Find latest version number for this type
    const { data: existing, error: existingError } = await this.supabase
      .from('legal_documents')
      .select('version')
      .eq('type', type)
      .order('created_at', { ascending: false })
      .limit(1);

    if (existingError) throw existingError;

    const latestVersion =
      existing && existing.length > 0
        ? (existing[0] as { version: string }).version
        : null;

    const newVersion = this.getNextVersion(latestVersion);

    // Deactivate any currently active version
    const { error: deactivateError } = await this.supabase
      .from('legal_documents')
      .update({ is_active: false })
      .eq('type', type)
      .eq('is_active', true);

    if (deactivateError) throw deactivateError;

    // Insert the new active version
    const { data, error } = await this.supabase
      .from('legal_documents')
      .insert({
        type,
        version: newVersion,
        content,
        is_active: true,
        published_at: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (error) throw error;

    return data as ILegalDocument;
  }

  async recordUserConsents(options: {
    userId: string;
    types: LegalDocumentType[];
    ipAddress?: string | null;
    userAgent?: string | null;
  }): Promise<void> {
    const { userId, types, ipAddress, userAgent } = options;

    if (!userId || !types || types.length === 0) {
      return;
    }

    const { data: documents, error } = await this.supabase
      .from('legal_documents')
      .select('*')
      .in('type', types)
      .eq('is_active', true);

    if (error) {
      // eslint-disable-next-line no-console
      console.error('Failed to load active legal documents for consent', error);
      return;
    }

    const docsByType = new Map<LegalDocumentType, ILegalDocument>();
    (documents || []).forEach((doc) => {
      docsByType.set(doc.type as LegalDocumentType, doc as ILegalDocument);
    });

    const nowIso = new Date().toISOString();

    const rows = types
      .map((type) => {
        const doc = docsByType.get(type);
        if (!doc) return null;

        return {
          user_id: userId,
          legal_document_id: doc.id,
          document_type: doc.type,
          version: doc.version,
          accepted_at: nowIso,
          ip_address: ipAddress || null,
          user_agent: userAgent || null,
        };
      })
      .filter(Boolean) as Record<string, unknown>[];

    if (rows.length === 0) {
      return;
    }

    const { error: insertError } = await this.supabase
      .from('user_consents')
      .insert(rows);

    if (insertError) {
      // eslint-disable-next-line no-console
      console.error('Failed to insert user consents', insertError);
    }
  }

  async getUserConsents(userId: string): Promise<IUserConsent[]> {
    const { data, error } = await this.supabase
      .from('user_consents')
      .select('*')
      .eq('user_id', userId)
      .order('accepted_at', { ascending: false });

    if (error) throw error;
    return (data || []) as IUserConsent[];
  }

  async generatePdfById(id: string): Promise<Buffer> {
    const document = await this.getById(id);

    // If we already cached a PDF for this version, return it directly
    if (document.pdf_cache) {
      try {
        return Buffer.from(document.pdf_cache, 'base64');
      } catch (e) {
        // If cache is corrupted, ignore and regenerate
        // eslint-disable-next-line no-console
        console.warn('Invalid pdf_cache for legal_document', id, e);
      }
    }

    return this.generateDocumentPdf(document);
  }

  async generateConsentPdf(consentId: string): Promise<Buffer> {
    const { data, error } = await this.supabase
      .from('user_consents')
      .select('*, legal_documents(*), users(first_name,last_name,email,phone)')
      .eq('id', consentId)
      .maybeSingle();

    if (error) {
      throw error;
    }

    if (!data || !data.legal_documents) {
      throw new NotFoundException(
        `Consent or related legal document not found for id ${consentId}`,
      );
    }

    const document = data.legal_documents as ILegalDocument;
    const baseBuffer = await this.generateDocumentPdf(document, {
      accepted_at: data.accepted_at,
      ip_address: data.ip_address,
      version: data.version,
      user_id: data.user_id,
      first_name: (data as any).users?.first_name ?? null,
      last_name: (data as any).users?.last_name ?? null,
      email: (data as any).users?.email ?? null,
      phone: (data as any).users?.phone ?? null,
    });

    return baseBuffer;
  }

  private async getAdvisorContactData(userId?: string | null): Promise<{
    firstName: string | null;
    lastName: string | null;
    email: string | null;
    phone: string | null;
    fullAddress: string | null;
  }> {
    if (!userId) {
      return {
        firstName: null,
        lastName: null,
        email: null,
        phone: null,
        fullAddress: null,
      };
    }

    try {
      const [userResult, addressResult] = await Promise.all([
        this.supabase
          .from('users')
          .select('first_name,last_name,email,phone')
          .eq('id', userId)
          .maybeSingle(),
        this.supabase
          .from('user_address')
          .select('address,postal_code,city,state,country')
          .eq('user_id', userId)
          .eq('is_deleted', false)
          .maybeSingle(),
      ]);

      const user = userResult.data as any;
      const address = addressResult.data as any;

      let fullAddress: string | null = null;
      if (address) {
        const parts: string[] = [];
        if (address.address) parts.push(address.address);
        const cityParts: string[] = [];
        if (address.postal_code) cityParts.push(address.postal_code);
        if (address.city) cityParts.push(address.city);
        if (cityParts.length) {
          parts.push(cityParts.join(' '));
        }
        if (address.state) parts.push(address.state);
        if (address.country) parts.push(address.country);

        fullAddress = parts.join(', ').trim() || null;
      }

      return {
        firstName: user?.first_name ?? null,
        lastName: user?.last_name ?? null,
        email: user?.email ?? null,
        phone: user?.phone ?? null,
        fullAddress,
      };
    } catch (e) {
      // eslint-disable-next-line no-console
      console.warn(
        'Failed to load advisor contact data for data processing agreement',
        userId,
        e,
      );

      return {
        firstName: null,
        lastName: null,
        email: null,
        phone: null,
        fullAddress: null,
      };
    }
  }

  private async generateDocumentPdf(
    document: ILegalDocument,
    consentMeta?: {
      accepted_at: string;
      ip_address: string | null;
      version: string;
      user_id?: string;
      first_name?: string | null;
      last_name?: string | null;
      email?: string | null;
      phone?: string | null;
    },
  ): Promise<Buffer> {
    const titleMap: Record<LegalDocumentType, string> = {
      terms_and_conditions: 'Allgemeine Geschäftsbedingungen',
      privacy_policy: 'Datenschutzerklärung',
      data_processing_agreement: 'Auftragsverarbeitungsvertrag',
    };

    const title = `${titleMap[document.type]} – Version ${document.version}`;

    const publishedMeta = document.published_at
      ? ` (veröffentlicht am ${new Date(document.published_at).toLocaleString('de-DE', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          timeZone: 'Europe/Berlin',
        }).replace(',', ' -')} Uhr)`
      : '';

    // For admin preview PDFs we replace placeholders with example values
    let processedContent = document.content || '';

    if (document.type === 'data_processing_agreement') {
      // Default fallback values used for admin previews or when advisor data
      // is not available
      let advisorFirstName = consentMeta?.first_name ?? null;
      let advisorLastName = consentMeta?.last_name ?? null;
      let advisorEmail = consentMeta?.email ?? null;
      let advisorPhone = consentMeta?.phone ?? null;
      let advisorAddress: string | null = null;

      // For advisor-specific PDFs (with consent metadata), try to load the
      // full contact data from Supabase. If anything fails we gracefully
      // fall back to the static placeholders below.
      if (consentMeta?.user_id) {
        const contact = await this.getAdvisorContactData(consentMeta.user_id);

        advisorFirstName = contact.firstName || advisorFirstName;
        advisorLastName = contact.lastName || advisorLastName;
        advisorEmail = contact.email || advisorEmail;
        advisorPhone = contact.phone || advisorPhone;
        advisorAddress = contact.fullAddress || advisorAddress;
      }

      const effectiveFirstName = advisorFirstName || 'Max';
      const effectiveLastName = advisorLastName || 'Mustermann';
      const effectiveFullName = `${effectiveFirstName} ${effectiveLastName}`.trim();
      const effectiveEmail = advisorEmail || 'max.mustermann@email.de';
      const effectivePhone = advisorPhone || '+49 123 456789';
      const effectiveAddress =
        advisorAddress || 'Musterstraße 1, 12345 Berlin';

      const samples: Record<string, string> = {
        '{{advisor_first_name}}': effectiveFirstName,
        '{{advisor_last_name}}': effectiveLastName,
        '{{advisor_full_name}}': effectiveFullName,
        '{{advisor_email}}': effectiveEmail,
        '{{advisor_phone}}': effectivePhone,
        '{{advisor_address}}': effectiveAddress,
        // Static company placeholders for Digitale Neukunden GmbH
        '{{company_name}}': 'Digitale Neukunden GmbH',
        '{{company_address}}': 'Krönerstraße 44, Leipzig, 04318',
        '{{company_ceo}}': 'Martin Zenner',
        '{{current_date_long}}': '09. November 2025',
        // Legacy square-bracket placeholders used in some templates
        '[first_name]': effectiveFirstName,
        '[last_name]': effectiveLastName,
        '[email]': effectiveEmail,
        '[number]': effectivePhone,
        '[address]': effectiveAddress,
        '[company]': 'Digitale Neukunden GmbH',
        '[place]': '04318 Leipzig',
        '[date]': '21.03.2025',
      };

      Object.entries(samples).forEach(([placeholder, value]) => {
        const escaped = placeholder.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        processedContent = processedContent.replace(new RegExp(escaped, 'g'), value);
      });
    }

    // Append electronic signature information if consent metadata is provided
    if (consentMeta) {
      const formatGermanDateTime = (iso: string): string => {
        const date = new Date(iso);
        // Convert to German timezone (UTC+1 or UTC+2 during DST)
        const datePart = date.toLocaleDateString('de-DE', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          timeZone: 'Europe/Berlin',
        });
        const timePart = date.toLocaleTimeString('de-DE', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
          timeZone: 'Europe/Berlin',
        });
        return `${datePart} - ${timePart} Uhr`;
      };

      const fullNameParts: string[] = [];
      if (consentMeta.first_name) fullNameParts.push(consentMeta.first_name);
      if (consentMeta.last_name) fullNameParts.push(consentMeta.last_name);
      const fullName = fullNameParts.join(' ');

      const signatureBlock = `
        <hr style="margin-top:32px;margin-bottom:12px;" />
        <p style="font-size:12px;color:#555;">
          <strong>Elektronische Bestätigung des Nutzers</strong><br/>
          Zeitpunkt der Zustimmung: ${formatGermanDateTime(
            consentMeta.accepted_at,
          )}<br/>
          IP-Adresse: ${consentMeta.ip_address || 'unbekannt'}<br/>
          Dokumentversion: ${consentMeta.version}<br/>
          ${
            consentMeta.user_id
              ? `Benutzer-ID: ${consentMeta.user_id}<br/>`
              : ''
          }
          ${fullName ? `Name: ${fullName}<br/>` : ''}
        </p>
      `;
      processedContent = `${processedContent || ''}${signatureBlock}`;
    }

    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="UTF-8" />
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600&display=swap');
            body {
              font-family: 'Open Sans', Arial, sans-serif;
              margin: 40px;
              line-height: 1.6;
              color: #000;
            }
            .doc {
              padding: 20px;
            }
            .doc-title {
              font-size: 22px;
              font-weight: bold;
              text-align: center;
              margin-bottom: 24px;
            }
            .meta {
              font-size: 12px;
              color: #555;
              margin-bottom: 16px;
            }
            .content {
              text-align: justify;
              white-space: pre-wrap;
            }
          </style>
        </head>
        <body>
          <div class="doc">
            <div class="doc-title">${title}</div>
            <div class="meta">
              Version: ${document.version}${publishedMeta}
            </div>
            <div class="content">
              ${processedContent || '<p>Kein Inhalt vorhanden.</p>'}
            </div>
          </div>
        </body>
      </html>
    `;

    const browser = await this.launchBrowser();

    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 800 });
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

    const pdfBuffer = await page.pdf({
      format: 'A4',
      margin: {
        top: '40px',
        right: '40px',
        bottom: '40px',
        left: '40px',
      },
      printBackground: true,
      preferCSSPageSize: true,
    });

    await browser.close();

    const buffer = Buffer.from(pdfBuffer);

    // Only cache base document PDFs (without consent-specific metadata)
    if (!consentMeta) {
      try {
        await this.supabase
          .from('legal_documents')
          .update({ pdf_cache: buffer.toString('base64') })
          .eq('id', document.id);
      } catch (e) {
        // eslint-disable-next-line no-console
        console.warn('Failed to cache legal_document PDF', document.id, e);
      }
    }

    return buffer;
  }
}
