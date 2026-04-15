import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { CreateDemoCampaignDto, UpdateDemoCampaignDto } from './dto/demo-campaign.dto';
import * as fs from 'fs';
import * as path from 'path';

type LeadStatus = 'Scheduled' | 'Tracked' | 'Not Reached' | 'Unsuitable';

// Safety limit: prevent a single campaign/range request from generating tens of thousands
// of rows (which can hang the API and degrade the whole system).
const MAX_DEMO_LEADS_PER_RANGE = 1000;

// Admin-defined (in code) demo appointment quotas
// Scheduled – 55% | Follow-up (Tracked) – 20% | Not reached – 10% | Not qualified (Unsuitable) – 15%
const DEMO_STATUS_QUOTAS: Record<LeadStatus, number> = {
  Scheduled: 55,
  Tracked: 20,
  'Not Reached': 10,
  Unsuitable: 15,
};

const GERMAN_FIRST_NAMES = [
  'Thomas',
  'Michael',
  'Andreas',
  'Stefan',
  'Martin',
  'Christian',
  'Daniel',
  'Markus',
  'Sebastian',
  'Johannes',
  'Tobias',
  'Florian',
  'Matthias',
  'Alexander',
  'Patrick',
  'Julian',
  'Maximilian',
  'Simon',
  'Lukas',
  'Felix',
  'Jan',
  'Oliver',
  'Tim',
  'Nico',
  'Anna',
  'Laura',
  'Julia',
  'Sarah',
  'Lisa',
  'Katharina',
  'Miriam',
  'Sophie',
  'Marie',
  'Lena',
  'Nina',
  'Franziska',
  'Jasmin',
];

const GERMAN_LAST_NAMES = [
  'Müller',
  'Schmidt',
  'Schneider',
  'Fischer',
  'Weber',
  'Meyer',
  'Wagner',
  'Becker',
  'Hoffmann',
  'Schulz',
  'Koch',
  'Bauer',
  'Richter',
  'Klein',
  'Wolf',
  'Neumann',
  'Schwarz',
  'Zimmermann',
  'Braun',
  'Krüger',
  'Hartmann',
  'Lange',
  'Schmitt',
  'Schmitz',
  'Krause',
  'Lehmann',
  'Schröder',
  'Köhler',
  'König',
  'Fuchs',
  'Peters',
  'Lang',
  'Scholz',
  'Möller',
  'Weiß',
  'Jäger',
  'Vogel',
  'Schäfer',
];

const GERMAN_CITIES = [
  'Berlin',
  'Hamburg',
  'München',
  'Köln',
  'Frankfurt',
  'Stuttgart',
  'Düsseldorf',
  'Leipzig',
  'Dresden',
  'Nürnberg',
  'Hannover',
  'Bremen',
  'Essen',
  'Dortmund',
  'Mannheim',
  'Karlsruhe',
  'Freiburg',
  'Augsburg',
  'Wiesbaden',
  'Münster',
];

const B2B_COMPANY_DESCRIPTORS = [
  'GmbH',
  'AG',
  'KG',
  'OHG',
  'UG (haftungsbeschränkt)',
  'e.K.',
  'GmbH & Co. KG',
];

const B2B_DOMAIN_LEGAL_SLUGS = ['gmbh', 'ag', 'kg', 'ohg', 'ug', 'ek', 'gmbh-co-kg'] as const;

const B2B_INDUSTRIES = [
  'elektro',
  'technik',
  'beratung',
  'service',
  'consulting',
  'maschinenbau',
  'handwerk',
  'bau',
  'logistik',
  'it',
  'finanz',
  'versicherung',
  'immobilien',
  'solar',
  'pflege',
  'transport',
  'marketing',
  'handel',
  'metallbau',
  'sanitaer',
  'heizung',
  'reinigung',
];

const B2B_SERVICES = [
  'service',
  'beratung',
  'support',
  'vertrieb',
  'technik',
  'solutions',
  'digital',
  'partner',
];

@Injectable()
export class DemoCampaignsService {
  private readonly supabase: SupabaseClient;
  private readonly logger = new Logger(DemoCampaignsService.name);
  private readonly leadsRangeLocks = new Map<string, Promise<any[]>>();
  private dummyLeadsCache: any[] | null = null;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey = this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  private getDummyLeads(): any[] {
    if (this.dummyLeadsCache !== null) {
      return this.dummyLeadsCache;
    }

    try {
      const leadsPath = path.join(process.cwd(), 'src', 'data', 'dummy-leads.json');
      console.log('Loading dummy leads from:', leadsPath);
      
      if (fs.existsSync(leadsPath)) {
        const leadsData = fs.readFileSync(leadsPath, 'utf-8');
        const parsedLeads = JSON.parse(leadsData) as any[];
        this.dummyLeadsCache = parsedLeads;
        console.log(`✓ Loaded ${parsedLeads.length} dummy leads`);
        return parsedLeads;
      }
      
      console.error('✗ Dummy leads file not found at:', leadsPath);
      this.dummyLeadsCache = [];
      return [];
    } catch (error) {
      console.error('✗ Error loading dummy leads:', error);
      this.dummyLeadsCache = [];
      return [];
    }
  }

  private getRandomLeads(count: number): any[] {
    const dummyLeads = this.getDummyLeads();

    if (count <= 0 || dummyLeads.length === 0) {
      return [];
    }

    // We want to be able to generate ANY requested count, even if it is
    // greater than the number of dummy leads available, by reusing
    // / reshuffling the dummy data until we reach the desired size.
    const result: any[] = [];

    while (result.length < count) {
      const remaining = count - result.length;

      // Shuffle a fresh copy of the dummy leads on each pass
      const shuffled = [...dummyLeads].sort(() => 0.5 - Math.random());

      if (remaining >= shuffled.length) {
        // We still need at least a full batch: append all shuffled leads
        result.push(...shuffled);
      } else {
        // Only need part of this batch: append a slice and stop
        result.push(...shuffled.slice(0, remaining));
      }
    }

    return result;
  }

  async getAllDemoCampaigns() {
    const { data, error } = await this.supabase
      .from('demo_campaigns')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data;
  }

  async getDemoCampaign(id: string) {
    const { data, error } = await this.supabase
      .from('demo_campaigns')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw new NotFoundException('Demo campaign not found');
    return data;
  }

