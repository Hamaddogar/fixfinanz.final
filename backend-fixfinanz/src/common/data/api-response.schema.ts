export const ApiSchemas = {
  signIn: {
    summary: 'User Login',
    body: {
      type: 'object',
      properties: {
        email: { type: 'string', example: 'cohober236@minduls.com' },
        password: { type: 'string', example: 'SecurePass123!' },
      },
      required: ['email', 'password'],
    },
    responsesArr: [
      {
        status: 200,
        description: 'Successful login',
        schema: {
          type: 'object',
          properties: {
            user: {
              type: 'object',
              properties: {
                id: { type: 'number', example: 2 },
                created_at: {
                  type: 'string',
                  format: 'date-time',
                  example: '2025-02-13T11:46:50.492Z',
                },
                updated_at: {
                  type: 'string',
                  format: 'date-time',
                  example: '2025-02-13T12:00:32.328Z',
                },
                deleted_at: { type: 'string', nullable: true, example: null },
                fName: { type: 'string', example: 'John' },
                lName: { type: 'string', example: 'Doe' },
                email: { type: 'string', example: 'cohober236@minduls.com' },
                status: { type: 'boolean', example: true },
                dob: { type: 'string', format: 'date', example: '1995-08-15' },
                gender: { type: 'string', example: 'Male' },
                roleId: { type: 'number', example: 1 },
                role: {
                  type: 'object',
                  properties: {
                    name: { type: 'string', example: 'user' },
                    permissions: {
                      type: 'string',
                      nullable: true,
                      example: null,
                    },
                  },
                },
                profile: { type: 'string', nullable: true, example: null },
              },
            },
            accessToken: {
              type: 'string',
              example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
            },
            message: { type: 'string', example: 'Sign-in successful.' },
          },
        },
      },
      {
        status: 422,
        description: 'Unprocessable Entity',
        content: {
          'application/json': {
            examples: {
              userNotFound: {
                summary: 'User Not Found',
                value: { status: 422, message: 'User not found.' },
              },
              emailNotVerified: {
                summary: 'Email Not Verified',
                value: { status: 422, message: 'Email is not verified yet.' },
              },
              invalidPassword: {
                summary: 'Invalid Password',
                value: { status: 422, message: 'Invalid password.' },
              },
            },
          },
        },
      },
      {
        status: 400,
        description: 'Bad Request (e.g., missing fields, invalid format)',
        schema: {
          type: 'object',
          properties: {
            status: { type: 'number', example: 400 },
            message: { type: 'string', example: 'Invalid request data.' },
          },
        },
      },
    ],
  },
  signUp: {
    summary: 'User Registration',

    body: {
      type: 'object',
      properties: {
        firstName: { type: 'string', example: 'John' },
        lastName: { type: 'string', example: 'Doe' },
        dob: { type: 'string', format: 'date', example: '1995-08-15' },
        gender: {
          type: 'string',
          enum: ['Male', 'Female', 'Other'],
          example: 'Male',
        },
        email: { type: 'string', example: 'johndoe@example.com' },
        password: { type: 'string', example: 'StrongPass@123' },
        roleId: {
          type: 'number',
          example: 1,
          description: '1 = User, 2 = Advisor',
        }, // Optional role ID
        address: { type: 'string', example: '123 Main St' },
        city: { type: 'string', example: 'New York' },
        state: { type: 'string', example: 'NY' },
        zip: { type: 'string', example: '10001' },
        sign: { type: 'string', example: 'User Signature' },
      },
      required: ['firstName', 'lastName', 'dob', 'gender', 'email', 'password'],
    },

    responsesArr: [
      {
        status: 200,
        description: 'User created successfully',
        content: {
          'application/json': {
            example: {
              status: 200,
              message: 'User created successfully.',
              accessToken: 'eyJhbGciOiJIUzI1N...', // JWT Token
              user: {
                id: 1,
                email: 'johndoe@example.com',
                firstName: 'John',
                lastName: 'Doe',
                dob: '1995-08-15',
                gender: 'Male',
                address: '123 Main St',
                city: 'New York',
                state: 'NY',
                zip: '10001',
                role: {
                  id: 1,
                  name: 'User',
                },
              },
            },
          },
        },
      },
      {
        status: 409,
        description: 'Conflict - Email already exists',
        content: {
          'application/json': {
            example: {
              status: 409,
              message: 'Email already exists.',
            },
          },
        },
      },
      {
        status: 400,
        description: 'Bad Request - Invalid input',
        content: {
          'application/json': {
            examples: {
              invalidEmail: {
                summary: 'Invalid Email Format',
                value: { status: 400, message: 'Invalid email format.' },
              },
              missingFields: {
                summary: 'Missing Required Fields',
                value: {
                  status: 400,
                  message:
                    'firstName, lastName, email, and password are required.',
                },
              },
            },
          },
        },
      },
    ],
  },
  forgetPasswordSendEmail: {
    summary: 'Forgot Password - Send Reset Email',

    body: {
      type: 'object',
      properties: {
        email: { type: 'string', example: 'johndoe@example.com' },
      },
      required: ['email'],
    },

    responsesArr: [
      {
        status: 200,
        description: 'Password reset email sent successfully',
        content: {
          'application/json': {
            example: {
              status: 200,
              message:
                'Reset password request sent successfully. Please check your email box.',
            },
          },
        },
      },
      {
        status: 422,
        description: 'Unprocessable Entity - User not found',
        content: {
          'application/json': {
            example: {
              status: 422,
              message: 'User not found.',
            },
          },
        },
      },
      {
        status: 400,
        description: 'Bad Request - Invalid input',
        content: {
          'application/json': {
            examples: {
              invalidEmail: {
                summary: 'Invalid Email Format',
                value: { status: 400, message: 'Invalid email format.' },
              },
              missingEmail: {
                summary: 'Email Field Required',
                value: { status: 400, message: 'Email is required.' },
              },
            },
          },
        },
      },
    ],
  },
  emailVerification: {
    summary: 'Email Verification',

    parameters: [
      {
        name: 'id',
        in: 'path',
        required: true,
        description: 'User ID',
        schema: {
          type: 'string',
          example: '2',
        },
      },
    ],

    responsesArr: [
      {
        status: 200,
        description: 'Email verification successful',
        content: {
          'application/json': {
            example: {
              status: 200,
              message: 'Email is verified successfully.',
            },
          },
        },
      },
      {
        status: 404,
        description: 'User not found',
        content: {
          'application/json': {
            example: {
              status: 404,
              message: 'User not found.',
            },
          },
        },
      },
      {
        status: 400,
        description: 'Bad Request - Invalid ID',
        content: {
          'application/json': {
            examples: {
              invalidId: {
                summary: 'Invalid ID Format',
                value: { status: 400, message: 'Invalid user ID format.' },
              },
              missingId: {
                summary: 'ID is required',
                value: { status: 400, message: 'User ID is required.' },
              },
            },
          },
        },
      },
    ],
  },
  createNewPassword: {
    summary: 'Create New Password',

    body: {
      type: 'object',
      properties: {
        token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsIn...' },
        password: { type: 'string', example: 'NewSecurePassword123!' },
      },
      required: ['token', 'password'],
    },

    responsesArr: [
      {
        status: 200,
        description: 'Password updated successfully',
        content: {
          'application/json': {
            example: {
              status: 200,
              message: 'Password updated successfully.',
            },
          },
        },
      },
      {
        status: 400,
        description: 'Invalid or Expired Token',
        content: {
          'application/json': {
            examples: {
              expiredToken: {
                summary: 'Token Expired',
                value: {
                  status: 400,
                  message: 'Token has expired. Please request a new one.',
                },
              },
              invalidToken: {
                summary: 'Invalid Token',
                value: {
                  status: 400,
                  message: 'Invalid token or other error occurred.',
                },
              },
            },
          },
        },
      },
      {
        status: 404,
        description: 'User not found',
        content: {
          'application/json': {
            example: {
              status: 404,
              message: 'User not found.',
            },
          },
        },
      },
      {
        status: 422,
        description: 'Password validation failed',
        content: {
          'application/json': {
            example: {
              status: 422,
              message: 'Password must be at least 8 characters long.',
            },
          },
        },
      },
    ],
  },
  changePassword: {
    summary: 'Change Password (Authenticated User)',

    body: {
      type: 'object',
      properties: {
        oldPassword: { type: 'string', example: 'OldSecurePassword!' },
        newPassword: { type: 'string', example: 'NewSecurePassword123!' },
      },
      required: ['oldPassword', 'newPassword'],
    },

    responsesArr: [
      {
        status: 200,
        description: 'Password updated successfully',
        content: {
          'application/json': {
            example: {
              status: 200,
              message: 'Password updated successfully.',
            },
          },
        },
      },
      {
        status: 400,
        description: 'Bad Request',
        content: {
          'application/json': {
            example: {
              status: 400,
              message: 'New password must be at least 8 characters long.',
            },
          },
        },
      },
      {
        status: 401,
        description: 'Unauthorized',
        content: {
          'application/json': {
            example: {
              status: 401,
              message: 'Unauthorized request. Please log in again.',
            },
          },
        },
      },
      {
        status: 404,
        description: 'User Not Found',
        content: {
          'application/json': {
            example: {
              status: 404,
              message: 'User not found.',
            },
          },
        },
      },
      {
        status: 422,
        description: 'Invalid Old Password',
        content: {
          'application/json': {
            example: {
              status: 422,
              message: 'Invalid password.',
            },
          },
        },
      },
    ],
  },
  getUsers: {
    summary: 'Get All Users',
    responsesArr: [
      {
        status: 200,
        description: 'Successfully retrieved users list',
        content: {
          'application/json': {
            example: {
              status: 200,
              users: [
                {
                  id: 1,
                  fName: 'John',
                  lName: 'Doe',
                  email: 'john.doe@example.com',
                  gender: 'Male',
                  dob: '1990-05-15',
                  status: true,
                  role: { name: 'Admin', permissions: ['READ', 'WRITE'] },
                },
                {
                  id: 2,
                  fName: 'Jane',
                  lName: 'Smith',
                  email: 'jane.smith@example.com',
                  gender: 'Female',
                  dob: '1992-08-20',
                  status: true,
                  role: { name: 'User', permissions: ['READ'] },
                },
              ],
            },
          },
        },
      },
      {
        status: 500,
        description: 'Internal Server Error',
        content: {
          'application/json': {
            example: {
              status: 500,
              message: 'An unexpected error occurred.',
            },
          },
        },
      },
    ],
  },
  deactivateUser: {
    summary: 'Deactivate User Account',
    parameters: [
      {
        name: 'id',
        in: 'path',
        required: true,
        schema: { type: 'integer' },
        description: 'ID of the user to deactivate',
        example: 1,
      },
    ],
    responsesArr: [
      {
        status: 200,
        description: 'User deactivated successfully',
        content: {
          'application/json': {
            example: {
              status: 200,
              message: 'User deactivated successfully.',
            },
          },
        },
      },
      {
        status: 404,
        description: 'User not found',
        content: {
          'application/json': {
            example: {
              status: 404,
              message: 'User not found',
            },
          },
        },
      },
      {
        status: 500,
        description: 'Internal Server Error',
        content: {
          'application/json': {
            example: {
              status: 500,
              message:
                'An unexpected error occurred while deactivating the user.',
            },
          },
        },
      },
    ],
  },
  updateProfile: {
    summary: 'Update User Profile',

    body: {
      type: 'object',
      properties: {
        firstName: { type: 'string', example: 'John' },
        lastName: { type: 'string', example: 'Doe' },
        dob: { type: 'string', format: 'date', example: '1995-08-15' },
        gender: {
          type: 'string',
          enum: ['Male', 'Female', 'Other'],
          example: 'Male',
        },
        phone: { type: 'string', example: '+1-555-555-5555' },
        address: { type: 'string', example: '123 Main St' },
        city: { type: 'string', example: 'New York' },
        state: { type: 'string', example: 'NY' },
        zip: { type: 'string', example: '10001' },
        country: { type: 'string', example: 'USA' },
        bio: {
          type: 'string',
          example: 'Software developer with 5 years of experience.',
        },
        sign: { type: 'string', example: 'User Signature' },
        marital_status: { type: 'string', example: 'Single' },
        language: { type: 'string', example: 'English' },
        education: {
          type: 'string',
          example: 'Bachelor’s in Computer Science',
        },
        monthly_income: {
          type: 'number',
          example: 5000.75,
          description: 'Income in USD, max 2 decimal places',
        },
      },
    },

    responsesArr: [
      {
        status: 200,
        description: 'Profile updated successfully',
        content: {
          'application/json': {
            example: {
              status: 200,
              message: 'Profile updated successfully.',
              profile: {
                id: 1,
                firstName: 'John',
                lastName: 'Doe',
                dob: '1995-08-15',
                gender: 'Male',
                phone: '+1-555-555-5555',
                address: '123 Main St',
                city: 'New York',
                state: 'NY',
                zip: '10001',
                country: 'USA',
                bio: 'Software developer with 5 years of experience.',
                marital_status: 'Single',
                language: 'English',
                education: 'Bachelor’s in Computer Science',
                monthly_income: 5000.75,
              },
            },
          },
        },
      },
      {
        status: 400,
        description: 'Bad Request - Invalid input',
        content: {
          'application/json': {
            examples: {
              invalidZip: {
                summary: 'Invalid Zip Code Format',
                value: { status: 400, message: 'Invalid zip code format.' },
              },
              invalidIncome: {
                summary: 'Invalid Monthly Income',
                value: {
                  status: 400,
                  message:
                    'Monthly income must be a number with up to 2 decimal places.',
                },
              },
            },
          },
        },
      },
      {
        status: 401,
        description: 'Unauthorized - User not logged in',
        content: {
          'application/json': {
            example: {
              status: 401,
              message: 'Unauthorized. Please log in to update your profile.',
            },
          },
        },
      },
      {
        status: 404,
        description: 'Not Found - User Profile Not Found',
        content: {
          'application/json': {
            example: {
              status: 404,
              message: 'User profile not found.',
            },
          },
        },
      },
    ],
  },
  updateProfileAvatar: {
    summary: 'Update Profile Avatar',
    requestBody: {
      required: true,
      content: {
        'multipart/form-data': {
          schema: {
            type: 'object',
            properties: {
              image: {
                type: 'string',
                format: 'binary',
                description: 'User avatar image file (JPG, JPEG, PNG, GIF)',
              },
            },
          },
        },
      },
    },
    responsesArr: [
      {
        status: 200,
        description: 'Profile Avatar updated successfully',
        content: {
          'application/json': {
            example: {
              status: 200,
              message: 'Profile Avatar is updated successfully.',
              avatarPath: 'uploads/image-1700000000000-123456789.jpg',
            },
          },
        },
      },
      {
        status: 400,
        description: 'Invalid file format or file too large',
        content: {
          'application/json': {
            example: {
              status: 400,
              message:
                'Only image files (JPG, JPEG, PNG, GIF) under 1MB are allowed.',
            },
          },
        },
      },
      {
        status: 404,
        description: 'Profile not found',
        content: {
          'application/json': {
            example: {
              status: 404,
              message: 'Profile for user ID 1 not found',
            },
          },
        },
      },
      {
        status: 500,
        description: 'Internal Server Error',
        content: {
          'application/json': {
            example: {
              status: 500,
              message: 'An unexpected error occurred.',
            },
          },
        },
      },
    ],
  },
  getProfile: {
    summary: 'Get User Profile',
    responsesArr: [
      {
        status: 200,
        description: 'Successfully retrieved user profile',
        content: {
          'application/json': {
            example: {
              status: 200,
              profile: {
                id: 1,
                firstName: 'John',
                lastName: 'Doe',
                dob: '1990-05-15',
                gender: 'Male',
                phone: '+123456789',
                city: 'New York',
                state: 'NY',
                country: 'USA',
                address: '123 Main St',
                zip: '10001',
                bio: 'Software Engineer',
                sign: 'User Signature',
                marital_status: 'Single',
                monthly_income: 5000.75,
                monthly_expense: 2500.5,
                living_situation: 'Renting',
                employer: 'Tech Corp',
                employer_status: 'Employed',
                language: 'English',
                education: 'Bachelor’s Degree',
                avatar: 'https://example.com/avatar.jpg',
              },
            },
          },
        },
      },
      {
        status: 404,
        description: 'Profile not found',
        content: {
          'application/json': {
            example: {
              status: 404,
              message: 'Profile for user ID 1 not found',
            },
          },
        },
      },
      {
        status: 500,
        description: 'Internal Server Error',
        content: {
          'application/json': {
            example: {
              status: 500,
              message: 'An unexpected error occurred.',
            },
          },
        },
      },
    ],
  },
};
