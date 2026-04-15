import { Injectable, NotFoundException } from '@nestjs/common';
import { ProfileDto } from './dto';
import { PrismaService } from 'src/prisma/prisma.service';
import { Decimal } from '@prisma/client/runtime/library';
import { response } from 'src/common/types';

@Injectable()
export class ProfileService {
  constructor(private prisma: PrismaService) {}
  async checkProfileAvailibilty(userId: number) {
    const existingProfile = await this.prisma.profile.findUnique({
      where: { userId },
    });

    if (!existingProfile) {
      throw new NotFoundException(`Profile for user ID ${userId} not found`);
    }
    return existingProfile;
  }
  async getProfile(userId: number): Promise<response & { profile?: any }> {
    const profile = await this.checkProfileAvailibilty(userId);

    return { status: 200, profile, message: 'Profile data.' };
  }
  async updateProfile(
    id: number,
    profileDto: ProfileDto,
  ): Promise<response & { profile?: any }> {
    // Check if the profile exists
    const userId = Number(id);
    // Ensure decimal values are properly formatted
    if (profileDto.monthly_income !== undefined) {
      profileDto.monthly_income = parseFloat(
        profileDto.monthly_income.toFixed(2),
      );
    }
    if (profileDto.monthly_expense !== undefined) {
      profileDto.monthly_expense = parseFloat(
        profileDto.monthly_expense.toFixed(2),
      );
    }
    await this.checkProfileAvailibilty(userId);

    // Update the profile
    const profile = await this.prisma.profile.update({
      where: { userId },
      data: profileDto,
    });

    return {
      status: 200,
      profile,
      message: 'Profile is updated successfully.',
    };
  }
  async updateProfileAvatar(userId: number, path: string): Promise<response> {
    await this.checkProfileAvailibilty(userId);
    // Update the profile
    await this.prisma.profile.update({
      where: { userId },
      data: { avatar: path },
    });

    return { status: 200, message: 'Profile Avatar is updated successfully.' };
  }
}
