import { Injectable } from '@nestjs/common';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseService {
  private supabase: SupabaseClient;

  constructor() {
    if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
      throw new Error(
        'SUPABASE_URL or SUPABASE_ANON_KEY environment variable is not set',
      );
    }
    this.supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_ANON_KEY,
    );
  }

  getClient(): SupabaseClient {
    return this.supabase;
  }

  async getUserByEmail(email: string) {
    const { data, error } = await this.supabase
      .from('users')
      .select(
        `
        *,
        role:role_id (
          name,
          permissions
        ),
        profile:profiles (*)
      `,
      )
      .eq('email', email)
      .single();

    if (error) throw error;
    return data;
  }

  async getUserById(id: number) {
    const { data, error } = await this.supabase
      .from('users')
      .select(
        `
        *,
        role:role_id (
          name,
          permissions
        ),
        profile:profiles (*)
      `,
      )
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  }

  async createUser(userData: any) {
    // First create the user
    const { data: user, error: userError } = await this.supabase
      .from('users')
      .insert({
        email: userData.email,
        hash: userData.hash,
        role_id: userData.roleId,
        status: userData.status || false,
        google_id: userData.googleId,
      })
      .select()
      .single();

    if (userError) throw userError;

    // Then create the profile
    const { data: profile, error: profileError } = await this.supabase
      .from('profiles')
      .insert({
        user_id: user.id,
        first_name: userData.firstName,
        last_name: userData.lastName,
        dob: userData.dob,
        gender: userData.gender,
        address: userData.address,
        city: userData.city,
        state: userData.state,
        zip: userData.zip,
        sign: userData.sign,
        avatar: userData.avatar,
      })
      .select()
      .single();

    if (profileError) throw profileError;

    // Return the complete user data
    return {
      ...user,
      profile,
      role: await this.getRoleById(user.role_id),
    };
  }

  async updateUser(id: number, updateData: any) {
    const { data, error } = await this.supabase
      .from('users')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async verifyUserEmail(id: number) {
    const { data, error } = await this.supabase
      .from('users')
      .update({ status: true })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async getAllUsers() {
    const { data, error } = await this.supabase.from('users').select(`
        *,
        role:role_id (
          name,
          permissions
        ),
        profile:profiles (*)
      `);

    if (error) throw error;
    return data;
  }

  private async getRoleById(roleId: number) {
    const { data, error } = await this.supabase
      .from('role')
      .select('*')
      .eq('id', roleId)
      .single();

    if (error) throw error;
    return data;
  }
}
