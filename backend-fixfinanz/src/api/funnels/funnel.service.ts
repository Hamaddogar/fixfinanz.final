// src/modules/funnel/funnel.service.ts - COMPLETE VERSION
import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';
import * as path from 'path';

import {
  IFunnel,
  IFunnelAnalytics,
  IFunnelListResponse, 
  FunnelStatus
} from './funnel.types';
import {
  CreateFunnelDto,
  UpdateFunnelDto,
  UpdateFunnelStatusDto, 
  DuplicateFunnelDto,
  FunnelFilterDto,
  TrackViewDto,
  SubmitLeadDto
} from './dto/funnel.dto';

@Injectable()
export class FunnelService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey = this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async createFunnel(userId: string, dto: CreateFunnelDto): Promise<IFunnel> {
    // Validate custom URL if provided
    if (dto.design.settings?.customUrl) {
      const customUrl = dto.design.settings.customUrl;

      // Validate format
      if (!/^[a-z0-9-]+$/.test(customUrl)) {
        throw new BadRequestException('Custom URL can only contain lowercase letters, numbers, and hyphens');
      }

      // Check if URL is already taken
      const { data: existingFunnel } = await this.supabase
        .from('funnel_design_meta')
        .select('funnel_id')
        .eq('custom_url', customUrl)
        .single();

      if (existingFunnel) {
        throw new BadRequestException('This custom URL is already taken');
      }
    }

    // Validate pipeline exists
    const { data: pipeline, error: pipelineError } = await this.supabase
      .from('pipelines')
      .select('id, name')
      .eq('id', dto.pipelineId)
      .eq('user_id', userId)
      .single();

    if (pipelineError || !pipeline) {
      throw new BadRequestException('Pipeline not found or access denied');
    }

    let stageName = null;
    if (dto.stageId) {
      const { data: stage, error: stageError } = await this.supabase
        .from('stages')
        .select('name')
        .eq('id', dto.stageId)
        .eq('pipeline_id', dto.pipelineId)
        .single();

      if (stageError || !stage) {
        throw new BadRequestException('Stage not found in the specified pipeline');
      }
      stageName = stage.name;
    }

    // Generate URLs - use custom URL if provided
    const publicLink = dto.design.settings?.customUrl || this.generatePublicLink();
    const shortUrl = this.generateShortUrl();

    // Create funnel
    const { data: funnel, error: funnelError } = await this.supabase
      .from('funnels')
      .insert([{
        name: dto.name,
        description: dto.description,
        status: dto.status || 'draft',
        pipeline_id: dto.pipelineId,
        pipeline_name: pipeline.name,
        stage_id: dto.stageId,
        stage_name: stageName,
        public_link: publicLink,
        short_url: shortUrl,
        user_id: userId,
        company_id: null,
      }])
      .select()
      .single();

    if (funnelError) throw funnelError;

    // Create design metadata with settings
    const { error: designMetaError } = await this.supabase
      .from('funnel_design_meta')
      .insert([{
        funnel_id: funnel.id,
        template_used: dto.design.templateUsed,
        last_modified: new Date(dto.design.lastModified),
        custom_url: dto.design.settings?.customUrl,
        privacy_policy: dto.design.settings?.privacyPolicy,
        privacy_policy_link: dto.design.settings?.privacyPolicyLink || null,     
        privacy_policy_link_text: dto.design.settings?.privacyPolicyLinkText || null,
        show_landing_page: dto.design.settings?.showLandingPage ?? true,
        show_progress_bar: dto.design.settings?.showProgressBar ?? true,
        next_button_text: dto.design.settings?.nextButtonText || 'Weiter',
        next_button_color: dto.design.settings?.nextButtonColor || '#10b981',
        next_button_hover_color: dto.design.settings?.nextButtonHoverColor || '#059669',
        previous_button_text: dto.design.settings?.previousButtonText || 'Zurück',
        previous_button_color: dto.design.settings?.previousButtonColor || '#6b7280',
        previous_button_hover_color: dto.design.settings?.previousButtonHoverColor || '#4b5563',
      }]);