  async createDemoCampaign(dto: CreateDemoCampaignDto) {
    // Upload image to storage if provided
    let imageUrl = dto.ad_image;

    // Create campaign
    const { data: campaign, error: campaignError } = await this.supabase
      .from('demo_campaigns')
      .insert([
        {
          name: dto.name,
          type: dto.type,
          advisor_id: dto.advisor_id,
          ad_image: imageUrl,
          daily_budget: dto.daily_budget,
          // legacy field - keep but do not rely on it for the new logic
          number_of_leads: dto.number_of_leads ?? 0,
          cost_per_lead: dto.cost_per_lead,
          period: dto.period,
        },
      ])
      .select()
      .single();

    if (campaignError) throw campaignError;

    // Lazily seed leads on first access (range-aware). Still return the default-range leads here
    // so the UI has an immediate preview.
    const persistedLeads = await this.getCampaignLeads(campaign.id);

    return {
      campaign,
      leads: persistedLeads,
      message: `Successfully created campaign with ${persistedLeads.length} demo leads`,
    };
  }

  async updateDemoCampaign(id: string, dto: UpdateDemoCampaignDto) {
    const { data, error } = await this.supabase
      .from('demo_campaigns')
      .update(dto)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    // No global reseed anymore. Leads are adjusted per requested range in getCampaignLeads().
    return data;
  }

  async deleteDemoCampaign(id: string) {
    // Delete associated demo leads first (cascade should handle this, but being explicit)
    await this.supabase
      .from('demo_leads')
      .delete()
      .eq('campaign_id', id);

    const { error } = await this.supabase
      .from('demo_campaigns')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { message: 'Demo campaign and associated leads deleted successfully' };
  }

  private hashStringToSeed(value: string) {
    // FNV-1a 32-bit hash
    let h = 2166136261;
    for (let i = 0; i < value.length; i++) {
      h ^= value.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  private createSeededRng(seed: number) {
    // Simple LCG: deterministic pseudo-random numbers in [0, 1)
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 2 ** 32;
    };
  }

  private computeTargetStatusCounts(total: number, quotas: Record<LeadStatus, number>) {
    const entries = [
      { status: 'Scheduled' as const, pct: quotas.Scheduled },
      { status: 'Tracked' as const, pct: quotas.Tracked },
      { status: 'Not Reached' as const, pct: quotas['Not Reached'] },
      { status: 'Unsuitable' as const, pct: quotas.Unsuitable },
    ];

    const raw = entries.map((e) => ({
      ...e,
      exact: (total * e.pct) / 100,
    }));

    const floored = raw.map((e) => ({
      ...e,
      count: Math.floor(e.exact),
      frac: e.exact - Math.floor(e.exact),
    }));

    let used = floored.reduce((sum, e) => sum + e.count, 0);
    let remaining = Math.max(0, total - used);

    // Distribute remaining counts to the largest fractions
    floored.sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < floored.length && remaining > 0; i++) {
      floored[i].count += 1;
      remaining -= 1;
    }

    const counts: Record<LeadStatus, number> = {
      Scheduled: 0,
      Tracked: 0,
      'Not Reached': 0,
      Unsuitable: 0,
    };

    for (const e of floored) {
      counts[e.status] = e.count;
    }

    return counts;
  }

  private buildStatusPool(total: number, quotas: Record<LeadStatus, number>, rng?: () => number) {
    // Convert percentage quotas into an exact-length status array.
    // Ensures counts sum to `total` (no drift). Shuffle is deterministic if `rng` is provided.

    const counts = this.computeTargetStatusCounts(total, quotas);

    const pool: LeadStatus[] = [];
    for (let i = 0; i < counts.Scheduled; i++) pool.push('Scheduled');
    for (let i = 0; i < counts.Tracked; i++) pool.push('Tracked');
    for (let i = 0; i < counts['Not Reached']; i++) pool.push('Not Reached');
    for (let i = 0; i < counts.Unsuitable; i++) pool.push('Unsuitable');

    // If anything went off (e.g. total=0), normalize to exact length
    while (pool.length < total) pool.push('Scheduled');
    if (pool.length > total) pool.length = total;

    const rand = rng ?? Math.random;

    // Shuffle to avoid grouping
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    return pool;
  }

  private countStatusesFromDbRows(leads: Array<{ status?: string | null }>) {
    const counts: Record<LeadStatus, number> = {
      Scheduled: 0,
      Tracked: 0,
      'Not Reached': 0,
      Unsuitable: 0,
    };

    for (const lead of leads) {
      const s = String(lead?.status ?? '');
      if (s === 'Scheduled') counts.Scheduled += 1;
      else if (s === 'Tracked') counts.Tracked += 1;
      else if (s === 'Not Reached') counts['Not Reached'] += 1;
      else if (s === 'Unsuitable') counts.Unsuitable += 1;
    }

    return counts;
  }

  private async enforceQuotaStatusesIfNeeded(
    campaignId: string,
    leads: any[],
    desiredCount: number,
  ) {
    if (desiredCount <= 0) return leads;
    if (!Array.isArray(leads) || leads.length !== desiredCount) return leads;

    const currentCounts = this.countStatusesFromDbRows(leads);
    const targetCounts = this.computeTargetStatusCounts(desiredCount, DEMO_STATUS_QUOTAS);

    const matchesTarget =
      currentCounts.Scheduled === targetCounts.Scheduled &&
      currentCounts.Tracked === targetCounts.Tracked &&
      currentCounts['Not Reached'] === targetCounts['Not Reached'] &&
      currentCounts.Unsuitable === targetCounts.Unsuitable;

    if (matchesTarget) return leads;

    console.log(
      `Normalizing demo lead statuses for campaign ${campaignId} to match quota distribution (current=${JSON.stringify(
        currentCounts,
      )}, target=${JSON.stringify(targetCounts)})`,
    );

    // Deterministic shuffle so the assignment is stable per campaign.
    const rng = this.createSeededRng(
      this.hashStringToSeed(`${campaignId}-${desiredCount}-quota-statuses`),
    );
    const pool = this.buildStatusPool(desiredCount, DEMO_STATUS_QUOTAS, rng);

    const idsByStatus: Record<LeadStatus, string[]> = {
      Scheduled: [],
      Tracked: [],
      'Not Reached': [],
      Unsuitable: [],
    };

    for (let i = 0; i < leads.length; i++) {
      const id = String(leads[i]?.id ?? '');
      if (!id) continue;
      const status = pool[i] ?? 'Scheduled';
      idsByStatus[status].push(id);
    }

    // Bulk update per-status (4 queries max)
    for (const status of Object.keys(idsByStatus) as LeadStatus[]) {
      const ids = idsByStatus[status];
      if (!ids.length) continue;

      const { error } = await this.supabase
        .from('demo_leads')
        .update({ status })
        .in('id', ids);

      if (error) {
        console.error(`Error normalizing demo lead statuses for ${status}:`, error);
        throw error;
      }
    }

    // Return the same set (range-safe) with updated statuses.
    return leads.map((l, i) => ({ ...l, status: pool[i] ?? 'Scheduled' }));
  }

