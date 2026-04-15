import {
  Injectable,
  Logger,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { IOffer } from '@api/types/offer.types';
import { CreateOfferDto } from './dto/create-offer.dto';
import { UpdateOfferDto } from './dto/update-offer.dto';

@Injectable()
export class OffersService {
  private readonly logger = new Logger(OffersService.name);
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');

    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async create(createOfferDto: CreateOfferDto): Promise<IOffer> {
    try {
      const { data, error } = await this.supabase
        .from('offers')
        .insert([createOfferDto])
        .select()
        .single();

      if (error) {
        this.logger.error(`Error creating offer: ${error.message}`);
        throw new InternalServerErrorException('Failed to create offer');
      }

      return data;
    } catch (error) {
      this.logger.error(`Unexpected error creating offer: ${error.message}`);
      throw new InternalServerErrorException('Failed to create offer');
    }
  }

  async findAll(): Promise<IOffer[]> {
    try {
      const { data, error } = await this.supabase
        .from('offers')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        this.logger.error(`Error fetching offers: ${error.message}`);
        throw new InternalServerErrorException('Failed to fetch offers');
      }

      return data;
    } catch (error) {
      this.logger.error(`Unexpected error fetching offers: ${error.message}`);
      throw new InternalServerErrorException('Failed to fetch offers');
    }
  }

  async findOne(id: string): Promise<IOffer> {
    try {
      const { data, error } = await this.supabase
        .from('offers')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        this.logger.error(`Error fetching offer: ${error.message}`);
        throw new NotFoundException(`Offer not found with ID: ${id}`);
      }

      return data;
    } catch (error) {
      this.logger.error(`Unexpected error fetching offer: ${error.message}`);
      throw new NotFoundException(`Offer not found with ID: ${id}`);
    }
  }

  async update(id: string, updateOfferDto: UpdateOfferDto): Promise<IOffer> {
    try {
      const { data, error } = await this.supabase
        .from('offers')
        .update(updateOfferDto)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        this.logger.error(`Error updating offer: ${error.message}`);
        throw new InternalServerErrorException('Failed to update offer');
      }

      return data;
    } catch (error) {
      this.logger.error(`Unexpected error updating offer: ${error.message}`);
      throw new InternalServerErrorException('Failed to update offer');
    }
  }

  async remove(id: string): Promise<void> {
    try {
      const { error } = await this.supabase
        .from('offers')
        .delete()
        .eq('id', id);

      if (error) {
        this.logger.error(`Error deleting offer: ${error.message}`);
        throw new InternalServerErrorException('Failed to delete offer');
      }
    } catch (error) {
      this.logger.error(`Unexpected error deleting offer: ${error.message}`);
      throw new InternalServerErrorException('Failed to delete offer');
    }
  }

  async seedOffers(): Promise<void> {
    const offers = [
      {
        user_id: '1',
        title: 'Digitale-Neukunden für Finanzberater - 3 Monate',
        description: null,
        type_monthly: true,
        type_onetime: true,
        duration: '3 months',
        amount: 1500.0,
        one_time_amount: 2000.0,
        monthly_title: 'Kampagnen',
        onetime_title: 'Einmaliges Technisches Setup - Digitale Neukunden',
        onetime_desc:
          '- Einrichtung des Business-Manager\r\n- Einrichtung des Werbekontos\r\n- Einrichtung / Optimierung der Social-Media Profile\r\n- Einrichtung der Marketingkampagne inkl. Bilder und Texte',
        monthly_desc:
          '<ol><li>&nbsp;Zielgruppenerstellung \r\nIm ersten Schritt erarbeiten wir eine Checkliste, welche Voraussetzungen Ihre Wunschkunden erfüllen müssen.</li><li>&nbsp;Einrichtung/ Optimierung der Social-Media-Profile \r\nIm nächsten Schritt erstellen / optimieren wir Ihre Social-Media Profile.</li><li>&nbsp;Erstellen der Marketingkampagne\r\nWir erstellen eine individuelle Marketingkampagne anhand der vorher ausgearbeiteten Checkliste.</li><li>&nbsp;Einrichtung des digitalen Vertriebsprozesses\r\nIm vierten Schritt geben wir Ihnen unsere bewährten Vertriebsprozesse mit.\r\n\r\n- Die Betreuung erfolgt über eine individuelle private WhatsApp - Gruppe\r\n- Regelmäßige Video - Livecalls zur Auswertung & Optimierung der Kampagnen</li></ol>',
        status: true,
      },
      {
        user_id: '1',
        title: 'Digitale-Neukunden für Finanzberater - 6 Monate',
        description: null,
        type_monthly: true,
        type_onetime: true,
        duration: '6 months',
        amount: 1500.0,
        one_time_amount: 3000.0,
        monthly_title: 'Kampagnen',
        onetime_title: 'Einmaliges Technisches Setup - Digitale Neukunden',
        onetime_desc:
          '<p>- Einrichtung des Business-Manager - Einrichtung des Werbekontos - Einrichtung / Optimierung der Social-Media Profile - Einrichtung der Marketingkampagne inkl. Bilder und Texte</p>',
        monthly_desc:
          '<ol><li><b>&nbsp;Zielgruppenerstellung</b> Im ersten Schritt erarbeiten wir eine Checkliste, welche Voraussetzungen Ihre Wunschkunden erfüllen müssen.</li><li><b>&nbsp;Einrichtung/ Optimierung der Social-Media-Profile</b> Im nächsten Schritt erstellen / optimieren wir Ihre Social-Media Profile.</li><li><b>&nbsp;Erstellen der Marketingkampagnen&nbsp;</b>Wir erstellen eine individuelle Marketingkampagne anhand der vorher ausgearbeiteten Checkliste.</li><li><b>Einrichtung des digitalen Vertriebsprozesses</b> Im vierten Schritt geben wir Ihnen unsere bewährten Vertriebsprozesse mit. - Die Betreuung erfolgt über eine individuelle private WhatsApp - Gruppe - Regelmäßige Video - Livecalls zur Auswertung & Optimierung der Kampagnen</li></ol>',
        status: true,
      },
    ];

    for (const offer of offers) {
      try {
        await this.create(offer as CreateOfferDto);
      } catch (error) {
        this.logger.error(`Error seeding offer: ${error.message}`);
      }
    }
  }
}