    if (designMetaError) throw designMetaError;

    // Create steps and components
    await this.createStepsAndComponents(funnel.id, dto.design.steps, dto.design.settings);

    return this.getFunnel(funnel.id, userId);
  }

  async getFunnels(userId: string, filters: FunnelFilterDto): Promise<IFunnelListResponse> {
    const page = filters.page || 1;
    const limit = filters.limit || 10;
    const sortBy = filters.sortBy || 'created_at';
    const sortOrder = filters.sortOrder || 'desc';

    let query = this.supabase
      .from('funnels')
      .select(`
        *,
        funnel_design_meta (
          template_used,
          last_modified,
          custom_url,
          privacy_policy,
          privacy_policy_link,      
          privacy_policy_link_text,
          show_landing_page,
          show_progress_bar,
          next_button_text,
          next_button_color,
          next_button_hover_color,
          previous_button_text,
          previous_button_color,
          previous_button_hover_color,
          submit_button_text,
          submit_button_color,
          submit_button_text_color,
          submit_button_hover_color
        )
      `)
      .eq('user_id', userId);

    if (filters.status) {
      query = query.eq('status', filters.status);
    }

    if (filters.pipeline_id) {
      query = query.eq('pipeline_id', filters.pipeline_id);
    }

    if (filters.company_id) {
      query = query.eq('company_id', filters.company_id);
    }

    if (filters.search) {
      query = query.or(`name.ilike.%${filters.search}%,description.ilike.%${filters.search}%`);
    }

    const sortField = sortBy === 'name' ? 'name' : 'created_at';
    query = query.order(sortField, { ascending: sortOrder === 'asc' });

    const { count, error: countError } = await this.supabase
      .from('funnels')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId);

    if (countError) throw countError;

    const from = (page - 1) * limit;
    const to = from + limit - 1;
    query = query.range(from, to);

    const { data: funnels, error } = await query;

    if (error) throw error;

    const funnelsWithDesign = await Promise.all(
      (funnels || []).map(async (funnel) => this.buildFunnelWithDesign(funnel))
    );

    return {
      funnels: funnelsWithDesign,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil((count || 0) / limit),
        totalCount: count || 0,
        limit: limit,
      },
    };
  }

  async getFunnelsByPipeline(pipelineId: string, userId: string): Promise<IFunnel[]> {
    const { data: funnels, error } = await this.supabase
      .from('funnels')
      .select(`
        *,
        funnel_design_meta (
          template_used,
          last_modified,
          custom_url,
          privacy_policy,
          privacy_policy_link,
          privacy_policy_link_text,
          show_landing_page,
          show_progress_bar,
          next_button_text,
          next_button_color,
          next_button_hover_color,
          previous_button_text,
          previous_button_color,
          previous_button_hover_color,
          submit_button_text,
          submit_button_color,
          submit_button_text_color,
          submit_button_hover_color
        )
      `)
      .eq('pipeline_id', pipelineId)
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return Promise.all(
      funnels.map(async (funnel) => this.buildFunnelWithDesign(funnel))
    );
  }

  async getFunnel(id: string, userId: string): Promise<IFunnel> {
    const { data: funnel, error } = await this.supabase
      .from('funnels')
      .select(`
        *,
        funnel_design_meta (
          template_used,
          last_modified,
          custom_url,
          privacy_policy,
          privacy_policy_link, 
          privacy_policy_link_text,
        show_landing_page,
        show_progress_bar,
          next_button_text,
          next_button_color,
          next_button_hover_color,
          previous_button_text,
          previous_button_color,
          previous_button_hover_color,
          submit_button_text,
          submit_button_color,
          submit_button_text_color,
          submit_button_hover_color
        )
      `)
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error || !funnel) {
      throw new NotFoundException('Funnel not found');
    }

    return this.buildFunnelWithDesign(funnel);
  }