  private async enforceUniqueContactsIfNeeded(
    campaignId: string,
    pipelineType: string,
    leads: any[],
  ) {
    if (!Array.isArray(leads) || leads.length === 0) return leads;

    const normalizeEmail = (email: string) => String(email || '').trim().toLowerCase();
    const normalizePhone = (phone: string) => String(phone || '').replace(/\D/g, '');

    const sanitizeLocalPart = (value: string) => {
      return String(value || '')
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '.')
        .replace(/ä/g, 'ae')
        .replace(/ö/g, 'oe')
        .replace(/ü/g, 'ue')
        .replace(/ß/g, 'ss')
        .replace(/[^a-z0-9._-]/g, '')
        .replace(/\.+/g, '.')
        .replace(/^\./, '')
        .replace(/\.$/, '');
    };

    const buildFallbackEmail = (lead: any, i: number) => {
      const base = sanitizeLocalPart(
        [lead?.first_name, lead?.last_name].filter(Boolean).join('.') || `lead${i + 1}`,
      );
      return `${base || `lead${i + 1}`}@demo.local`;
    };

    // Determine customer type for this campaign (to avoid numeric email suffixes for B2B)
    let pipeline: any | null = null;

    const { data: pipelineExact } = await this.supabase
      .from('demo_types')
      .select('customer_type')
      .eq('name', pipelineType)
      .maybeSingle();

    pipeline = pipelineExact || null;

    if (!pipeline) {
      const { data: pipelineCaseInsensitive } = await this.supabase
        .from('demo_types')
        .select('customer_type')
        .ilike('name', pipelineType)
        .maybeSingle();
      pipeline = pipelineCaseInsensitive || null;
    }

    const customerType = String(pipeline?.customer_type || '')
      .trim()
      .toUpperCase();
    const isB2C = customerType === 'B2C';
    const isB2B = !isB2C;

    const slugifyDomainPart = (value: string) =>
      sanitizeLocalPart(String(value || ''))
        .replace(/[._]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-/, '')
        .replace(/-$/, '');

    const emailHasDigitsInLocal = (email: string) => {
      const e = normalizeEmail(email);
      if (!e.includes('@')) return true;
      const local = e.split('@')[0] || '';
      return /\d/.test(local);
    };

    const emailBadForB2B = (email: string) => {
      const e = normalizeEmail(email);
      if (!e) return true;
      if (!e.includes('@')) return true;
      if (!/\.(de|com)$/.test(e)) return true;
      if (e.endsWith('@demo.local')) return true;
      return emailHasDigitsInLocal(e);
    };

    const buildB2BEmail = (lead: any, i: number, attempt: number) => {
      const firstName = String(lead?.first_name || lead?.firstName || '').trim();
      const lastName = String(lead?.last_name || lead?.lastName || '').trim();

      const firstSlug = sanitizeLocalPart(firstName || 'kontakt');
      const lastSlug = slugifyDomainPart(lastName || 'firma');

      const rr = this.createSeededRng(
        this.hashStringToSeed(`${campaignId}-${String(lead?.id ?? i)}-${attempt}-b2b-dedupe`),
      );
      const pickR = <T,>(arr: T[]) => arr[Math.floor(rr() * arr.length)];

      const industrySlug = slugifyDomainPart(pickR(B2B_INDUSTRIES));
      const citySlug = slugifyDomainPart(pickR(GERMAN_CITIES));
      const serviceSlug = slugifyDomainPart(pickR(B2B_SERVICES));

      const tld = rr() < 0.9 ? 'de' : 'com';

      const nameMailboxOptions = [
        firstSlug,
        `${firstSlug}.${lastSlug}`,
        `${(firstSlug || 'x').slice(0, 1)}.${lastSlug}`,
      ].filter(Boolean);
      const nameMailbox = pickR(nameMailboxOptions);

      const schema = Math.floor(rr() * 12);

      if (schema === 0) return `${nameMailbox}@${lastSlug}-${citySlug}.${tld}`;
      if (schema === 1) return `${nameMailbox}@${lastSlug}-${serviceSlug}.${tld}`;
      if (schema === 2) return `${nameMailbox}@${lastSlug}-${industrySlug}.${tld}`;
      if (schema === 3) return `${nameMailbox}@${industrySlug}-${lastSlug}.${tld}`;
      if (schema === 4) return `info@${industrySlug}-${lastSlug}.${tld}`;
      if (schema === 5) return `info@${lastSlug}-${industrySlug}.${tld}`;
      if (schema === 6) return `kontakt@${industrySlug}-${lastSlug}.${tld}`;
      if (schema === 7) return `kontakt@${lastSlug}-${industrySlug}.${tld}`;
      if (schema === 8) return `buero@${industrySlug}-${lastSlug}.${tld}`;
      if (schema === 9) return `buero@${lastSlug}-${industrySlug}.${tld}`;
      if (schema === 10) return `${pickR(['info', 'kontakt', 'buero'])}@${industrySlug}-${citySlug}.${tld}`;
      return `buero@${lastSlug}.${tld}`;
    };

    const buildUniqueEmail = (email: string, i: number, attempt: number) => {
      const raw = normalizeEmail(email) || buildFallbackEmail({}, i);
      const [localRaw, domainRaw] = raw.includes('@') ? raw.split('@') : [raw, 'demo.local'];
      const baseLocal = sanitizeLocalPart(localRaw || `lead${i + 1}`).split('+')[0];
      const domain = (domainRaw || 'demo.local').trim().toLowerCase();
      // Only used for B2C / legacy fallback.
      return `${baseLocal || `lead${i + 1}`}.demo${i + 1}_${attempt}@${domain}`;
    };

    const buildFallbackMobile = (i: number) => {
      const suffix = String(1000000 + (i % 9000000)).padStart(7, '0');
      return `+49151${suffix}`;
    };

    const buildUniquePhone = (phone: string, i: number, attempt: number) => {
      const raw = String(phone || '').trim();
      const hasPlus = raw.startsWith('+');
      const digits = normalizePhone(raw) || normalizePhone(buildFallbackMobile(i));
      const suffix = String(((i + 1) * 37 + attempt) % 10000).padStart(4, '0');

      let newDigits = digits;
      if (newDigits.length >= 4) {
        newDigits = `${newDigits.slice(0, -4)}${suffix}`;
      } else {
        newDigits = `${newDigits}${suffix}`.padStart(8, '0');
      }

      return hasPlus ? `+${newDigits}` : `+${newDigits}`;
    };

