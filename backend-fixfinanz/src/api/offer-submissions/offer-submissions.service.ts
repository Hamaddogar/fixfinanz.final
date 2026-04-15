import {
  Injectable,
  Logger,
  NotFoundException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { CreateOfferSubmissionDto } from './dto/create-offer-submission.dto';
import { UpdateOfferSubmissionDto } from './dto/update-offer-submission.dto';

@Injectable()
export class OfferSubmissionsService {
  private readonly logger = new Logger(OfferSubmissionsService.name);
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow('SUPABASE_URL');
    const supabaseServiceKey = this.configService.getOrThrow('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async create(dto: CreateOfferSubmissionDto, userId: string) {
    try {
      // Получаем advisor_id по userId
      const { data: advisor, error: advisorError } = await this.supabase
        .from('advisors')
        .select('id')
        .eq('user_id', userId)
        .single();

      if (advisorError || !advisor) {
        this.logger.error(`Advisor not found for userId: ${userId}`);
        throw new NotFoundException('Advisor not found');
      }

      const { data, error } = await this.supabase
        .from('offer_submissions')
        .insert([
          {
            advisor_id: advisor.id,
            target_group: dto.targetGroup,
            occupational_group: dto.occupationalGroup,
            insurance_topic: dto.insuranceTopic,
            problem_description: dto.problemDescription,
            solution_description: dto.solutionDescription,
          },
        ])
        .select()
        .single();

      if (error) {
        this.logger.error(`Error creating submission: ${error.message}`);
        throw new InternalServerErrorException('Failed to create submission');
      }

      return data;
    } catch (error) {
      this.logger.error(
        `Unexpected error creating submission: ${error.message}`,
      );
      throw error;
    }
  }

  async findAll(page: number = 1, limit: number = 50) {
    try {
      const from = (page - 1) * limit;
      const to = from + limit - 1;

      const { data, error, count } = await this.supabase
        .from('offer_submissions')
        .select(
          `
        *,
        advisors(
          id,
          user_id,
          users(first_name, last_name, email)
        )
      `,
          { count: 'exact' },
        )
        .order('created_at', { ascending: false })
        .range(from, to);

      if (error) {
        this.logger.error(`Error fetching submissions: ${error.message}`);
        throw new InternalServerErrorException('Failed to fetch submissions');
      }

      return {
        data,
        pagination: {
          total: count,
          page,
          limit,
          totalPages: Math.ceil((count ?? 0) / limit),
        },
      };
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching submissions: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to fetch submissions');
    }
  }

  async findOne(id: string) {
    try {
      const { data, error } = await this.supabase
        .from('offer_submissions')
        .select('*')
        .eq('id', id)
        .single();

      if (error) {
        this.logger.error(`Error fetching submission: ${error.message}`);
        throw new NotFoundException(`Submission not found with ID: ${id}`);
      }

      return data;
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching submission: ${error.message}`,
      );
      throw new NotFoundException(`Submission not found with ID: ${id}`);
    }
  }

  async update(id: string, dto: UpdateOfferSubmissionDto) {
    try {
      const { data, error } = await this.supabase
        .from('offer_submissions')
        .update({
          ...(dto.targetGroup && { target_group: dto.targetGroup }),
          ...(dto.occupationalGroup && {
            occupational_group: dto.occupationalGroup,
          }),
          ...(dto.insuranceTopic && { insurance_topic: dto.insuranceTopic }),
          ...(dto.problemDescription && {
            problem_description: dto.problemDescription,
          }),
          ...(dto.solutionDescription && {
            solution_description: dto.solutionDescription,
          }),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) {
        this.logger.error(`Error updating submission: ${error.message}`);
        throw new InternalServerErrorException('Failed to update submission');
      }

      return data;
    } catch (error) {
      this.logger.error(
        `Unexpected error updating submission: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to update submission');
    }
  }

  async remove(id: string) {
    try {
      const { error } = await this.supabase
        .from('offer_submissions')
        .delete()
        .eq('id', id);

      if (error) {
        this.logger.error(`Error deleting submission: ${error.message}`);
        throw new InternalServerErrorException('Failed to delete submission');
      }
    } catch (error) {
      this.logger.error(
        `Unexpected error deleting submission: ${error.message}`,
      );
      throw new InternalServerErrorException('Failed to delete submission');
    }
  }

  async getInsurancePolicyTemplates() {
    try {
      const { data, error } = await this.supabase
        .from('insurance_policy_templates')
        .select('id, name, visible_role10, visible_role11')
        .order('name', { ascending: true });

      if (error) {
        this.logger.error(`Error fetching templates: ${error.message}`);
        throw new InternalServerErrorException(
          'Failed to fetch insurance templates',
        );
      }

      return data;
    } catch (error) {
      this.logger.error(
        `Unexpected error fetching templates: ${error.message}`,
      );
      throw new InternalServerErrorException(
        'Failed to fetch insurance templates',
      );
    }
  }

  async findByAdvisor(userId: string, page: number = 1, limit: number = 50) {
    const { data: advisor, error: advisorError } = await this.supabase
      .from('advisors')
      .select('id')
      .eq('user_id', userId)
      .single();

    if (advisorError || !advisor)
      throw new NotFoundException('Advisor not found');

    const from = (page - 1) * limit;
    const to = from + limit - 1;

    const { data, error, count } = await this.supabase
      .from('offer_submissions')
      .select('*', { count: 'exact' })
      .eq('advisor_id', advisor.id)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error)
      throw new InternalServerErrorException('Failed to fetch submissions');

    return {
      data,
      pagination: {
        total: count,
        page,
        limit,
        totalPages: Math.ceil((count ?? 0) / limit),
      },
    };
  }
}