async getFunnelBySlug(slug: string): Promise<IFunnel> {
  const { data: funnel, error } = await this.supabase
    .from('funnels')
    .select(`
      *,
      funnel_design_meta (
        template_used,
        last_modified,
        custom_url,
        privacy_policy,
        privacy_policy_link, 
        privacy_policy_link_text,
        show_landing_page,
        show_progress_bar,
        next_button_text,
        next_button_color,
        next_button_hover_color,
        previous_button_text,
        previous_button_color,
        previous_button_hover_color,
        submit_button_text,
        submit_button_color,
        submit_button_text_color,
        submit_button_hover_color
      )
    `)
    .eq('public_link', slug)
    .eq('status', 'active')
    .single();

  if (error || !funnel) {
    throw new NotFoundException('Funnel not found or inactive');
  }

  return this.buildFunnelWithDesign(funnel);
}

  async updateFunnel(id: string, userId: string, dto: UpdateFunnelDto): Promise<IFunnel> {
    const { data: existingFunnel, error: checkError } = await this.supabase
      .from('funnels')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (checkError || !existingFunnel) {
      throw new NotFoundException('Funnel not found');
    }

    if (dto.design?.settings?.customUrl) {
      const customUrl = dto.design.settings.customUrl;

      if (!/^[a-z0-9-]+$/.test(customUrl)) {
        throw new BadRequestException('Custom URL can only contain lowercase letters, numbers, and hyphens');
      }

      const { data: existingUrl } = await this.supabase
        .from('funnel_design_meta')
        .select('funnel_id')
        .eq('custom_url', customUrl)
        .neq('funnel_id', id)
        .single();

      if (existingUrl) {
        throw new BadRequestException('This custom URL is already taken');
      }
    }

    const updateData: any = { updated_at: new Date() };

    if (dto.name !== undefined) updateData.name = dto.name;
    if (dto.description !== undefined) updateData.description = dto.description;
    if (dto.status !== undefined) updateData.status = dto.status;

    if (dto.pipelineId) {
      const { data: pipeline, error: pipelineError } = await this.supabase
        .from('pipelines')
        .select('name')
        .eq('id', dto.pipelineId)
        .eq('user_id', userId)
        .single();

      if (pipelineError || !pipeline) {
        throw new BadRequestException('Pipeline not found or access denied');
      }
      updateData.pipeline_id = dto.pipelineId;
      updateData.pipeline_name = pipeline.name;
    }

    if (dto.stageId) {
      const { data: stage, error: stageError } = await this.supabase
        .from('stages')
        .select('name')
        .eq('id', dto.stageId)
        .eq('pipeline_id', dto.pipelineId || existingFunnel.pipeline_id)
        .single();

      if (stageError || !stage) {
        throw new BadRequestException('Stage not found in the specified pipeline');
      }
      updateData.stage_id = dto.stageId;
      updateData.stage_name = stage.name;
    }

    if (dto.design?.settings?.customUrl) {
      updateData.public_link = dto.design.settings.customUrl;
    }

    const { error: updateError } = await this.supabase
      .from('funnels')
      .update(updateData)
      .eq('id', id)
      .eq('user_id', userId);

    if (updateError) throw updateError;

    if (dto.design) {
      await this.supabase
        .from('funnel_steps')
        .delete()
        .eq('funnel_id', id);

      await this.supabase
        .from('funnel_design_meta')
        .update({
          template_used: dto.design.templateUsed,
          last_modified: new Date(dto.design.lastModified),
          custom_url: dto.design.settings?.customUrl,
        privacy_policy: dto.design.settings?.privacyPolicy,
        show_landing_page: dto.design.settings?.showLandingPage ?? true,
        show_progress_bar: dto.design.settings?.showProgressBar ?? true,
          next_button_text: dto.design.settings?.nextButtonText || 'Weiter',
          next_button_color: dto.design.settings?.nextButtonColor || '#10b981',
          next_button_hover_color: dto.design.settings?.nextButtonHoverColor || '#059669',
          previous_button_text: dto.design.settings?.previousButtonText || 'Zurück',
          previous_button_color: dto.design.settings?.previousButtonColor || '#6b7280',
          previous_button_hover_color: dto.design.settings?.previousButtonHoverColor || '#4b5563',
          updated_at: new Date(),
        })
        .eq('funnel_id', id);

      await this.createStepsAndComponents(id, dto.design.steps, dto.design.settings);
    }

    return this.getFunnel(id, userId);
  }

  async updateFunnelStatus(id: string, userId: string, dto: UpdateFunnelStatusDto): Promise<IFunnel> {
    const { error } = await this.supabase
      .from('funnels')
      .update({ status: dto.status, updated_at: new Date() })
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;

    return this.getFunnel(id, userId);
  }

  async duplicateFunnel(originalFunnelId: string, userId: string, dto: DuplicateFunnelDto): Promise<IFunnel> {
    const originalFunnel = await this.getFunnel(originalFunnelId, userId);

    const newDesign = {
      steps: originalFunnel.design.steps.map(step => ({
        id: uuidv4(),
        title: step.title,
        components: step.components.map(component => ({
          id: uuidv4(),
          type: component.type,
          text: component.text,
          level: component.level,
          inputType: component.inputType,
          src: component.src,
          alt: component.alt,
          link: component.link,
          author: component.author,
          color: component.color,
          backgroundColor: component.backgroundColor,
          hoverColor: component.hoverColor,
          fontSize: component.fontSize,
          icon: component.icon,
          textAlign: component.textAlign,
          options: component.options,
        })),
      })),
      settings: originalFunnel.design.settings,
      templateUsed: originalFunnel.design.templateUsed,
      lastModified: new Date().toISOString(),
    };

    const createDto: CreateFunnelDto = {
      name: dto.name,
      description: dto.description || originalFunnel.description,
      pipelineId: dto.pipelineId || originalFunnel.pipelineId,
      stageId: dto.stageId || originalFunnel.stageId,
      design: newDesign,
      status: FunnelStatus.DRAFT,
    };

    return this.createFunnel(userId, createDto);
  }

  async deleteFunnel(id: string, userId: string): Promise<void> {
    const { error } = await this.supabase
      .from('funnels')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;
  }

  async generateNewUrl(id: string, userId: string): Promise<IFunnel> {
    const publicLink = this.generatePublicLink();
    const shortUrl = this.generateShortUrl();

    const { error } = await this.supabase
      .from('funnels')
      .update({
        public_link: publicLink,
        short_url: shortUrl, 
        updated_at: new Date() 
      })
      .eq('id', id)
      .eq('user_id', userId);

    if (error) throw error;

    return this.getFunnel(id, userId);
  }

  async trackView(slug: string, trackViewDto: TrackViewDto): Promise<{ views: number }> {
    const { data: funnel, error: selectError } = await this.supabase
      .from('funnels')
      .select('views')
      .eq('public_link', slug)
      .eq('status', 'active')
      .single();

    if (selectError || !funnel) {
      throw new NotFoundException('Funnel not found or inactive');
    }

    const newViews = (funnel.views || 0) + 1;

    const { error } = await this.supabase
      .from('funnels')
      .update({ views: newViews, updated_at: new Date() })
      .eq('public_link', slug)
      .eq('status', 'active');

    if (error) throw error;

    return { views: newViews };
  }

  async submitLead(slug: string, submitLeadDto: SubmitLeadDto): Promise<{
    leads: number;
    conversions: number;
    conversionRate: number;
  }> {
    const { data: funnel, error: selectError } = await this.supabase
      .from('funnels')
      .select('id, views, leads, conversions')
      .eq('public_link', slug)
      .eq('status', 'active')
      .single();

    if (selectError || !funnel) {
      throw new NotFoundException('Funnel not found or inactive');
    }

    const newLeads = (funnel.leads || 0) + 1;
    const newConversions = (funnel.conversions || 0) + 1;
    const newConversionRate = funnel.views > 0 ? (newConversions / funnel.views) * 100 : 0;

    const { error } = await this.supabase
      .from('funnels')
      .update({
        leads: newLeads,
        conversions: newConversions,
        conversion_rate: newConversionRate,
        updated_at: new Date(),
      })
      .eq('id', funnel.id);

    if (error) throw error;

    return {
      leads: newLeads,
      conversions: newConversions,
      conversionRate: newConversionRate,
    };
  }

  async getFunnelAnalytics(
    id: string,
    userId: string,
    startDate?: string, 
    endDate?: string
  ): Promise<IFunnelAnalytics> {
    const funnel = await this.getFunnel(id, userId);

    const stepAnalytics = funnel.design.steps.map((step, index) => ({
      stepId: step.id,
      stepTitle: step.title,
      views: Math.max(1, funnel.views - (index * 10)),
      completions: Math.max(1, funnel.views - ((index + 1) * 15)),
      dropOffRate: (index + 1) * 10,
    }));

    return {
      funnelId: funnel.id,
      totalViews: funnel.views,
      totalLeads: funnel.leads,
      conversionRate: funnel.conversionRate,
      stepAnalytics,
      timeRange: {
        startDate: startDate || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        endDate: endDate || new Date().toISOString(),
      },
    };
  }

  async exportFunnel(id: string, userId: string, format: 'json' | 'pdf'): Promise<any> {
    const funnel = await this.getFunnel(id, userId);

    if (format === 'json') {
      return {
        funnel: {
          ...funnel,
          exportedAt: new Date().toISOString(),
        },
      };
    }

    throw new BadRequestException('PDF export not implemented yet');
  }

  async uploadFunnelImage(
    file: Express.Multer.File,
    userId: string,
  ): Promise<{ imageUrl: string }> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    try {
      const fileExt = path.extname(file.originalname);
      const fileName = `funnel_${uuidv4()}_${Date.now()}${fileExt}`;
      const filePath = `${userId}/funnel-images/${fileName}`;

      const { error: uploadError } = await this.supabase.storage
        .from('funnel')
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
          upsert: false,
          cacheControl: '3600',
        });

      if (uploadError) {
        console.error('Upload error:', uploadError);
        throw new BadRequestException('Failed to upload image: ' + uploadError.message);
      }

      const { data: urlData } = this.supabase.storage
        .from('funnel')
        .getPublicUrl(filePath);

      if (!urlData?.publicUrl) {
        throw new BadRequestException('Failed to generate public URL');
      }

      return {
        imageUrl: urlData.publicUrl,
      };
    } catch (error) {
      console.error('Image upload error:', error);
      if (error instanceof BadRequestException) {
        throw error;
      }
      throw new BadRequestException('Failed to process image upload');
    }
  }

