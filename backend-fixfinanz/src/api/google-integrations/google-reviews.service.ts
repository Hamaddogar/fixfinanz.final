import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import axios from 'axios';
import { google } from 'googleapis';
import * as puppeteer from 'puppeteer';
import chromium = require('@sparticuz/chromium');
import { GoogleIntegrationsService } from './google-integrations.service';

function toStars(r: any): number {
  const v = r?.starRating;
  if (typeof v === 'number') return Math.max(1, Math.min(5, v));
  const s = String(v || '').toUpperCase();
  const map: Record<string, number> = {
    ONE: 1,
    TWO: 2,
    THREE: 3,
    FOUR: 4,
    FIVE: 5,
  };
  return map[s] || 5;
}

@Injectable()
export class GoogleReviewsService {
  private readonly logger = new Logger(GoogleReviewsService.name);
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

  private async getLinkedLocation(userId: string): Promise<{ locationName: string; placeId: string | null }> {
    // Select all columns so this query works both before and after the
    // place_id column migration has been applied (avoids "column does not exist" errors).
    const { data, error } = await this.supabase
      .from('google_business_location_links')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(
        `Failed to load linked office: ${error.message}`,
      );
    }

    const locationName = data?.location_name;
    if (!locationName) {
      throw new BadRequestException('No Google office linked yet');
    }

