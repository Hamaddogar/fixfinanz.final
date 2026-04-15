import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  UseGuards,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiBody,
} from '@nestjs/swagger';
import { RatingsService } from './ratings.service';
import { CreateRatingDto } from './dto/create-rating.dto';
import { UpdateRatingDto } from './dto/update-rating.dto';
import { RatingResponseDto } from './dto/rating-response.dto';
import { AuthUser } from '../auth/decorators/auth-user.decorator';
import { IUser } from '@api/types/user.types';
import { AuthGuard } from '@api/auth/guards/auth.guard';
import { Query } from '@nestjs/common';
import {
  GetAdvisorRatingsDto,
  RatingSortOptions,
} from './dto/get-advisor-ratings.dto';
import { AdvisorRatingsOverviewDto } from './dto/advisor-ratings-overview.dto';
import { SetMetadata } from '@nestjs/common';

const Public = () => SetMetadata('isPublic', true);

@ApiTags('ratings')
@Controller('ratings')
@UseGuards(AuthGuard)
@ApiBearerAuth('access-token')
export class RatingsController {
  constructor(private readonly ratingsService: RatingsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new rating' })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'The rating has been successfully created.',
    type: RatingResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'Invalid input or user already rated this advisor.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Advisor or user not found.',
  })
  create(
    @Body() createRatingDto: CreateRatingDto,
    @AuthUser() user: IUser,
  ): Promise<RatingResponseDto> {
    return this.ratingsService.create(createRatingDto, user.id);
  }

  @Get()
  @ApiOperation({ summary: 'Get all ratings' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return all ratings.',
    type: [RatingResponseDto],
  })
  findAll(): Promise<RatingResponseDto[]> {
    return this.ratingsService.findAll();
  }

  @Get('my-reviews')
  @ApiOperation({
    summary: 'Get customer reviews',
    description:
      'Customers can view all their own submitted reviews. Returns reviews with advisor details.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Returns all reviews submitted by the logged-in customer.',
    type: [RatingResponseDto],
  })
  @ApiResponse({
    status: HttpStatus.UNAUTHORIZED,
    description: 'User not authenticated.',
  })
  findMyReviews(@AuthUser() user: IUser): Promise<RatingResponseDto[]> {
    return this.ratingsService.findByUser(user.id);
  }

  @Get('advisor/:advisorId')
  @Public()
  @ApiOperation({ summary: 'Get all ratings for a specific advisor (public)' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return all ratings for the specified advisor.',
    type: [RatingResponseDto],
  })
  findByAdvisor(
    @Param('advisorId') advisorId: string,
  ): Promise<RatingResponseDto[]> {
    return this.ratingsService.findByAdvisor(advisorId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a rating by id' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return the rating.',
    type: RatingResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Rating not found.',
  })
  findOne(@Param('id') id: string): Promise<RatingResponseDto> {
    return this.ratingsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a rating' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The rating has been successfully updated.',
    type: RatingResponseDto,
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Rating not found.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'You can only update your own ratings.',
  })
  update(
    @Param('id') id: string,
    @Body() updateRatingDto: UpdateRatingDto,
    @AuthUser() user: IUser,
  ): Promise<RatingResponseDto> {
    return this.ratingsService.update(id, updateRatingDto, user.id);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a rating' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'The rating has been successfully deleted.',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Rating not found.',
  })
  @ApiResponse({
    status: HttpStatus.BAD_REQUEST,
    description: 'You can only delete your own ratings.',
  })
  remove(@Param('id') id: string, @AuthUser() user: IUser): Promise<void> {
    return this.ratingsService.remove(id, user.id);
  }

  @Get('advisor/:advisorId/dashboard')
  @ApiOperation({ summary: 'Get advisor ratings overview with sorting' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Return advisor ratings overview',
    type: AdvisorRatingsOverviewDto,
  })
  findAdvisorRatingsOverview(
    @Param('advisorId') advisorId: string,
    @Query() query: GetAdvisorRatingsDto,
  ): Promise<AdvisorRatingsOverviewDto> {
    return this.ratingsService.getAdvisorRatingsWithOverview(
      advisorId,
      query.sort ?? RatingSortOptions.NEWEST,
    );
  }

  @Post('invite')
  @ApiOperation({ summary: 'Send review invitation to customer' })
  @ApiBody({
    type: () => require('./dto/send-invitation.dto').SendReviewInvitationDto,
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Invitation sent successfully',
  })
  @ApiResponse({
    status: HttpStatus.NOT_FOUND,
    description: 'Advisor or customer not found',
  })
  sendInvitation(
    @Body() dto: import('./dto/send-invitation.dto').SendReviewInvitationDto,
    @AuthUser() user: IUser,
  ) {
    return this.ratingsService.sendReviewInvitation(
      dto.advisor_id,
      dto.customer_id,
    );
  }

  @Get('invite/:token')
  @Public()
  @ApiOperation({
    summary: 'Track invitation open and validate token (public)',
    description:
      'Public endpoint to validate invitation token when customer opens email link. Returns whether token is valid.',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Invitation token validated',
    schema: {
      type: 'object',
      properties: {
        valid: { type: 'boolean', example: true },
        message: { type: 'string', example: 'Invitation is valid' },
      },
    },
  })
  trackInvitationOpen(@Param('token') token: string) {
    return this.ratingsService.trackInvitationOpen(token);
  }

  @Post('invite/:token/submit')
  @Public()
  @ApiOperation({ summary: 'Submit review from invitation link' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Review submitted successfully',
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        stars: { type: 'number', example: 5 },
        message: { type: 'string', example: 'Great service!' },
      },
    },
  })
  async submitReviewFromInvitation(
    @Param('token') token: string,
    @Body() body: { stars: number; message: string },
  ) {
    return this.ratingsService.submitReviewFromInvitation(
      token,
      body.stars,
      body.message,
    );
  }

  @Get('invitations/:advisorId')
  @ApiOperation({ summary: 'Get all invitations sent by advisor' })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'List of invitations',
  })
  getInvitations(@Param('advisorId') advisorId: string) {
    return this.ratingsService.getInvitationsByAdvisor(advisorId);
  }
}