// In funnel.service.ts - Update the createStepsAndComponents method to ensure all settings are saved

private async createStepsAndComponents(funnelId: string, steps: any[], settings?: any): Promise<void> {
  if (settings) {
    // Ensure all submit button fields are included in the update
    await this.supabase
      .from('funnel_design_meta')
      .update({
        custom_url: settings.customUrl,
        privacy_policy: settings.privacyPolicy,
        privacy_policy_link: settings.privacyPolicyLink || null,               
        privacy_policy_link_text: settings.privacyPolicyLinkText || null, 
        show_landing_page: settings.showLandingPage ?? true,
        show_progress_bar: settings.showProgressBar ?? true,
        next_button_text: settings.nextButtonText || 'Weiter',
        next_button_color: settings.nextButtonColor || '#10b981',
        next_button_hover_color: settings.nextButtonHoverColor || '#059669',
        previous_button_text: settings.previousButtonText || 'Zurück',
        previous_button_color: settings.previousButtonColor || '#6b7280',
        previous_button_hover_color: settings.previousButtonHoverColor || '#4b5563',
        // IMPORTANT: Include all submit button fields
        submit_button_text: settings.submitButtonText || 'Jetzt Absenden',
        submit_button_color: settings.submitButtonColor || '#10b981',
        submit_button_text_color: settings.submitButtonTextColor || '#ffffff',
        submit_button_hover_color: settings.submitButtonHoverColor || '#059669',
        updated_at: new Date(),
      })
      .eq('funnel_id', funnelId);
  }

  // Continue with steps creation...
  for (let i = 0; i < steps.length; i++) {
    const stepData = steps[i];

    const { data: step, error: stepError } = await this.supabase
      .from('funnel_steps')
      .insert([{
        funnel_id: funnelId,
        step_order: i + 1,
        title: stepData.title,
        step_type: stepData.stepType || null,
      }])
      .select()
      .single();

    if (stepError) throw stepError;

    if (stepData.components && stepData.components.length > 0) {
      const components = stepData.components.map((comp: any, j: number) => ({
        // Preserve component IDs coming from the editor so skipLogic
        // references (skipTo = component.id) remain stable across updates.
        id: comp.id,
        step_id: step.id,
        component_order: j + 1,
        type: comp.type,
        text: comp.text,
        level: comp.level,
        input_type: comp.inputType,
        src: comp.src,
        alt: comp.alt,
        link: comp.link,
        author: comp.author,
        color: comp.color,
        background_color: comp.backgroundColor,
        hover_color: comp.hoverColor,
        font_size: comp.fontSize,
        icon: comp.icon,
        text_align: comp.textAlign || 'left',
        options: comp.options ? JSON.stringify(comp.options) : null,
        option_icons: comp.optionIcons ? JSON.stringify(comp.optionIcons) : null,
        // Persist skip logic so it can be restored in the canvas
        skip_logic: comp.skipLogic ? JSON.stringify(comp.skipLogic) : null,
      }));

      const { error: componentsError } = await this.supabase
        .from('funnel_components')
        .insert(components);

      if (componentsError) throw componentsError;
    }
  }
}


