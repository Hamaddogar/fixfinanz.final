import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { ConfigService } from '@nestjs/config';
import { IAdvisorContract } from '@api/types/advisor-contract.types';
import { UpdateAdvisorContractDto } from './dto/advisor-contract.dto';
import * as puppeteer from 'puppeteer';

@Injectable()
export class AdvisorContractService {
  private supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');

    this.supabase = new SupabaseClient(supabaseUrl, supabaseServiceKey);
  }

  async getAdvisorContract(): Promise<IAdvisorContract> {
    const { data, error } = await this.supabase
      .from('advisor_contract')
      .select('*')
      .single();

    if (error) throw error;
    return data;
  }

  async updateAdvisorContract(
    dto: UpdateAdvisorContractDto,
  ): Promise<IAdvisorContract> {
    const { data, error } = await this.supabase
      .from('advisor_contract')
      .update(dto)
      .eq('id', '1')
      .select()
      .single();

    if (error) {
      if (
        error.message.includes('multiple') ||
        error.message.includes('no rows')
      ) {
        throw new NotFoundException(`AdvisorContract not found`);
      }
      throw error;
    }
    return data;
  }

  async downloadPDFContract(userId: string): Promise<Buffer> {
    // Get the contract template
    const { data: template, error: templateError } = await this.supabase
      .from('advisor_contract')
      .select('body')
      .single();

    if (templateError || !template) {
      throw new NotFoundException('Contract template not found');
    }

    // Get user profile data
    const { data: userData, error: userError } = await this.supabase
      .from('users')
      .select('*, user_address(*), advisors(companies(name))')
      .eq('id', userId)
      .maybeSingle();

    if (userError || !userData) {
      throw new NotFoundException('User not found');
    }

    const address = userData?.user_address[0];
    const company = userData?.advisors[0]?.companies;

    // Define placeholders and their values
    const placeholders = {
      '[first_name]': userData.first_name || ' ',
      '[last_name]': userData.last_name || ' ',
      '[email]': userData.email || ' ',
      '[number]': userData.phone || ' ',
      '[address]':
        address.address +
          ', ' +
          address.city +
          ', ' +
          address.state +
          ', ' +
          address.postal_code.toString() +
          ', ' +
          address.country || ' ',
      '[company]': company?.name || ' ',
    };

    // Replace placeholders in template
    let contractBody = template.body;
    Object.entries(placeholders).forEach(([placeholder, value]) => {
      const escapedPlaceholder = placeholder.replace(/[[\]]/g, '\\$&'); // Escape [ and ]
      contractBody = contractBody.replace(
        new RegExp(escapedPlaceholder, 'g'),
        value,
      );
    });

    const htmlContent = `
            <!DOCTYPE html>
            <html>
                <head>
                    <meta charset="UTF-8">
                    <style>
                        @import url('https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600&display=swap');
                        body { 
                            font-family: 'Open Sans', Arial, sans-serif;
                            margin: 40px;
                            line-height: 1.6;
                            color: #000;
                        }
                        .contract { 
                            padding: 20px;
                        }
                        .contract-title {
                            font-size: 24px;
                            font-weight: bold;
                            text-align: center;
                            margin-bottom: 30px;
                            text-decoration: underline;
                        }
                        .content {
                            text-align: justify;
                            white-space: pre-wrap;
                        }
                    </style>
                </head>
                <body>
                    <div class='contract'>
                        <div class='contract-title'>Advisor Contract</div>
                        <div class='content'>
                            ${contractBody || '<p>No contract available.</p>'}
                        </div>
                    </div>
                </body>
            </html>
        `;

    // Generate PDF using puppeteer
    const browser = await puppeteer.launch({
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });
    const page = await browser.newPage();

    // Set proper viewport and content
    await page.setViewport({ width: 1200, height: 800 });
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

    // Generate PDF with proper encoding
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

    return Buffer.from(pdfBuffer);
  }
}
