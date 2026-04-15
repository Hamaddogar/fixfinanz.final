import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';

@Injectable()
export class DemoTypesService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey = this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  async getAllDemoTypes() {
    const { data, error } = await this.supabase
      .from('demo_types')
      .select('*')
      .order('name', { ascending: true });

    if (error) throw error;
    return data;
  }

  async createDemoType(createDto: any) {
    const { data, error } = await this.supabase
      .from('demo_types')
      .insert([
        {
          name: createDto.name,
          firstname_lastname: createDto.firstname_lastname,
          email: createDto.email,
          mobile_phone: createDto.mobile_phone,
          office_phone: createDto.office_phone,
          company_name: createDto.company_name,
          answer_options: createDto.answer_options,
          customer_type: createDto.customer_type,
        },
      ])
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async updateDemoType(id: string, updateDto: any) {
    const { data, error } = await this.supabase
      .from('demo_types')
      .update({
        name: updateDto.name,
        firstname_lastname: updateDto.firstname_lastname,
        email: updateDto.email,
        mobile_phone: updateDto.mobile_phone,
        office_phone: updateDto.office_phone,
        company_name: updateDto.company_name,
        answer_options: updateDto.answer_options,
        customer_type: updateDto.customer_type,
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async deleteDemoType(id: string) {
    const { error } = await this.supabase
      .from('demo_types')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return { message: 'Demo type deleted successfully' };
  }
}