private async buildFunnelWithDesign(funnelRow: any): Promise<IFunnel> {
  const { data: steps, error: stepsError } = await this.supabase
    .from('funnel_steps')
    .select('*')
    .eq('funnel_id', funnelRow.id)
    .order('step_order');

  if (stepsError) throw stepsError;

  const stepsWithComponents = await Promise.all(
    (steps || []).map(async (step) => {
      const { data: components, error: componentsError } = await this.supabase
        .from('funnel_components')
        .select('*')
        .eq('step_id', step.id)
        .order('component_order');

      if (componentsError) throw componentsError;

      return {
        id: step.id,
        title: step.title,
        stepType: step.step_type || undefined,
        components: (components || []).map(comp => ({
          id: comp.id,
          type: comp.type,
          text: comp.text,
          level: comp.level,
          inputType: comp.input_type,
          src: comp.src,
          alt: comp.alt,
          link: comp.link,
          author: comp.author,
          color: comp.color,
          backgroundColor: comp.background_color,
          hoverColor: comp.hover_color,
          fontSize: comp.font_size,
          icon: comp.icon,
          textAlign: comp.text_align || 'left',
          options: comp.options ? JSON.parse(comp.options) : undefined,
          optionIcons: comp.option_icons ? JSON.parse(comp.option_icons) : undefined,
          skipLogic: comp.skip_logic ? (typeof comp.skip_logic === 'string' ? JSON.parse(comp.skip_logic) : comp.skip_logic) : undefined,
        })),
      };
    })
  );

  // Fetch the design metadata separately if not already included
  let designMeta = funnelRow.funnel_design_meta?.[0] || funnelRow.funnel_design_meta;
  
  // If designMeta is not present or incomplete, fetch it directly
  if (!designMeta || typeof designMeta !== 'object') {
    const { data: metaData, error: metaError } = await this.supabase
      .from('funnel_design_meta')
      .select('*')
      .eq('funnel_id', funnelRow.id)
      .single();
    
    if (!metaError && metaData) {
      designMeta = metaData;
    }
  }

  const settings = designMeta ? {
    customUrl: designMeta.custom_url,
    privacyPolicy: designMeta.privacy_policy,
    privacyPolicyLink: designMeta.privacy_policy_link,
    privacyPolicyLinkText: designMeta.privacy_policy_link_text,  
    showLandingPage: designMeta.show_landing_page ?? true,
    showProgressBar: designMeta.show_progress_bar ?? true,
    nextButtonText: designMeta.next_button_text || 'Weiter',
    nextButtonColor: designMeta.next_button_color || '#10b981',
    nextButtonHoverColor: designMeta.next_button_hover_color || '#059669',
    previousButtonText: designMeta.previous_button_text || 'Zurück',
    previousButtonColor: designMeta.previous_button_color || '#6b7280',
    previousButtonHoverColor: designMeta.previous_button_hover_color || '#4b5563',
    // IMPORTANT: Include all submit button fields
    submitButtonText: designMeta.submit_button_text || 'Jetzt Absenden',
    submitButtonColor: designMeta.submit_button_color || '#10b981',
    submitButtonTextColor: designMeta.submit_button_text_color || '#ffffff',
    submitButtonHoverColor: designMeta.submit_button_hover_color || '#059669',
  } : {
    // Default settings if no metadata exists
    showLandingPage: true,
    showProgressBar: true,
    nextButtonText: 'Weiter',
    nextButtonColor: '#10b981',
    nextButtonHoverColor: '#059669',
    previousButtonText: 'Zurück',
    previousButtonColor: '#6b7280',
    previousButtonHoverColor: '#4b5563',
    submitButtonText: 'Jetzt Absenden',
    submitButtonColor: '#10b981',
    submitButtonTextColor: '#ffffff',
    submitButtonHoverColor: '#059669',
  };

  // Resolve advisor name based on funnel.user_id (safe fallback if user lookup fails)
  let advisorName: string | undefined;
  if (funnelRow.user_id) {
    const { data: user } = await this.supabase
      .from('users')
      .select('first_name, last_name')
      .eq('id', funnelRow.user_id)
      .single();

    if (user) {
      const first = user.first_name ?? '';
      const last = user.last_name ?? '';
      const full = `${first} ${last}`.trim();
      advisorName = full || undefined;
    }
  }

  return {
    id: funnelRow.id,
    name: funnelRow.name,
    description: funnelRow.description,
    status: funnelRow.status,
    createdAt: funnelRow.created_at,
    updatedAt: funnelRow.updated_at,
    publicLink: funnelRow.public_link,
    shortUrl: funnelRow.short_url,
    pipelineId: funnelRow.pipeline_id,
    pipelineName: funnelRow.pipeline_name,
    stageId: funnelRow.stage_id,
    stageName: funnelRow.stage_name,
    leads: funnelRow.leads || 0,
    views: funnelRow.views || 0,
    conversions: funnelRow.conversions || 0,
    conversionRate: parseFloat(funnelRow.conversion_rate) || 0,
    advisorName,
    userId: funnelRow.user_id,
    companyId: funnelRow.company_id,
    design: {
      steps: stepsWithComponents,
      settings: settings,
      templateUsed: designMeta?.template_used,
      lastModified: designMeta?.last_modified || funnelRow.updated_at,
    },
  };
}
  private generatePublicLink(): string {
    return `funnel-${uuidv4().split('-')[0]}-${Date.now()}`;
  }

  private generateShortUrl(): string {
    return Math.random().toString(36).substring(2, 8).toUpperCase();
  }
}