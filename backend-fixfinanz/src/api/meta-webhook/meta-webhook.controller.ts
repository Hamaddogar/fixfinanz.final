import {
  Controller,
  Post,
  Get,
  Body,
  Query,
  Headers,
  Logger,
  HttpStatus,
  HttpException,
  RawBodyRequest,
  Req,
  Param,
} from '@nestjs/common';
import { Request } from 'express';
import { MetaWebhookService } from './meta-webhook.service';

@Controller('meta-webhook')
export class MetaWebhookController {
  private readonly logger = new Logger(MetaWebhookController.name);

  constructor(private readonly metaWebhookService: MetaWebhookService) {}

  @Get()
  async verifyWebhook(@Query() query: any): Promise<string> {
    const {
      'hub.mode': mode,
      'hub.challenge': challenge,
      'hub.verify_token': verifyToken,
    } = query;

    const isValid = await this.metaWebhookService.verifyWebhook(
      mode,
      challenge || '',
      verifyToken,
    );

    if (isValid && challenge) {
      return challenge;
    }

    throw new HttpException('Forbidden', HttpStatus.FORBIDDEN);
  }

  @Post()
  async handleWebhook(
    @Req() req: RawBodyRequest<Request>,
    @Body() body: any,
    @Headers('x-hub-signature-256') signature: string,
  ): Promise<{ status: string; processed: number }> {
    try {
      const rawBody = req.rawBody;
      if (!rawBody) {
        throw new HttpException('Missing raw body', HttpStatus.BAD_REQUEST);
      }

      const isValidSignature = await this.metaWebhookService.verifySignature(
        rawBody,
        signature,
      );
      if (!isValidSignature) {
        throw new HttpException('Unauthorized', HttpStatus.UNAUTHORIZED);
      }

      const result = await this.metaWebhookService.processWebhookEvent(body);

      return {
        status: 'success',
        processed: result.processed,
      };
    } catch (error) {
      this.logger.error('Error processing webhook:', error.message);
      return {
        status: 'error',
        processed: 0,
      };
    }
  }

  @Post('sync/:campaignId')
  async syncHistoricalLeads(
    @Param('campaignId') campaignId: string,
  ): Promise<{ status: string; synced: number }> {
    try {
      const result =
        await this.metaWebhookService.syncHistoricalLeads(campaignId);

      return {
        status: 'success',
        synced: result,
      };
    } catch (error) {
      this.logger.error(
        `Error syncing historical leads for campaign ${campaignId}:`,
        error.message,
      );
      return {
        status: 'error',
        synced: 0,
      };
    }
  }
}