    return { locationName, placeId: (data as any)?.place_id ?? null };
  }

  private async fetchFromReviewsApi(accessToken: string, url: string, locationName: string): Promise<any[] | null> {
    try {
      const allReviews: any[] = [];
      let pageToken: string | undefined;
      do {
        const params: Record<string, any> = { pageSize: 50 };
        if (pageToken) params.pageToken = pageToken;
        const resp = await axios.get(url, {
          headers: { Authorization: `Bearer ${accessToken}` },
          params,
        });
        allReviews.push(...(resp.data?.reviews ?? []));
        pageToken = resp.data?.nextPageToken;
      } while (pageToken);
      this.logger.log(`[fetchGoogleReviews] API ${url} returned ${allReviews.length} reviews`);
      return allReviews;
    } catch (e: any) {
      const status = e?.response?.status;
      const reason = e?.response?.data?.error?.details?.find?.((d: any) => d.reason)?.reason
        ?? e?.response?.data?.error?.status;
      const message = e?.response?.data?.error?.message || e?.message;
      this.logger.warn(`[fetchGoogleReviews] API ${url} failed [${status}] reason=${reason}: ${message}`);
      if (status === 401) throw new InternalServerErrorException(`Google auth error [401]: ${message}`);
      if (status >= 500) throw new InternalServerErrorException(`Google server error [${status}]: ${message}`);
      return null; // 403/404 → caller should try next strategy
    }
  }

  private async fetchGoogleReviews(userId: string) {
    const { locationName } = await this.getLinkedLocation(userId);
    const accessToken = await this.integrations.getAccessToken(userId);

    // Strategy 1: mybusiness.googleapis.com/v4 (legacy)
    this.logger.log(`[fetchGoogleReviews] trying v4 API for ${locationName}`);
    const v4Reviews = await this.fetchFromReviewsApi(
      accessToken,
      `https://mybusiness.googleapis.com/v4/${locationName}/reviews`,
      locationName,
    );
    if (v4Reviews !== null) return { locationName, reviews: v4Reviews };

    // Strategy 2: mybusinessreviews.googleapis.com/v1 — try both full path and id-only
    const locationId = locationName.split('/locations/')[1];
    if (locationId) {
      // 2a: full resource name (accounts/.../locations/...)
      this.logger.log(`[fetchGoogleReviews] trying mybusinessreviews v1 API (full path) for ${locationName}`);
      const v1FullReviews = await this.fetchFromReviewsApi(
        accessToken,
        `https://mybusinessreviews.googleapis.com/v1/${locationName}/reviews`,
        locationName,
      );
      if (v1FullReviews !== null) return { locationName, reviews: v1FullReviews };

      // 2b: location id only
      this.logger.log(`[fetchGoogleReviews] trying mybusinessreviews v1 API (id-only) for locations/${locationId}`);
      const v1IdReviews = await this.fetchFromReviewsApi(
        accessToken,
        `https://mybusinessreviews.googleapis.com/v1/locations/${locationId}/reviews`,
        locationName,
      );
      if (v1IdReviews !== null) return { locationName, reviews: v1IdReviews };
    }

    // Strategy 3: Scrape Google Maps
    this.logger.log(`[fetchGoogleReviews] both APIs failed — falling back to scraper`);
    const { placeId: storedPlaceId } = await this.getLinkedLocation(userId);
    return this.fetchReviewsViaScraper(userId, locationName, storedPlaceId);
  }

  /** Launch Puppeteer using @sparticuz/chromium on Linux servers, bundled Chrome locally. */
  private async launchBrowser(): Promise<puppeteer.Browser> {
    const sharedArgs = [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
      '--disable-extensions',
      '--mute-audio',
      '--no-zygote',
      '--disable-blink-features=AutomationControlled',
    ];

    if (process.platform === 'linux') {
      const executablePath = await chromium.executablePath();
      return puppeteer.launch({
        args: [...chromium.args, ...sharedArgs],
        defaultViewport: { width: 1280, height: 800 },
        executablePath,
        headless: true,
      });
    }

    return puppeteer.launch({
      headless: true,
      args: sharedArgs,
      defaultViewport: { width: 1280, height: 800 },
    });
  }

  /**
   * Scrape all Google Maps reviews for a given placeId using Puppeteer.
   *
   * Flow:
   *  1. Open place URL.
   *  2. Dismiss GDPR consent screen if present, then re-navigate to the place URL
   *     so we always start from a clean Maps SPA state.
   *  3. Wait for the tab bar to render, click the Reviews tab (data-tab-index="1").
   *  4. Wait for the first review card, then scroll to load all reviews.
   *  5. Expand truncated reviews and extract data.
   */
  private async scrapeGoogleMapsReviews(placeId: string): Promise<any[]> {
    const url = `https://www.google.com/maps/place/?q=place_id:${placeId}`;
    this.logger.log(`[scrapeGoogleMapsReviews] opening ${url}`);

    const browser = await this.launchBrowser();
    const page = await browser.newPage();

    try {
      // ── Bot-detection evasion ────────────────────────────────────────────
      await page.evaluateOnNewDocument(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        (window as any).chrome = { runtime: {} };
        Object.defineProperty(navigator, 'languages', { get: () => ['de-DE', 'de', 'en-US', 'en'] });
        Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3] });
      });

      await page.setUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
      );
      await page.setExtraHTTPHeaders({ 'Accept-Language': 'de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7' });

      // Pre-set Google consent cookies to bypass the GDPR consent page entirely.
      // SOCS = Google's current consent signal; CONSENT = legacy fallback.
      await page.setCookie(
        { name: 'SOCS', value: 'CAESEwgDEgkxNzEzMDk4NjQaAmRlIAEaBgiAo5u2Bg', domain: '.google.com', path: '/', secure: true, sameSite: 'None' },
        { name: 'CONSENT', value: 'YES+1', domain: '.google.com', path: '/' },
      );

      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await new Promise((r) => setTimeout(r, 2_000));

      // ── Fallback: dismiss GDPR consent screen if cookie bypass didn't work ──
      const consentSelectors = [
        'button[aria-label*="Accept all"]',
        'button[aria-label*="Alle akzeptieren"]',
        'button[aria-label*="Tout accepter"]',
        'form[action*="consent"] button:last-of-type',
        '#L2AGLb',
      ];
      for (const sel of consentSelectors) {
        const btn = await page.$(sel);
        if (btn) {
          this.logger.log(`[scrapeGoogleMapsReviews] consent fallback: clicking "${sel}"`);
          try {
            await Promise.all([
              page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15_000 }),
              btn.click(),
            ]);
          } catch {
            await new Promise((r) => setTimeout(r, 2_000));
          }
          // Navigate back to the place URL after consent redirect.
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
          await new Promise((r) => setTimeout(r, 2_000));
          break;
        }
      }

      this.logger.log(`[scrapeGoogleMapsReviews] page loaded — "${await page.title()}"`);

      // Wait for place panel
      try {
        await page.waitForSelector('[role="main"] h1', { timeout: 12_000 });
        this.logger.log('[scrapeGoogleMapsReviews] place panel rendered');
      } catch {
        this.logger.warn('[scrapeGoogleMapsReviews] place panel h1 not found, continuing anyway');
      }

      // ── Navigate to reviews panel ──────────────────────────────────────────
      // Navigate directly to the sorted-reviews URL. This is the most reliable
      // approach and works regardless of whether the tab bar renders.
      // The `pb=` parameter encodes: sorted by relevance (pb=!4m5!3m4!1sChIJ...!8m2!3d...!4d...)
      // but the simplest stable form is just the place URL with the reviews sort query.
      const reviewsUrl = `https://www.google.com/maps/place/?q=place_id:${placeId}&sort=qualityScore`;
      await page.goto(reviewsUrl, { waitUntil: 'domcontentloaded', timeout: 30_000 });
      await new Promise((r) => setTimeout(r, 2_500));

      // Log the current URL and title for diagnostics
      this.logger.log(`[scrapeGoogleMapsReviews] reviews URL loaded — "${await page.title()}" @ ${page.url()}`);

      // If reviews panel didn't open via the URL param, try clicking into it.
      let navClicked = false;
      const firstReviewCard = await page.$('.jftiEf, [data-review-id]');
      if (firstReviewCard) {
        navClicked = true;
        this.logger.log('[scrapeGoogleMapsReviews] reviews panel already open after URL navigation');
      }

      // 1. lyplG: the review-count/star block that opens the reviews panel
      if (!navClicked) {
        // The .lyplG div (jslog 151371) is the clickable review-count area.
        // Use evaluate to dispatch a native click on it to trigger jsaction routing.
        const clicked = await page.evaluate(() => {
          const el = document.querySelector<HTMLElement>('.lyplG');
          if (el) { el.click(); return true; }
          return false;
        });
        if (clicked) {
          navClicked = true;
          this.logger.log('[scrapeGoogleMapsReviews] navigated to reviews via .lyplG jsaction click');
          await new Promise((r) => setTimeout(r, 2_000));
        }
      }

      // 2. Tab by data-tab-index="1"
      if (!navClicked) {
        const tabByIndex = await page.$('[data-tab-index="1"]');
        if (tabByIndex) {
          await tabByIndex.click();
          navClicked = true;
          this.logger.log('[scrapeGoogleMapsReviews] navigated to reviews via data-tab-index');
          await new Promise((r) => setTimeout(r, 2_000));
        }
      }

      // 3. Text match on tab/button labels (plural forms only, exclude action verbs)
      if (!navClicked) {
        const reviewKeywords = ['rezensionen', 'reviews', 'avis', 'recensioni', 'reseñas'];
        const excludePhrases = ['schreiben', 'write', 'écrire', 'scrivi', 'escribir', 'hinzufügen', 'add'];
        const handles = await page.$$('button, [role="tab"], [role="menuitem"], a');
        for (const h of handles) {
          const txt = await h.evaluate((el) =>
            (el.textContent || el.getAttribute('aria-label') || '').toLowerCase().trim(),
          );
          const isExcluded = excludePhrases.some((ex) => txt.includes(ex));
          if (!isExcluded && reviewKeywords.some((kw) => txt.includes(kw))) {
            await h.click();
            navClicked = true;
            this.logger.log(`[scrapeGoogleMapsReviews] navigated to reviews via text-match: "${txt}"`);
            await new Promise((r) => setTimeout(r, 2_000));
            break;
          }
        }
      }

      if (!navClicked) {
        this.logger.warn('[scrapeGoogleMapsReviews] could not find any navigation element for reviews');
      }

      // Wait for reviews panel — actual review cards, not the write-review button
      this.logger.log('[scrapeGoogleMapsReviews] waiting for reviews panel to load...');
      const reviewPanelSelectors = [
        '.jftiEf',
        '[data-review-id]',
        '.section-review',
        '.gws-localreviews__google-review',
      ];
      let reviewSelectorFound = 'none';
      for (const sel of reviewPanelSelectors) {
        try {
          await page.waitForSelector(sel, { timeout: 10_000 });
          reviewSelectorFound = sel;
          this.logger.log(`[scrapeGoogleMapsReviews] reviews panel appeared via: ${sel}`);
          break;
        } catch { /* try next */ }
      }

      if (reviewSelectorFound === 'none') {
        // Dump DOM snapshot to diagnose what's actually rendered
        const snap = await page.evaluate(() =>
          (document.querySelector('[role="main"]') || document.body).innerHTML.slice(0, 8000),
        );
        this.logger.warn(`[scrapeGoogleMapsReviews] no review panel found. DOM: ${snap}`);
      }

      // ── Scroll to load all reviews ─────────────────────────────────────────
      const REVIEW_SEL_QUERY = '.jftiEf, [data-review-id], .section-review, .gws-localreviews__google-review';
      const scrollableSelectors = [
        '.m6QErb.DxyBCb.kA9KIf.dS8AEf.XiKgde',
        '.m6QErb[data-auto-scroll]',
        '.m6QErb',
      ];
      let lastCount = 0;
      let staleStreak = 0;

      for (let pass = 0; pass < 15; pass++) {
        await page.evaluate((sels: string[]) => {
          for (const s of sels) {
            const el = document.querySelector(s);
            if (el) { el.scrollTop = el.scrollHeight; return; }
          }
          window.scrollBy(0, window.innerHeight);
        }, scrollableSelectors);

        await new Promise((r) => setTimeout(r, 1_200));

        const count = await page.evaluate(
          (sel: string) => document.querySelectorAll(sel).length,
          REVIEW_SEL_QUERY,
        );
        this.logger.debug(`[scrapeGoogleMapsReviews] scroll ${pass + 1}: ${count} cards`);

        if (count === lastCount) {
          staleStreak++;
          if (staleStreak >= 2) break;
        } else {
          staleStreak = 0;
        }
        lastCount = count;
      }

      // ── Expand truncated reviews ───────────────────────────────────────────
      await page.evaluate(() => {
        document.querySelectorAll<HTMLElement>('.w8nwRe.kyuRq, button.w8nwRe').forEach((btn) => {
          try { btn.click(); } catch { /* ignore */ }
        });
      });
      await new Promise((r) => setTimeout(r, 500));

      // ── Extract review data ────────────────────────────────────────────────
      const scraped = await page.evaluate((pid: string) => {
        const cardSelectors = ['.jftiEf', '[data-review-id]', '.section-review', '.gws-localreviews__google-review'];
        let cards: Element[] = [];
        for (const sel of cardSelectors) {
          cards = Array.from(document.querySelectorAll(sel));
          if (cards.length > 0) break;
        }

        return cards.map((el, idx) => {
          // Reviewer name
          const name =
            el.querySelector('.d4r55')?.textContent?.trim() ||
            el.querySelector('.NMm5M .d4r55')?.textContent?.trim() ||
            el.querySelector('.section-review-title')?.textContent?.trim() ||
            null;

          // Star rating — encoded in aria-label: "5 stars" / "5 Sterne"
          const ratingEl =
            el.querySelector('span[role="img"][aria-label]') ||
            el.querySelector('.kvMYJc[aria-label]') ||
            el.querySelector('[aria-label*="star"], [aria-label*="Stern"]');
          const ratingLabel = ratingEl?.getAttribute('aria-label') ?? '';
          const ratingMatch = ratingLabel.match(/(\d)/);
          const rating = ratingMatch ? parseInt(ratingMatch[1], 10) : null;

          // Review text
          const comment =
            el.querySelector('.wiI7pd')?.textContent?.trim() ||
            el.querySelector('.MyEned span')?.textContent?.trim() ||
            el.querySelector('.section-review-text')?.textContent?.trim() ||
            null;

          // Date
          const dateEl = el.querySelector('.rsqaWe, [data-iso-date]');
          const isoDateAttr = (dateEl as HTMLElement | null)?.dataset?.isoDate ?? null;
          // 2. aria-label on the date element may contain the full localised date string
          const dateAriaLabel = (dateEl as HTMLElement | null)?.getAttribute('aria-label') ?? null;
          // 3. Relative text fallback
          const relativeDate = dateEl?.textContent?.trim() ?? null;

          // Reviewer photo
          const photoUrl =
            (el.querySelector('.NBa7we') as HTMLImageElement | null)?.src || null;

          return {
            reviewId: `${pid}_${idx}`,
            name: `${pid}_${idx}`,
            starRating: rating,
            comment,
            reviewer: { displayName: name, profilePhotoUrl: photoUrl },
            isoDateAttr,
            dateAriaLabel,
            relativeDate,
            createTime: null as string | null,
          };
        });
      }, placeId);

      // Resolve createTime from the most precise source available.
      const now = Date.now();
      for (const r of scraped) {
        // 1. data-iso-date — exact calendar date ("2024-11-03")
        if (r.isoDateAttr && /^\d{4}-\d{2}-\d{2}/.test(r.isoDateAttr)) {
          r.createTime = new Date(r.isoDateAttr).toISOString();
          continue;
        }

        // 2. aria-label may contain a full date string Google renders locally
        if (r.dateAriaLabel) {
          const parsed = Date.parse(r.dateAriaLabel);
          if (!isNaN(parsed)) { r.createTime = new Date(parsed).toISOString(); continue; }
        }

        // 3. Relative text — handle English AND German
        if (!r.relativeDate) continue;
        const d = r.relativeDate.toLowerCase();
        const n = parseInt(d.match(/\d+/)?.[0] ?? '1', 10);
        let ms = 0;
        // English: hour/day/week/month/year
        // German:  stunde/tag/woche/monat/jahr  (singular forms: einer/einem/einem/einem/einem)
        if (d.includes('hour')  || d.includes('stunde'))  ms = n * 3_600_000;
        else if (d.includes('day')   || d.includes('tag'))     ms = n * 86_400_000;
        else if (d.includes('week')  || d.includes('woche'))   ms = n * 7 * 86_400_000;
        else if (d.includes('month') || d.includes('monat'))   ms = n * 30 * 86_400_000;
        else if (d.includes('year')  || d.includes('jahr'))    ms = n * 365 * 86_400_000;
        if (ms) r.createTime = new Date(now - ms).toISOString();
      }

      this.logger.log(
        `[scrapeGoogleMapsReviews] scraped ${scraped.length} reviews for placeId=${placeId}`,
      );
      return scraped;
    } finally {
      await browser.close();
    }
  }

  private async fetchReviewsViaScraper(
    userId: string,
    locationName: string,
    storedPlaceId: string | null,
  ) {
    let placeId = storedPlaceId;

    if (!placeId) {
      // place_id not stored yet (legacy link) — resolve once via API and persist it.
      this.logger.log(`[fetchReviewsViaScraper] place_id not cached, resolving via API for ${locationName}`);

      const auth = await this.integrations.getAuthorizedClient(userId);
      const bi = google.mybusinessbusinessinformation({ version: 'v1', auth });

      const parts = locationName.split('/');
      const locIdx = parts.indexOf('locations');
      const biName =
        locIdx >= 0 && parts[locIdx + 1]
          ? `locations/${parts[locIdx + 1]}`
          : locationName;

      try {
        const locResp = await bi.locations.get({ name: biName, readMask: 'metadata' } as any);
        placeId = (locResp.data as any)?.metadata?.placeId;
        if (!placeId) throw new Error('placeId missing from metadata');
      } catch (e: any) {
        throw new InternalServerErrorException(
          `Scraper fallback: could not resolve placeId — ${e.message}`,
        );
      }

      // Persist so subsequent calls skip this API round-trip.
      await this.supabase
        .from('google_business_location_links')
        .update({ place_id: placeId })
        .eq('user_id', userId);
    }

    this.logger.log(`[fetchReviewsViaScraper] placeId=${placeId}`);

    // Scrape reviews from Google Maps using the placeId.
    const reviews = await this.scrapeGoogleMapsReviews(placeId);
    return { locationName, reviews };
  }

  // Simple in-memory import status per user (cleared after 10 min)
  private readonly importStatus = new Map<string, { status: 'running' | 'done' | 'error'; result?: any; error?: string; startedAt: number }>();

  async startImportForUser(userId: string): Promise<{ started: boolean }> {
    const existing = this.importStatus.get(userId);
    if (existing?.status === 'running') {
      return { started: false }; // already in progress
    }

    this.importStatus.set(userId, { status: 'running', startedAt: Date.now() });

    // Fire and forget — do not await
    this.importNowForUser(userId)
      .then((result) => {
        this.importStatus.set(userId, { status: 'done', result, startedAt: Date.now() });
      })
      .catch((e) => {
        this.logger.error(`[importNowForUser] background import failed for ${userId}: ${e?.message}`);
        this.importStatus.set(userId, { status: 'error', error: e?.message ?? 'Unknown error', startedAt: Date.now() });
      });

    return { started: true };
  }

  getImportStatus(userId: string) {
    const entry = this.importStatus.get(userId);
    if (!entry) return { status: 'idle' as const, elapsedMs: 0 };
    // Auto-expire after 10 minutes
    if (Date.now() - entry.startedAt > 10 * 60 * 1000) {
      this.importStatus.delete(userId);
      return { status: 'idle' as const, elapsedMs: 0 };
    }
    return {
      status: entry.status,
      elapsedMs: Date.now() - entry.startedAt,
      result: entry.result,
      error: entry.error,
    };
  }

  async importNowForUser(userId: string) {
    let locationName: string;
    let reviews: any[];

    try {
      const result = await this.fetchGoogleReviews(userId);
      locationName = result.locationName;
      reviews = result.reviews;
    } catch (e: any) {
      this.logger.error(`[importNowForUser] fetchGoogleReviews failed: ${e?.message}`);
      throw e;
    }

    let imported = 0;

    for (const r of reviews) {
      const googleReviewId = r?.reviewId || r?.name || null;
      if (!googleReviewId) continue;

      const payload = {
        advisor_id: userId,
        google_review_id: String(googleReviewId),
        location_name: locationName,
        stars: toStars(r),
        comment: r?.comment || null,
        author_name: r?.reviewer?.displayName || null,
        author_photo_url: r?.reviewer?.profilePhotoUrl || null,
        review_date: r?.createTime || r?.updateTime || null,
        is_deleted: false,
        updated_at: new Date().toISOString(),
      };

      const { error } = await this.supabase
        .from('google_reviews')
        .upsert(payload, { onConflict: 'google_review_id' });

      if (!error) imported++;
    }

    const stats = await this.getStats(userId);
    return {
      importedCount: imported,
      totalReviews: stats.total_reviews,
      averageRating: stats.average_rating,
    };
  }

  async getStats(userId: string) {
    const { data, error } = await this.supabase
      .from('google_reviews')
      .select('stars')
      .eq('advisor_id', userId)
      .eq('is_deleted', false);

    if (error) {
      throw new InternalServerErrorException(
        `Failed to load Google reviews stats: ${error.message}`,
      );
    }

    const total = (data || []).length;
    const avg =
      total > 0
        ? Number(
            (
              (data || []).reduce((sum: number, r: any) => sum + (r.stars || 0), 0) /
              total
            ).toFixed(2),
          )
        : 0;

    return { total_reviews: total, average_rating: avg };
  }

  // Daily sync for all linked offices
  @Cron(CronExpression.EVERY_DAY_AT_2AM)
  async dailySync() {
    try {
      const { data: links, error } = await this.supabase
        .from('google_business_location_links')
        .select('user_id');

      if (error) {
        this.logger.error(`Daily sync: failed to list links: ${error.message}`);
        return;
      }

      for (const l of links || []) {
        const uid = l?.user_id;
        if (!uid) continue;
        try {
          await this.importNowForUser(uid);
        } catch (e: any) {
          this.logger.warn(
            `Daily sync: failed for user ${uid}: ${e?.message || String(e)}`,
          );
        }
      }
    } catch (e: any) {
      this.logger.error(`Daily sync crashed: ${e?.message || String(e)}`);
    }
  }
}