    const rng = this.createSeededRng(this.hashStringToSeed(`${campaignId}-dedupe`));

    const usedEmails = new Set<string>();
    const usedPhones = new Set<string>();

    const updates: Array<{ id: string; email?: string; mobile_phone?: string }> = [];

    for (let i = 0; i < leads.length; i++) {
      const lead = leads[i];
      const id = String(lead?.id ?? '');
      if (!id) continue;

      let email = String(lead?.email || '').trim();
      let mobilePhone = String(lead?.mobile_phone || lead?.mobilePhone || '').trim();

      if (!email) email = buildFallbackEmail(lead, i);
      if (!mobilePhone) mobilePhone = buildFallbackMobile(i);

      // For B2B: remove the previous numeric suffixes by regenerating a clean business email.
      if (isB2B && emailBadForB2B(email)) {
        email = buildB2BEmail(lead, i, 0);
      }

      // Make unique (try a few times)
      for (let attempt = 0; attempt < 25; attempt++) {
        const emailKey = normalizeEmail(email);
        const phoneKey = normalizePhone(mobilePhone);

        const emailOk = !!emailKey && !usedEmails.has(emailKey);
        const phoneOk = !!phoneKey && !usedPhones.has(phoneKey);

        if (emailOk && phoneOk) {
          usedEmails.add(emailKey);
          usedPhones.add(phoneKey);
          break;
        }

        // Deterministic-ish attempts
        const extra = Math.floor(rng() * 1000);

        // B2B: regenerate without any digits in local-part.
        email = isB2B
          ? buildB2BEmail(lead, i, attempt + 1 + extra)
          : buildUniqueEmail(email, i, attempt + 1 + extra);

        mobilePhone = buildUniquePhone(mobilePhone, i, attempt + 1 + extra);
      }

      const originalEmail = String(lead?.email || '').trim();
      const originalPhone = String(lead?.mobile_phone || lead?.mobilePhone || '').trim();

      const changedEmail = normalizeEmail(email) !== normalizeEmail(originalEmail);
      const changedPhone = normalizePhone(mobilePhone) !== normalizePhone(originalPhone);

      if (changedEmail || changedPhone) {
        updates.push({
          id,
          email: changedEmail ? email : undefined,
          mobile_phone: changedPhone ? mobilePhone : undefined,
        });
      }
    }

    if (!updates.length) return leads;

    console.log(`Deduplicating ${updates.length} demo leads (email/mobile) for campaign ${campaignId}`);

    for (const u of updates) {
      const payload: any = {};
      if (u.email) payload.email = u.email;
      if (u.mobile_phone) payload.mobile_phone = u.mobile_phone;

      const { error } = await this.supabase.from('demo_leads').update(payload).eq('id', u.id);
      if (error) {
        console.error('Error deduplicating demo lead contact fields:', error);
        throw error;
      }
    }

    // Return the same (range-safe) list with updated contact fields.
    const updatesById = new Map<string, { email?: string; mobile_phone?: string }>();
    for (const u of updates) {
      updatesById.set(u.id, { email: u.email, mobile_phone: u.mobile_phone });
    }

