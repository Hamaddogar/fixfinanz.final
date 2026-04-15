import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { ApiCustomResponse } from 'src/common/decorators/api-decorator';
import { apiWrapper } from 'src/common/globalErrorHandlerClass';
import { ProfileDto } from './dto';
import { ProfileService } from './profile.service';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { existsSync, mkdirSync } from 'fs';
import { extname } from 'path';
import { getId } from 'src/common/decorators/getUserIdThroughToken.decorator';

@Controller('auth')
@Controller('profile')
export class ProfileController {
  constructor(private profielSevice: ProfileService) {}
  @Put()
  @HttpCode(200)
  @ApiCustomResponse('updateProfile')
  updateProfile(
    @getId('give me id') id: number,
    @Body() profileDto: ProfileDto,
  ) {
    return apiWrapper(() => this.profielSevice.updateProfile(id, profileDto));
  }
  @Get()
  @HttpCode(200)
  @ApiCustomResponse('getProfile')
  getProfile(@getId('give me id') id: number) {
    return apiWrapper(() => this.profielSevice.getProfile(id));
  }

  @Post('/chage-avatar')
  @HttpCode(200)
  @ApiCustomResponse('updateProfileAvatar')
  @UseInterceptors(
    FileInterceptor('image', {
      storage: diskStorage({
        destination: (req, file, cb) => {
          const uploadPath = './uploads'; // Use /tmp/uploads as the directory
          if (!existsSync(uploadPath)) {
            mkdirSync(uploadPath, { recursive: true });
          }
          cb(null, uploadPath);
        }, // Define the upload path
        filename: (req, file, cb) => {
          const uniqueSuffix =
            Date.now() + '-' + Math.round(Math.random() * 1e9);
          const fileExt = extname(file.originalname);
          cb(null, `${file.fieldname}-${uniqueSuffix}${fileExt}`);
        },
      }),
      limits: { fileSize: 1e6 }, // 1 MB file size limit
      fileFilter: (req, file, cb) => {
        if (file.mimetype.match(/\/(jpg|jpeg|png|gif)$/)) {
          cb(null, true); // Accept file
        } else {
          cb(new Error('Only image files are allowed!'), false); // Reject file
        }
      },
    }),
  )
  updateProfileAvatar(
    @getId('give me id') id: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    const filePath = file ? `uploads/${file.filename}` : null;
    // Add null check before calling the service
    if (filePath) {
      return apiWrapper(() =>
        this.profielSevice.updateProfileAvatar(id, filePath),
      );
    }
    // Handle the case when filePath is null
    throw new Error('File path is required');
  }
}
