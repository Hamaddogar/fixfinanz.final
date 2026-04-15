import {
  Injectable,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as handlebars from 'handlebars';
import * as puppeteer from 'puppeteer';
// eslint-disable-next-line @typescript-eslint/no-var-requires
import chromium = require('@sparticuz/chromium');
import * as fs from 'fs';
import * as path from 'path';

export interface ContractData {
  customer: {
    salutation?: string;
    first_name?: string;
    last_name?: string;
    address?: string;
    postal_code?: string;
    city?: string;
    signature?: string;
  };
  advisor: {
    company_name?: string;
    address?: string;
    postal_code?: string;
    city?: string;
  };
  contract: {
    created_at: Date;
  };
}

@Injectable()
export class PdfService {
  private readonly logger = new Logger(PdfService.name);

  constructor(private configService: ConfigService) {
    // Register handlebars helpers
    this.registerHandlebarsHelpers();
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
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
      ],
    });
  }

  private registerHandlebarsHelpers() {
    // Helper for date formatting
    handlebars.registerHelper('formatDate', (date: Date, format: string) => {
      if (!date) return '';

      const d = new Date(date);
      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();

      switch (format) {
        case 'DD.MM.YYYY':
          return `${day}.${month}.${year}`;
        default:
          return d.toLocaleDateString('de-DE');
      }
    });
  }

  /**
   * Generate PDF from template with provided data
   * @param templateName - Name of the template file (without .hbs extension)
   * @param data - Data to populate the template
   * @returns Buffer containing the PDF
   */
  async generatePdfFromTemplate(
    templateName: string,
    data: any,
  ): Promise<Buffer> {
    try {
      this.logger.debug(`Generating PDF from template: ${templateName}`);

      // Read the template file
      const templatePath = path.join(
        process.cwd(),
        'src',
        'common',
        'templates',
        `${templateName}.hbs`,
      );

      if (!fs.existsSync(templatePath)) {
        throw new Error(`Template file not found: ${templatePath}`);
      }

      const templateContent = fs.readFileSync(templatePath, 'utf8');

      // Compile the template
      const template = handlebars.compile(templateContent);

      // Generate HTML with data
      const html = template(data);

      // Generate PDF using Puppeteer
      const pdfBuffer = await this.generatePdfFromHtml(html);

      this.logger.debug(
        `PDF generated successfully for template: ${templateName}`,
      );
      return pdfBuffer;
    } catch (error) {
      this.logger.error(
        `Error generating PDF from template ${templateName}: ${error.message}`,
      );
      throw new InternalServerErrorException(
        `Failed to generate PDF: ${error.message}`,
      );
    }
  }

  /**
   * Generate PDF from HTML string using Puppeteer
   * @param html - HTML content to convert to PDF
   * @returns Buffer containing the PDF
   */
  private async generatePdfFromHtml(html: string): Promise<Buffer> {
    let browser: puppeteer.Browser | null = null;

    try {
      this.logger.debug('Launching Puppeteer browser');

      browser = await this.launchBrowser();

      const page = await browser.newPage();

      // Set content and wait for any dynamic content to load
      await page.setContent(html, {
        waitUntil: 'networkidle0',
        timeout: 30000,
      });

      // Generate PDF with A4 format
      const pdfBuffer = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '20mm',
          right: '20mm',
          bottom: '20mm',
          left: '20mm',
        },
      });

      this.logger.debug('PDF generated successfully with Puppeteer');
      return Buffer.from(pdfBuffer);
    } catch (error) {
      this.logger.error(
        `Error generating PDF with Puppeteer: ${error.message}`,
      );
      throw new Error(`PDF generation failed: ${error.message}`);
    } finally {
      if (browser) {
        await browser.close();
        this.logger.debug('Puppeteer browser closed');
      }
    }
  }

  /**
   * Generate user contract PDF
   * @param contractData - Contract data including customer and advisor information
   * @returns Buffer containing the PDF
   */
  async generateUserContract(contractData: ContractData): Promise<Buffer> {
    return this.generatePdfFromTemplate('user-contract', contractData);
  }
}