    return leads.map((l: any) => {
      const id = String(l?.id ?? '');
      const u = updatesById.get(id);
      if (!u) return l;
      return {
        ...l,
        email: u.email ?? l.email,
        mobile_phone: u.mobile_phone ?? l.mobile_phone,
      };
    });
  }

  /**
   * Seed persistent demo leads for a campaign
   */
  private async seedDemoLeads(
    campaignId: string,
    count: number,
    period: string,
    pipelineType: string,
    range?: { start: Date; end: Date },
  ) {
    console.log(`Seeding ${count} persistent demo leads for campaign ${campaignId}`);

    // Get random leads from dummy data
    const randomLeads = this.getRandomLeads(count);

    // Fetch pipeline type to get answer_options + customer_type
    // (name matching can be case-sensitive depending on DB collation; make it robust)
    let pipeline: any | null = null;

    const { data: pipelineExact } = await this.supabase
      .from('demo_types')
      .select('*')
      .eq('name', pipelineType)
      .maybeSingle();

    pipeline = pipelineExact || null;

    if (!pipeline) {
      const { data: pipelineCaseInsensitive } = await this.supabase
        .from('demo_types')
        .select('*')
        .ilike('name', pipelineType)
        .maybeSingle();
      pipeline = pipelineCaseInsensitive || null;
    }

    const answerOptions = pipeline?.answer_options || [];
    const statuses = ['Scheduled', 'Tracked', 'Not Reached', 'Unsuitable'] as const;
    const periodInMonths = parseInt(period, 10) || 0;

    // Fixed quota-based status pool (defined in code). Deterministically shuffled per campaign.
    const statusPool = this.buildStatusPool(
      count,
      DEMO_STATUS_QUOTAS,
      this.createSeededRng(
        this.hashStringToSeed(`${campaignId}-${count}-${period}-${pipelineType}-seed`),
      ),
    );

    // For B2C campaigns, enforce "private" email domains.
    const customerType = String(pipeline?.customer_type || '')
      .trim()
      .toUpperCase();

    const isB2C = customerType === 'B2C';
    const isB2B = !isB2C;

    const privateEmailDomains = [
      'web.de',
      'gmail.com',
      'hotmail.com',
      'gmx.de',
      'outlook.com',
      'icloud.com',
      't-online.de',
      'freenet.de',
      'yahoo.com',
      'online.de',
      'mail.de',
    ];

    const sanitizeLocalPart = (value: string) => {
      // Keep it simple and email-safe: lower-case, convert spaces to dots,
      // replace German umlauts, and strip non [a-z0-9._-].
      return value
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '.')
        .replace(/ä/g, 'ae')
        .replace(/ö/g, 'oe')
        .replace(/ü/g, 'ue')
        .replace(/ß/g, 'ss')
        .replace(/[^a-z0-9._-]/g, '')
        .replace(/\.+/g, '.')
        .replace(/^\./, '')
        .replace(/\.$/, '');
    };

    const slugifyDomainPart = (value: string) =>
      sanitizeLocalPart(String(value || ''))
        .replace(/[._]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-/, '')
        .replace(/-$/, '');

    const buildPrivateEmail = (lead: any, index: number) => {
      const rawEmail = typeof lead?.email === 'string' ? lead.email : '';
      const baseLocal = rawEmail.includes('@') ? rawEmail.split('@')[0] : '';

      const fallbackLocal = [lead?.firstName, lead?.lastName]
        .filter(Boolean)
        .join('.')
        .trim();

      const local = sanitizeLocalPart(baseLocal || fallbackLocal || `lead${index + 1}`);
      const domain =
        privateEmailDomains[Math.floor(Math.random() * privateEmailDomains.length)];

      return `${local || `lead${index + 1}`}@${domain}`;
    };

    // Define seeding date range as full calendar months by default (consistent with statistics).
    // If a custom range is provided (filter), seed strictly inside that range.
    const now = new Date();
    const endDate = range?.end
      ? range.end
      : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999)); // last day of previous month (UTC)

    const startDate = range?.start
      ? range.start
      : new Date(
          Date.UTC(
            endDate.getUTCFullYear(),
            endDate.getUTCMonth() - (Math.max(periodInMonths, 1) - 1),
            1,
            0,
            0,
            0,
            0,
          ),
        );

    // Prevent duplicates inside a single demo campaign.
    // Requirement: same email/phone should not appear multiple times.
    const normalizeEmail = (email: string) => String(email || '').trim().toLowerCase();
    const normalizePhone = (phone: string) => String(phone || '').replace(/\D/g, '');

    const usedEmails = new Set<string>();
    const usedMobilePhones = new Set<string>();

    // If we're seeding additional leads (campaign update / missing leads),
    // make sure we don't generate duplicates vs leads already in this campaign.
    const { data: existingLeadsForUniq, error: existingLeadsForUniqError } = await this.supabase
      .from('demo_leads')
      .select('email, mobile_phone')
      .eq('campaign_id', campaignId);

    if (!existingLeadsForUniqError && Array.isArray(existingLeadsForUniq)) {
      for (const l of existingLeadsForUniq) {
        const ek = normalizeEmail(String((l as any)?.email ?? ''));
        const pk = normalizePhone(String((l as any)?.mobile_phone ?? ''));
        if (ek) usedEmails.add(ek);
        if (pk) usedMobilePhones.add(pk);
      }
    }

    const buildUniqueEmail = (email: string, index: number, attempt: number) => {
      const raw = normalizeEmail(email);
      const [localRaw, domainRaw] = raw.includes('@') ? raw.split('@') : [raw, 'example.com'];
      const baseLocal = sanitizeLocalPart(localRaw || `lead${index + 1}`).split('+')[0];
      const domain = (domainRaw || 'example.com').trim().toLowerCase();
      const suffix = `d${index + 1}${attempt ? `_${attempt}` : ''}`;
      // Avoid plus-aliasing for a more "business" looking demo email.
      return `${baseLocal || `lead${index + 1}`}.${suffix}@${domain}`;
    };

    const buildUniquePhone = (phone: string, index: number, attempt: number) => {
      const raw = String(phone || '').trim();
      const hasPlus = raw.startsWith('+');
      const digits = normalizePhone(raw);
      const suffix = String(((index + 1) * 37 + attempt) % 10000).padStart(4, '0');

      let newDigits = digits;
      if (newDigits.length >= 4) {
        newDigits = `${newDigits.slice(0, -4)}${suffix}`;
      } else {
        newDigits = `${newDigits}${suffix}`.padStart(8, '0');
      }

      return hasPlus ? `+${newDigits}` : newDigits;
    };

    const buildFallbackMobile = (index: number) => {
      // German-looking demo number
      const suffix = String(1000000 + (index % 9000000)).padStart(7, '0');
      return `+49151${suffix}`;
    };

    const identityRng = this.createSeededRng(
      this.hashStringToSeed(`${campaignId}-${count}-${period}-${pipelineType}-identity`),
    );
    const pick = <T,>(arr: T[]) => arr[Math.floor(identityRng() * arr.length)];

    // Prepare leads for insertion
    const leadsToInsert = randomLeads.map((lead, index) => {
      // Generate random date within campaign period (full months)
      const randomTime =
        startDate.getTime() +
        Math.random() * (endDate.getTime() - startDate.getTime());
      const createdAt = new Date(randomTime).toISOString();

      // Assign status from statusPool (quota-based, shuffled)
      const status = statusPool[index] || statuses[0];

      // Generate random answers for pipeline questions
      const questionAnswers: Record<string, string> = {};
      if (Array.isArray(answerOptions)) {
        answerOptions.forEach((questionObj: any) => {
          if (questionObj.question && Array.isArray(questionObj.answers) && questionObj.answers.length > 0) {
            const randomAnswer = questionObj.answers[Math.floor(Math.random() * questionObj.answers.length)];
            questionAnswers[questionObj.question] = randomAnswer;
          }
        });
      }

      // B2B: Use typical German names + company + business email domains (.de/.com).
      const firstName = isB2B ? pick(GERMAN_FIRST_NAMES) : lead.firstName;
      const lastName = isB2B ? pick(GERMAN_LAST_NAMES) : lead.lastName;

      const companyDescriptor = isB2B ? pick(B2B_COMPANY_DESCRIPTORS) : '';
      const companyIndustrySlug = isB2B ? slugifyDomainPart(pick(B2B_INDUSTRIES)) : '';
      const companyIndustryLabel = companyIndustrySlug
        ? (companyIndustrySlug === 'it'
            ? 'IT'
            : companyIndustrySlug.charAt(0).toUpperCase() + companyIndustrySlug.slice(1))
        : '';

      const companyName = isB2B
        ? `${lastName}${identityRng() < 0.4 && companyIndustryLabel ? ` ${companyIndustryLabel}` : ''} ${companyDescriptor}`
        : (lead.company || '');

      const firstSlug = sanitizeLocalPart(String(firstName || ''));
      const lastSlug = sanitizeLocalPart(String(lastName || ''));
      const nameLocalOptions = [
        firstSlug,
        lastSlug,
        `${firstSlug}.${lastSlug}`,
        `${(firstSlug || 'x').slice(0, 1)}.${lastSlug}`,
      ].filter(Boolean);
      const nameLocal = pick(nameLocalOptions);

      const companySlug = slugifyDomainPart(String(lastName || 'firma'));
      const citySlug = slugifyDomainPart(pick(GERMAN_CITIES));
      const serviceSlug = slugifyDomainPart(pick(B2B_SERVICES));
      const industrySlug = slugifyDomainPart(pick(B2B_INDUSTRIES));
      const legalSlug = pick([...B2B_DOMAIN_LEGAL_SLUGS]);
      const tld = identityRng() < 0.9 ? 'de' : 'com';

      const buildB2BEmail = (attempt = 0) => {
        // IMPORTANT: For B2B, do NOT generate numeric/random email suffixes.
        // Use realistic business patterns only, based on last name + industry + (sometimes) city.
        // Examples:
        // thomas@meier-elektro.de, info@elektro-meier.de, kontakt@meier-elektro.de, buero@elektro-berlin.de

        const rr = this.createSeededRng(
          this.hashStringToSeed(`${campaignId}-${index}-${attempt}-b2b-email`),
        );
        const pickR = <T,>(arr: T[]) => arr[Math.floor(rr() * arr.length)];

        const nameMailboxOptions = [
          firstSlug,
          `${firstSlug}.${lastSlug}`,
          `${(firstSlug || 'x').slice(0, 1)}.${lastSlug}`,
        ].filter(Boolean);
        const nameMailbox = pickR(nameMailboxOptions);

        const schema = Math.floor(rr() * 12);

        // name@company-city.de
        if (schema === 0) return `${nameMailbox}@${companySlug}-${citySlug}.${tld}`;
        // name@company-service.de
        if (schema === 1) return `${nameMailbox}@${companySlug}-${serviceSlug}.${tld}`;

        // name@company-industry.de (e.g. thomas@meier-elektro.de)
        if (schema === 2) return `${nameMailbox}@${companySlug}-${industrySlug}.${tld}`;
        // name@industry-company.de
        if (schema === 3) return `${nameMailbox}@${industrySlug}-${companySlug}.${tld}`;

        // info@industry-company.de
        if (schema === 4) return `info@${industrySlug}-${companySlug}.${tld}`;
        // info@company-industry.de
        if (schema === 5) return `info@${companySlug}-${industrySlug}.${tld}`;

        // kontakt@industry-company.de
        if (schema === 6) return `kontakt@${industrySlug}-${companySlug}.${tld}`;
        // kontakt@company-industry.de
        if (schema === 7) return `kontakt@${companySlug}-${industrySlug}.${tld}`;

        // buero@industry-company.de
        if (schema === 8) return `buero@${industrySlug}-${companySlug}.${tld}`;
        // buero@company-industry.de
        if (schema === 9) return `buero@${companySlug}-${industrySlug}.${tld}`;

        // sometimes use city-only domains (e.g. info@elektro-berlin.de)
        if (schema === 10) return `${pickR(['info', 'kontakt', 'buero'])}@${industrySlug}-${citySlug}.${tld}`;

        // buero@company.de
        return `buero@${companySlug}.${tld}`;
      };

      // Ensure unique email + mobile phone within this campaign
      let email = isB2C
        ? buildPrivateEmail(lead, index)
        : (isB2B ? buildB2BEmail(0) : String(lead.email || '').trim());

      let mobilePhone = String(lead.mobilePhone || '').trim();

      if (!mobilePhone) {
        mobilePhone = buildFallbackMobile(index);
      }

      for (let attempt = 0; attempt < 20; attempt++) {
        const emailKey = normalizeEmail(email);
        const mobileKey = normalizePhone(mobilePhone);

        const emailOk = !!emailKey && !usedEmails.has(emailKey);
        const mobileOk = !!mobileKey && !usedMobilePhones.has(mobileKey);

        if (emailOk && mobileOk) {
          usedEmails.add(emailKey);
          usedMobilePhones.add(mobileKey);
          break;
        }

        // If either collides, change both to be safe
        // B2B: regenerate a different business email (no numeric suffixes).
        email = isB2B ? buildB2BEmail(attempt + 1) : buildUniqueEmail(email, index, attempt + 1);
        mobilePhone = buildUniquePhone(mobilePhone, index, attempt + 1);
      }

      return {
        campaign_id: campaignId,
        first_name: firstName,
        last_name: lastName,
        email,
        mobile_phone: mobilePhone,
        office_phone: isB2C ? '' : lead.officePhone,
        company: isB2C ? '' : companyName,
        platform: lead.platform || 'fb',
        status: status,
        question_answers: questionAnswers,
        created_at: createdAt,
        is_demo: true,
      };
    });
    
    // Insert all leads at once
    const { data, error } = await this.supabase
      .from('demo_leads')
      .insert(leadsToInsert)
      .select();
    
    if (error) {
      console.error('Error seeding demo leads:', error);
      throw error;
    }
    
    console.log(`✓ Successfully seeded ${data?.length || 0} demo leads`);
    return data;
  }
  
  /**
   * Format database leads for frontend (snake_case to camelCase)
   */
  private formatLeadsForFrontend(leads: any[]): any[] {
    return leads.map(lead => ({
      id: lead.id,
      campaignId: lead.campaign_id,
      firstName: lead.first_name,
      lastName: lead.last_name,
      email: lead.email,
      mobilePhone: lead.mobile_phone,
      officePhone: lead.office_phone,
      company: lead.company,
      platform: lead.platform,
      status: lead.status,
      questionAnswers: lead.question_answers || {},
      createdAt: lead.created_at,
      updatedAt: lead.updated_at,
      isDemo: lead.is_demo,
    }));
  }
  
  /**
   * Update a specific demo lead
   */
  async updateDemoLead(leadId: string, updates: any) {
    // Build update object with only provided fields
    const updateData: any = {};
    
    if (updates.firstName !== undefined) updateData.first_name = updates.firstName;
    if (updates.lastName !== undefined) updateData.last_name = updates.lastName;
    if (updates.email !== undefined) updateData.email = updates.email;
    if (updates.mobilePhone !== undefined) updateData.mobile_phone = updates.mobilePhone;
    if (updates.officePhone !== undefined) updateData.office_phone = updates.officePhone;
    if (updates.company !== undefined) updateData.company = updates.company;
    if (updates.platform !== undefined) updateData.platform = updates.platform;
    if (updates.status !== undefined) updateData.status = updates.status;
    if (updates.questionAnswers !== undefined) updateData.question_answers = updates.questionAnswers;
    if (updates.campaignId !== undefined) updateData.campaign_id = updates.campaignId;
    
    // Add updated_at timestamp
    updateData.updated_at = new Date().toISOString();
    
    console.log('Updating demo lead:', leadId, 'with data:', updateData);
    
    const { data, error } = await this.supabase
      .from('demo_leads')
      .update(updateData)
      .eq('id', leadId)
      .select()
      .single();
    
    if (error) {
      console.error('Error updating demo lead:', error);
      throw error;
    }
    
    console.log('Demo lead updated successfully');
    return this.formatLeadsForFrontend([data])[0];
  }

  async uploadImage(file: Express.Multer.File): Promise<string> {
    const fileName = `${Date.now()}-${file.originalname}`;
    const filePath = `demos/${fileName}`;

    const { data, error } = await this.supabase.storage
      .from('demos')
      .upload(filePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (error) throw error;

    const { data: urlData } = this.supabase.storage
      .from('demos')
      .getPublicUrl(filePath);

    return urlData.publicUrl;
  }

  private parseDateYmdToUtc(dateStr: string | undefined, endOfDay: boolean) {
    if (!dateStr) return null;

    // Accept either YYYY-MM-DD or full ISO strings
    // If full ISO: Date can parse it directly.
    if (dateStr.includes('T')) {
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return null;
      return d;
    }

    const m = /^\d{4}-\d{2}-\d{2}$/.exec(dateStr);
    if (!m) return null;

    const [y, mo, da] = dateStr.split('-').map((v) => parseInt(v, 10));
    if (!y || !mo || !da) return null;

    return endOfDay
      ? new Date(Date.UTC(y, mo - 1, da, 23, 59, 59, 999))
      : new Date(Date.UTC(y, mo - 1, da, 0, 0, 0, 0));
  }

  private resolveRangeOrDefault(args: {
    periodInMonths: number;
    startDate?: string;
    endDate?: string;
  }) {
    const { periodInMonths, startDate, endDate } = args;

    const start = this.parseDateYmdToUtc(startDate, false);
    const end = this.parseDateYmdToUtc(endDate, true);

    if (start && end) {
      // Ensure order
      const s = start.getTime() <= end.getTime() ? start : end;
      const e = start.getTime() <= end.getTime() ? end : start;
      return { start: s, end: e };
    }

    // Default: full calendar months, ending with the LAST COMPLETED month.
    // Example (today = Jan 16, 2026 UTC, period = 3) => Oct 1, 2025 – Dec 31, 2025
    const now = new Date();
    const endMonthDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 0, 23, 59, 59, 999),
    );
    const startMonthDate = new Date(
      Date.UTC(
        endMonthDate.getUTCFullYear(),
        endMonthDate.getUTCMonth() - (Math.max(periodInMonths, 1) - 1),
        1,
        0,
        0,
        0,
        0,
      ),
    );

    return { start: startMonthDate, end: endMonthDate };
  }

  private computeDaysInclusiveUtc(start: Date, end: Date) {
    const ms = 24 * 60 * 60 * 1000;
    const diff = Math.floor((end.getTime() - start.getTime()) / ms) + 1;
    return Math.max(1, diff);
  }

  private computeDesiredLeadCount(args: {
    campaign: any;
    start: Date;
    end: Date;
  }) {
    const { campaign, start, end } = args;
    const days = this.computeDaysInclusiveUtc(start, end);

    const dailyBudget = Number((campaign as any)?.daily_budget ?? 0);
    const cpl = Number((campaign as any)?.cost_per_lead ?? 0);

    let desired = 0;

    // New budget-based logic
    if (dailyBudget > 0 && cpl > 0) {
      const totalCost = days * dailyBudget;
      desired = Math.max(0, Math.round(totalCost / cpl));
    } else {
      // Legacy fallback
      desired = Math.max(0, Number((campaign as any)?.number_of_leads ?? 0) || 0);
    }

    if (desired > MAX_DEMO_LEADS_PER_RANGE) {
      this.logger.warn(
        `Capping desired demo leads from ${desired} to ${MAX_DEMO_LEADS_PER_RANGE} for campaign=${String(
          (campaign as any)?.id ?? '',
        )} (days=${days}, dailyBudget=${dailyBudget}, cpl=${cpl})`,
      );
      desired = MAX_DEMO_LEADS_PER_RANGE;
    }

    return desired;
  }

  async getCampaignLeadsCount(
    id: string,
    range?: { startDate?: string; endDate?: string },
  ) {
    const campaign = await this.getDemoCampaign(id);
    const periodInMonths = parseInt(String(campaign.period ?? '0'), 10) || 0;

    const { start, end } = this.resolveRangeOrDefault({
      periodInMonths,
      startDate: range?.startDate,
      endDate: range?.endDate,
    });

    const { count, error } = await this.supabase
      .from('demo_leads')
      .select('id', { count: 'exact', head: true })
      .eq('campaign_id', id)
      .gte('created_at', start.toISOString())
      .lte('created_at', end.toISOString());

    if (error) throw error;

    return {
      count: typeof count === 'number' ? count : 0,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
    };
  }

  async getCampaignLeads(id: string, range?: { startDate?: string; endDate?: string }) {
    const lockKey = `${id}:${range?.startDate ?? ''}:${range?.endDate ?? ''}`;

    const existing = this.leadsRangeLocks.get(lockKey);
    if (existing) return await existing;

    const startedAt = Date.now();

    const p = this.getCampaignLeadsInternal(id, range)
      .then((res) => {
        const leadCount = Array.isArray(res) ? res.length : 0;
        this.logger.log(
          `getCampaignLeads OK campaign=${id} range=${range?.startDate ?? ''}-${
            range?.endDate ?? ''
          } leads=${leadCount} durationMs=${Date.now() - startedAt}`,
        );
        return res;
      })
      .catch((err: any) => {
        this.logger.error(
          `getCampaignLeads ERROR campaign=${id} range=${range?.startDate ?? ''}-${
            range?.endDate ?? ''
          } durationMs=${Date.now() - startedAt}: ${err?.message ?? err}`,
          err?.stack,
        );
        throw err;
      })
      .finally(() => {
        this.leadsRangeLocks.delete(lockKey);
      });

    this.leadsRangeLocks.set(lockKey, p);
    return await p;
  }

  private async getCampaignLeadsInternal(id: string, range?: { startDate?: string; endDate?: string }) {
    console.log(`Getting persistent leads for campaign: ${id}`);

    const campaign = await this.getDemoCampaign(id);
    const periodInMonths = parseInt(String(campaign.period ?? '0'), 10) || 0;

    const { start, end } = this.resolveRangeOrDefault({
      periodInMonths,
      startDate: range?.startDate,
      endDate: range?.endDate,
    });

    const desiredCount = this.computeDesiredLeadCount({ campaign, start, end });

    // Fetch leads within the requested range only
    const { data: persistedLeads, error: leadsError } = await this.supabase
      .from('demo_leads')
      .select('*')
      .eq('campaign_id', id)
      .gte('created_at', start.toISOString())
      .lte('created_at', end.toISOString())
      .order('created_at', { ascending: false });

    if (leadsError) {
      console.error('Error fetching persisted leads:', leadsError);
      throw leadsError;
    }

    let leadsInRange = persistedLeads || [];

    // Ensure we have exactly the desired lead count for this range (budget-based logic)
    if (desiredCount > 0 && leadsInRange.length < desiredCount) {
      const missing = desiredCount - leadsInRange.length;
      console.log(
        `Seeding ${missing} additional demo leads to reach desired count of ${desiredCount} in range for campaign ${id}`,
      );

      await this.seedDemoLeads(id, missing, campaign.period, campaign.type, { start, end });

      const { data: refreshed, error: refreshedError } = await this.supabase
        .from('demo_leads')
        .select('*')
        .eq('campaign_id', id)
        .gte('created_at', start.toISOString())
        .lte('created_at', end.toISOString())
        .order('created_at', { ascending: false });

      if (refreshedError) {
        console.error('Error fetching refreshed leads after seeding:', refreshedError);
        throw refreshedError;
      }

      leadsInRange = refreshed || [];
    }

    if (desiredCount >= 0 && leadsInRange.length > desiredCount) {
      const toDeleteIds = leadsInRange.slice(desiredCount).map((l: any) => l.id);
      if (toDeleteIds.length > 0) {
        const { error: trimError } = await this.supabase
          .from('demo_leads')
          .delete()
          .in('id', toDeleteIds);

        if (trimError) {
          console.error('Error trimming excess demo leads:', trimError);
          throw trimError;
        }

        leadsInRange = leadsInRange.slice(0, desiredCount);
      }
    }

    // Ensure the statuses always follow the admin-defined quota distribution (for this range set).
    leadsInRange = await this.enforceQuotaStatusesIfNeeded(id, leadsInRange, desiredCount);

    // Ensure no duplicate email/mobile inside the campaign.
    leadsInRange = await this.enforceUniqueContactsIfNeeded(id, campaign.type, leadsInRange);

    console.log(`Returning ${leadsInRange.length} persistent leads (desired=${desiredCount})`);

    return this.formatLeadsForFrontend(leadsInRange);
  }

  async getCampaignStatistics(id: string, range?: { startDate?: string; endDate?: string }) {
    console.log(`Getting statistics for campaign: ${id}`);

    // Get campaign details
    const campaign = await this.getDemoCampaign(id);
    console.log(`Campaign found: ${campaign.name}`);

    // Period is stored as number of months (string in DB)
    const periodInMonths = parseInt(campaign.period, 10) || 0;

    // Resolve date range (custom or default)
    const { start: startRangeDate, end: endRangeDate } = this.resolveRangeOrDefault({
      periodInMonths,
      startDate: range?.startDate,
      endDate: range?.endDate,
    });

    const leadsInRange = await this.getCampaignLeads(id, {
      startDate: range?.startDate,
      endDate: range?.endDate,
    });

    const rangeDays = this.computeDaysInclusiveUtc(startRangeDate, endRangeDate);
    const dailyBudget = Number((campaign as any)?.daily_budget ?? 0);
    const totalCost = rangeDays * (Number.isFinite(dailyBudget) ? dailyBudget : 0);

    if (periodInMonths <= 0) {
      return {
        campaign: {
          id: campaign.id,
          name: campaign.name,
          period: campaign.period,
          costPerLead: campaign.cost_per_lead,
          dailyBudget: dailyBudget,
          totalBudget: totalCost,
        },
        monthlyStats: [],
        totalStats: {
          totalLeads: leadsInRange.length,
          scheduled: leadsInRange.filter((l) => l.status === 'Scheduled').length,
          tracked: leadsInRange.filter((l) => l.status === 'Tracked').length,
          notReached: leadsInRange.filter((l) => l.status === 'Not Reached').length,
          unsuitable: leadsInRange.filter((l) => l.status === 'Unsuitable').length,
        },
        dateRange: {
          startDate: startRangeDate.toISOString(),
          endDate: endRangeDate.toISOString(),
        },
      };
    }

    console.log(`Using ${leadsInRange.length} leads for statistics`);
    console.log(
      `Calculating stats from ${startRangeDate.toISOString()} to ${endRangeDate.toISOString()}`,
    );

    // Build month buckets between startRangeDate and endRangeDate (inclusive)
    const monthlyStats: Array<{
      month: string;
      total: number;
      Scheduled: number;
      Tracked: number;
      'Not Reached': number;
      Unsuitable: number;
    }> = [];

    const cursor = new Date(
      Date.UTC(startRangeDate.getUTCFullYear(), startRangeDate.getUTCMonth(), 1, 0, 0, 0, 0),
    );

    while (cursor <= endRangeDate) {
      const monthStartFull = new Date(
        Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), 1, 0, 0, 0, 0),
      );
      const monthEndFull = new Date(
        Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 0, 23, 59, 59, 999),
      );

      const monthStart = monthStartFull < startRangeDate ? startRangeDate : monthStartFull;
      const monthEnd = monthEndFull > endRangeDate ? endRangeDate : monthEndFull;

      const monthName = monthStartFull.toLocaleString('en-US', {
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC',
      });

    const monthLeads = leadsInRange.filter((lead) => {
        const leadDate = new Date(lead.createdAt);
        return leadDate >= monthStart && leadDate <= monthEnd;
      });

      const statusCounts = {
        Scheduled: monthLeads.filter((l) => l.status === 'Scheduled').length,
        Tracked: monthLeads.filter((l) => l.status === 'Tracked').length,
        'Not Reached': monthLeads.filter((l) => l.status === 'Not Reached').length,
        Unsuitable: monthLeads.filter((l) => l.status === 'Unsuitable').length,
      };

      monthlyStats.push({
        month: monthName,
        total: monthLeads.length,
        ...statusCounts,
      });

      cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }

    // Calculate overall statistics (for the same date range used in monthlyStats)
    const totalStats = {
      totalLeads: leadsInRange.length,
      scheduled: leadsInRange.filter((l) => l.status === 'Scheduled').length,
      tracked: leadsInRange.filter((l) => l.status === 'Tracked').length,
      notReached: leadsInRange.filter((l) => l.status === 'Not Reached').length,
      unsuitable: leadsInRange.filter((l) => l.status === 'Unsuitable').length,
    };
    
    console.log(`Statistics calculated successfully:`, {
      totalLeads: totalStats.totalLeads,
      months: monthlyStats.length,
    });
    
    return {
      campaign: {
        id: campaign.id,
        name: campaign.name,
        period: campaign.period,
        costPerLead: campaign.cost_per_lead,
        dailyBudget: dailyBudget,
        totalBudget: totalCost,
      },
      monthlyStats,
      totalStats,
      dateRange: {
        startDate: startRangeDate.toISOString(),
        endDate: endRangeDate.toISOString(),
      },
    };
  }
}
