import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { UserRole } from '@api/types/user.types';
import { isFinancialAdvisorRole } from '@api/types/role-helpers';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient, createClient } from '@supabase/supabase-js';
import {
  SendMessageDto,
  SendMessageFromProfileDto,
  MarkMessagesAsReadDto,
} from './dto/Message.dto';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class MessagesService {
  private readonly supabase: SupabaseClient;

  constructor(private configService: ConfigService) {
    const supabaseUrl = this.configService.getOrThrow<string>('SUPABASE_URL');
    const supabaseServiceKey =
      this.configService.getOrThrow<string>('SUPABASE_SECRET');
    this.supabase = createClient(supabaseUrl, supabaseServiceKey);
  }

  /**
   * Send a message from authenticated user
   */
  async sendMessage(senderId: string, dto: SendMessageDto) {
    try {
        console.log(`Sending message from user ${senderId} to ${dto.receiver_id}`);

      // Verify receiver exists and get role
      const { data: receiver, error: receiverError } = await this.supabase
        .from('users')
          .select('id, first_name, last_name, avatar_url, role')
        .eq('id', dto.receiver_id)
        .single();

      if (receiverError || !receiver) {
        throw new NotFoundException('Receiver not found');
      }
      
      // Get sender's role
      const { data: sender, error: senderError } = await this.supabase
        .from('users')
        .select('role')
        .eq('id', senderId)
        .single();
      
      if (senderError || !sender) {
        throw new NotFoundException('Sender not found');
      }
      
      // Prevent financial advisors from messaging other financial advisors
      if (sender.role === 'financial-advisor' && receiver.role === 'financial-advisor') {
        throw new BadRequestException(
          'Financial advisors cannot send messages to other financial advisors'
        );
      }

      // Get or create conversation
      const conversation = await this.getOrCreateConversation(
        senderId,
        dto.receiver_id,
      );

      // Create message
      const { data: message, error: messageError } = await this.supabase
        .from('messages')
        .insert([
          {
            conversation_id: conversation.id,
            sender_id: senderId,
            receiver_id: dto.receiver_id,
            content: dto.content,
            message_type: dto.message_type || 'text',
            is_read: false,
          },
        ])
        .select(
          `
          *,
          sender:users!messages_sender_id_fkey(id, first_name, last_name, avatar_url),
          receiver:users!messages_receiver_id_fkey(id, first_name, last_name, avatar_url)
        `,
        )
        .single();

      if (messageError) throw messageError;

      // Update conversation's last message and timestamp
      await this.supabase
        .from('conversations')
        .update({
          last_message_id: message.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', conversation.id);

        // Add user to advisor's pipeline (same as guest users)
        await this.addUserToAdvisorPipeline(senderId, dto.receiver_id);

        console.log(`Message sent successfully: ${message.id}`);
      return message;
    } catch (error) {
      console.error('Error sending message:', error);
      throw error;
    }
  }

  /**
   * Send message from profile (guest or authenticated user) - UPDATED
   */
  async sendMessageFromProfile(
    dto: SendMessageFromProfileDto,
    senderId?: string,
  ) {
    try {
        console.log(`Sending message from profile, senderId: ${senderId}, advisor: ${dto.advisor_id}`);

      // Verify advisor exists
      const { data: advisor, error: advisorError } = await this.supabase
        .from('users')
          .select('id, first_name, last_name, email, avatar_url, role')
        .eq('id', dto.advisor_id)
        .single();

      if (advisorError || !advisor) {
        throw new NotFoundException('Advisor not found');
      }

      let actualSenderId: string;
        let isNewUser = false;

      // If senderId exists (authenticated user), check if they're a financial advisor
      if (senderId) {
        const { data: senderUser, error: senderCheckError } = await this.supabase
          .from('users')
          .select('role')
          .eq('id', senderId)
          .single();
        
        if (!senderCheckError && senderUser && 
            senderUser.role === 'financial-advisor' && 
            advisor.role === 'financial-advisor') {
          throw new BadRequestException(
            'Financial advisors cannot send messages to other financial advisors'
          );
        }
      }

      // If no senderId (guest user), register the user
      if (!senderId) {
        if (!dto.email || !dto.first_name || !dto.last_name) {
          throw new BadRequestException(
            'Email, first name, and last name are required for guest users',
          );
        }

          // Register new guest user
          actualSenderId = await this.registerGuestUser({
              first_name: dto.first_name,
              last_name: dto.last_name,
              email: dto.email,
              phone: dto.phone,
              advisor_id: dto.advisor_id,
          });
          isNewUser = true;
          console.log(`Registered new guest user: ${actualSenderId}`);
      } else {
          // Existing logged-in user - use existing ID
        actualSenderId = senderId;

          // Verify the existing user
          const { data: existingUser, error: userError } = await this.supabase
              .from('users')
              .select('id, first_name, last_name, email, avatar_url')
              .eq('id', senderId)
              .single();

          if (userError || !existingUser) {
              throw new NotFoundException('User not found');
          }

          console.log(`Using existing user: ${existingUser.first_name} ${existingUser.last_name} (${existingUser.email})`);
      }

      // Get or create conversation
      const conversation = await this.getOrCreateConversation(
        actualSenderId,
        dto.advisor_id,
      );

      // Create message
      const { data: message, error: messageError } = await this.supabase
        .from('messages')
        .insert([
          {
            conversation_id: conversation.id,
            sender_id: actualSenderId,
            receiver_id: dto.advisor_id,
            content: dto.content,
            message_type: dto.message_type || 'text',
            is_read: false,
          },
        ])
        .select(
          `
          *,
          sender:users!messages_sender_id_fkey(id, first_name, last_name, avatar_url),
          receiver:users!messages_receiver_id_fkey(id, first_name, last_name, avatar_url)
        `,
        )
        .single();

      if (messageError) throw messageError;

      // Update conversation's last message
      await this.supabase
        .from('conversations')
        .update({
          last_message_id: message.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', conversation.id);

        // Add guest users (non-authenticated) to advisor's profile pipeline so they
        // appear as new leads. For authenticated users (logged-in customers), we
        // now defer advisor reassignment and pipeline placement to the dedicated
        // transfer-approval flow in the admin chat.
        if (!senderId) {
          await this.addUserToAdvisorPipeline(actualSenderId, dto.advisor_id);
        }

        console.log(`Message from profile sent successfully: ${message.id}, isNewUser: ${isNewUser}`);
      return message;
    } catch (error) {
      console.error('Error sending message from profile:', error);
      throw error;
    }
  }

    /**
     * Add user to advisor's pipeline (works for both new and existing users)
     */
    private async addUserToAdvisorPipeline(customerId: string, advisorId: string): Promise<void> {
        try {
            console.log(`Adding user ${customerId} to advisor ${advisorId}'s pipeline`);

            // Check if already in pipeline
            const { data: existingCustomer } = await this.supabase
                .from('customers')
                .select('id')
                .eq('user_id', customerId)
                .eq('consultant_id', advisorId)
                .single();

            if (existingCustomer) {
                console.log(`User ${customerId} already in pipeline for advisor ${advisorId}`);
                return;
            }

            // Get or create profile pipeline for advisor
            const { pipeline, stage } = await this.getOrCreateProfilePipeline(advisorId);

            // Add to customers table
            const { error: customerError } = await this.supabase
                .from('customers')
                .insert([
                    {
                        user_id: customerId,
                        consultant_id: advisorId,
                        created_at: new Date().toISOString(),
                    },
                ]);

            if (customerError) {
                // If already exists, just continue
                if (customerError.code === '23505') { // Unique violation
                    console.log(`Customer relationship already exists for user ${customerId} and advisor ${advisorId}`);
                    return;
                }
                throw customerError;
            }

            // Add to customer_stage table
            const { error: stageError } = await this.supabase
                .from('customer_stage')
                .insert([
                    {
                        customer_id: customerId,
                        stage_id: stage.id,
                        created_at: new Date().toISOString(),
                    },
                ]);

            if (stageError) {
                // If already exists, just continue
                if (stageError.code === '23505') {
                    console.log(`Customer already in stage for user ${customerId}`);
                    return;
                }
                throw stageError;
            }

            console.log(`Successfully added user ${customerId} to advisor ${advisorId}'s pipeline`);
        } catch (error) {
            console.error('Error adding user to advisor pipeline:', error);
            // Don't throw error here - we don't want to fail the message if pipeline fails
        }
    }

  /**
   * Register a guest user and add them to advisor's pipeline
   */
  private async registerGuestUser(data: {
    first_name: string;
    last_name: string;
    email: string;
    phone?: string;
    advisor_id: string;
  }): Promise<string> {
    try {
        console.log(`Registering guest user: ${data.first_name} ${data.last_name} (${data.email})`);

        // Check if user already exists by email
        const { data: existingUser } = await this.supabase
            .from('users')
            .select('id, first_name, last_name, avatar_url')
            .eq('email', data.email)
            .single();

        if (existingUser) {
            console.log(`User already exists with email ${data.email}, using existing user ID: ${existingUser.id}`);
            return existingUser.id;
        }

      // Create user in auth
      const { data: authData, error: authError } =
        await this.supabase.auth.admin.createUser({
          email: data.email,
          email_confirm: true, // Auto-confirm for guest users
          user_metadata: {
            first_name: data.first_name,
            last_name: data.last_name,
            phone: data.phone,
          },
        });

      if (authError) {
          console.error('Error creating auth user:', authError);
        throw authError;
      }

      const userId = authData.user.id;
        console.log(`Created auth user: ${userId}`);

      // Create user in users table
      const { error: userError } = await this.supabase.from('users')
      .insert([{
          id: userId,
          first_name: data.first_name,
          last_name: data.last_name,
          email: data.email,
          phone: data.phone,
          lead_email: data.email,
          lead_phone: data.phone,
          // role: 'user',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ]);

        if (userError) {
            console.error('Error creating user record:', userError);
            throw userError;
        }
        console.log('User profile created successfully',{
          id: userId,
          first_name: data.first_name,
          last_name: data.last_name,
          email: data.email,
          phone: data.phone,
          lead_email: data.email,
          lead_phone: data.phone,
          // role: 'user',
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });

        console.log(`Successfully registered guest user: ${data.first_name} ${data.last_name} (${data.email})`);
      return userId;
    } catch (error) {
      console.error('Error registering guest user:', error);
      throw error;
    }
  }

  /**
   * Get or create profile pipeline for advisor
   */
  private async getOrCreateProfilePipeline(advisorId: string): Promise<{
    pipeline: any;
    stage: any;
  }> {
      console.log(`Getting/creating profile pipeline for advisor: ${advisorId}`);

    // Check if profile pipeline exists
    const { data: existingPipeline } = await this.supabase
      .from('pipelines')
      .select('*, stages(*)')
      .eq('user_id', advisorId)
      .eq('type', 'profile')
      .eq('is_deleted', false)
      .single();

    if (existingPipeline && existingPipeline.stages?.length > 0) {
      // Find Standard stage or return first stage
      const standardStage =
        existingPipeline.stages.find(
          (s: any) => s.name.toLowerCase() === 'standard',
        ) || existingPipeline.stages[0];

        console.log(`Found existing pipeline: ${existingPipeline.id}, stage: ${standardStage.id}`);
      return {
        pipeline: existingPipeline,
        stage: standardStage,
      };
    }

    // Create new profile pipeline
    const { data: newPipeline, error: pipelineError } = await this.supabase
      .from('pipelines')
      .insert([
        {
          user_id: advisorId,
          name: 'Profile Leads',
          type: 'profile',
          source: 'profile',
          slug: uuidv4(),
          is_deleted: false,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
        },
      ])
      .select()
      .single();

    if (pipelineError) throw pipelineError;

    // Create Standard stage
    const { data: newStage, error: stageError } = await this.supabase
      .from('stages')
      .insert([
        {
          pipeline_id: newPipeline.id,
          name: 'Standard',
          color: '#3B82F6',
          position: 0,
          is_deleted: false,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
        },
      ])
      .select()
      .single();

    if (stageError) throw stageError;

      console.log(`Created new pipeline: ${newPipeline.id}, stage: ${newStage.id}`);
    return {
      pipeline: newPipeline,
      stage: newStage,
    };
  }

  /**
   * Get or create conversation between two users
   */
  private async getOrCreateConversation(
    customerId: string,
    advisorId: string,
  ): Promise<any> {
      console.log(`Getting/creating conversation between customer ${customerId} and advisor ${advisorId}`);

      // Check if conversation exists (both directions)
    const { data: existingConversation } = await this.supabase
      .from('conversations')
      .select('*')
      .or(`and(customer_id.eq.${customerId},advisor_id.eq.${advisorId}),and(customer_id.eq.${advisorId},advisor_id.eq.${customerId})`)
      .single();

    if (existingConversation) {
        console.log(`Found existing conversation: ${existingConversation.id}`);
      return existingConversation;
    }

    // Create new conversation
    const { data: newConversation, error } = await this.supabase
      .from('conversations')
      .insert([
        {
          customer_id: customerId,
          advisor_id: advisorId,
          last_message_id: null,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      ])
      .select()
      .single();

      if (error) {
          console.error('Error creating conversation:', error);
          throw error;
      }

      console.log(`Created new conversation: ${newConversation.id}`);
    return newConversation;
  }

  /**
   * Get all conversations for a user - ENHANCED
   */
  async getConversations(userId: string) {
    try {
        console.log(`Fetching conversations for user: ${userId}`);

        // Get conversations where user is either customer or advisor
      const { data: conversations, error: convError } = await this.supabase
        .from('conversations')
        .select(`
          *,
          customer:users!conversations_customer_id_fkey(id, first_name, last_name, avatar_url),
          advisor:users!conversations_advisor_id_fkey(id, first_name, last_name, avatar_url)
        `)
        .or(`customer_id.eq.${userId},advisor_id.eq.${userId}`)
        .order('updated_at', { ascending: false });

        if (convError) {
            console.error('Error fetching conversations:', convError);
            throw convError;
        }

        console.log(`Found ${conversations?.length || 0} conversations`);

      if (!conversations || conversations.length === 0) {
        return [];
      }

        // Get detailed information for each conversation
      const conversationsWithDetails = await Promise.all(
        conversations.map(async (conv) => {
            try {
              // Get last message
              const { data: lastMessage } = await this.supabase
                  .from('messages')
                  .select('*')
                  .eq('conversation_id', conv.id)
                  .order('created_at', { ascending: false })
                  .limit(1)
                  .single();

              // Get unread count
              const { data: unreadMessages } = await this.supabase
                  .from('messages')
                  .select('id')
                  .eq('conversation_id', conv.id)
                  .eq('receiver_id', userId)
                  .eq('is_read', false);

              const unreadCount = unreadMessages?.length || 0;

              // Determine user role and participants
              const isCustomer = conv.customer_id === userId;
              const otherParticipant = isCustomer ? conv.advisor : conv.customer;
              const currentUser = isCustomer ? conv.customer : conv.advisor;

              console.log(`Processed conversation ${conv.id}:`, {
                  isCustomer,
                  currentUser: currentUser?.first_name,
                  otherParticipant: otherParticipant?.first_name,
                  unreadCount,
                  hasLastMessage: !!lastMessage
              });

              return {
                id: conv.id,
                customer_id: conv.customer_id,
                advisor_id: conv.advisor_id,
                last_message: lastMessage || null,
                unread_count: unreadCount,
                created_at: conv.created_at,
                updated_at: conv.updated_at,
                // Participants array for frontend
                participants: [
                    {
                        id: currentUser?.id,
                        first_name: currentUser?.first_name,
                        last_name: currentUser?.last_name,
                        avatar_url: currentUser?.avatar_url,
                    },
                    {
                        id: otherParticipant?.id,
                        first_name: otherParticipant?.first_name,
                        last_name: otherParticipant?.last_name,
                        avatar_url: otherParticipant?.avatar_url,
                    }
                ].filter(p => p.id), // Remove any null participants
                // Keep original user objects for compatibility
                customer: conv.customer,
                advisor: conv.advisor
            };
          } catch (error) {
              console.error(`Error processing conversation ${conv.id}:`, error);
              return null;
          }
        })
      );

        // Filter out any failed conversations
        const validConversations = conversationsWithDetails.filter(conv => conv !== null);
        console.log(`Returning ${validConversations.length} valid conversations`);

        return validConversations;
    } catch (error) {
        console.error('Error in getConversations:', error);
      throw error;
    }
  }

  /**
   * Get messages in a conversation
   */
  async getConversationMessages(conversationId: string, userId: string) {
    try {
        console.log(`Fetching messages for conversation: ${conversationId}, user: ${userId}`);

      // Verify user is participant
      const { data: conversation } = await this.supabase
        .from('conversations')
        .select('*')
        .eq('id', conversationId)
        .single();

      if (
        !conversation ||
        (conversation.customer_id !== userId && conversation.advisor_id !== userId)
      ) {
        throw new NotFoundException('Conversation not found');
      }

      const { data, error } = await this.supabase
        .from('messages')
        .select(`
          *,
          sender:users!messages_sender_id_fkey(id, first_name, last_name, avatar_url, role),
          receiver:users!messages_receiver_id_fkey(id, first_name, last_name, avatar_url, role)
        `)
        .eq('conversation_id', conversationId)
        .order('created_at', { ascending: true });

      if (error) throw error;

        console.log(`Found ${data?.length || 0} messages for conversation ${conversationId}`);
      return data || [];
    } catch (error) {
      console.error('Error fetching conversation messages:', error);
      throw error;
    }
  }

  /**
   * Mark messages as read in a conversation
   */
  async markMessagesAsRead(conversationId: string, userId: string) {
    try {
        console.log(`Marking messages as read for conversation: ${conversationId}, user: ${userId}`);

      // Verify user is participant
      const { data: conversation } = await this.supabase
        .from('conversations')
        .select('*')
        .eq('id', conversationId)
        .single();

      if (
        !conversation ||
        (conversation.customer_id !== userId && conversation.advisor_id !== userId)
      ) {
        throw new NotFoundException('Conversation not found');
      }

      const { error } = await this.supabase
        .from('messages')
        .update({ is_read: true })
        .eq('conversation_id', conversationId)
        .eq('receiver_id', userId)
        .eq('is_read', false);

      if (error) throw error;

        console.log(`Successfully marked messages as read for conversation: ${conversationId}`);
      return { success: true, message: 'Messages marked as read' };
    } catch (error) {
      console.error('Error marking messages as read:', error);
      throw error;
    }
  }

  /**
   * Add a user to the advisor's public profile pipeline without touching the
   * core customer relationship. Used when an advisor accepts a transfer
   * request so the user/CEO (and optionally their employees) appear as new
   * leads in the advisor's "Profile Leads" pipeline.
   */
  private async addUserToProfilePipeline(
    customerId: string,
    advisorId: string,
  ): Promise<void> {
    try {
      console.log(
        `Adding user ${customerId} to advisor ${advisorId}'s profile pipeline`,
      );

      // Ensure the advisor has a profile pipeline + Standard stage
      const { stage } = await this.getOrCreateProfilePipeline(advisorId);

      // Check if the user is already in this specific stage
      const { data: existingStage, error: existingStageError } =
        await this.supabase
          .from('customer_stage')
          .select('id')
          .eq('customer_id', customerId)
          .eq('stage_id', stage.id)
          .maybeSingle();

      if (existingStageError && existingStageError.code !== 'PGRST116') {
        throw existingStageError;
      }

      if (existingStage) {
        console.log(
          `User ${customerId} already has a stage entry for profile pipeline stage ${stage.id}`,
        );
        return;
      }

      const nowIso = new Date().toISOString();
      const { error: insertError } = await this.supabase
        .from('customer_stage')
        .insert([
          {
            customer_id: customerId,
            stage_id: stage.id,
            created_at: nowIso,
            updated_at: nowIso,
          },
        ]);

      if (insertError) {
        // If it's a unique violation, treat as non-fatal (already present)
        if (insertError.code === '23505') {
          console.log(
            `User ${customerId} already present in profile pipeline stage ${stage.id} (unique violation)`,
          );
          return;
        }
        throw insertError;
      }

      console.log(
        `Successfully added user ${customerId} to advisor ${advisorId}'s profile pipeline stage ${stage.id}`,
      );
    } catch (error) {
      console.error('Error adding user to profile pipeline:', error);
      // We intentionally do not throw here so that transfer-acceptance can
      // succeed even if the pipeline write fails.
    }
  }

  /**
   * Accept or reject a transfer request that was initiated via a
   * `sendMessageFromProfile` call with `message_type = "transfer_request"`.
   *
   * - Only the target financial advisor (conversation.advisor_id) may process
   *   a given request.
   * - On accept:
   *   - Normal users are reassigned to the new advisor.
   *   - CEOs are reassigned together with all employees in their
   *     ceo_companies.*
   *   - All affected users are added to the advisor's public profile pipeline.
   *   - A structured notification is stored in customers.additional_data so the
   *     customer dashboard can show an info box.
   * - On reject:
   *   - No reassignment occurs; only the notification is stored.
   */
  async handleTransferRequestDecision(
    messageId: string,
    advisorId: string,
    decision: 'accept' | 'reject',
  ): Promise<{
    success: boolean;
    decision: 'accept' | 'reject';
  }> {
    try {
      console.log(
        `Processing transfer request ${messageId} as ${decision} by advisor ${advisorId}`,
      );

      // Validate advisor user & ensure they are some type of financial advisor
      const { data: advisorUser, error: advisorUserError } = await this.supabase
        .from('users')
        .select('id, role, first_name, last_name')
        .eq('id', advisorId)
        .single();

      if (advisorUserError || !advisorUser) {
        throw new NotFoundException('Advisor not found');
      }

      if (!isFinancialAdvisorRole(advisorUser.role)) {
        throw new ForbiddenException(
          'Only financial advisors can process transfer requests',
        );
      }

      // Load the transfer request message
      const { data: message, error: messageError } = await this.supabase
        .from('messages')
        .select('id, conversation_id, sender_id, receiver_id, message_type, content')
        .eq('id', messageId)
        .single();

      if (messageError || !message) {
        throw new NotFoundException('Transfer request message not found');
      }

      if (message.message_type !== 'transfer_request') {
        throw new BadRequestException(
          'Selected message is not a transfer request',
        );
      }

      // Load the conversation to resolve the customer & advisor linkage
      const { data: conversation, error: convError } = await this.supabase
        .from('conversations')
        .select('id, customer_id, advisor_id')
        .eq('id', message.conversation_id)
        .single();

      if (convError || !conversation) {
        throw new NotFoundException('Conversation not found for this message');
      }

      if (conversation.advisor_id !== advisorId) {
        throw new ForbiddenException(
          'You are not allowed to process transfer requests for this conversation',
        );
      }

      const customerUserId = conversation.customer_id as string;

      // Load the requesting user (customer / CEO)
      const { data: customerUser, error: customerUserError } = await this.supabase
        .from('users')
        .select('id, first_name, last_name, role')
        .eq('id', customerUserId)
        .single();

      if (customerUserError || !customerUser) {
        throw new NotFoundException('Requesting user not found');
      }

      // Load existing customer record (if any) to read the current advisor and
      // existing additional_data.
      const { data: customerRow, error: customerRowError } = await this.supabase
        .from('customers')
        .select('id, user_id, consultant_id, additional_data')
        .eq('user_id', customerUserId)
        .maybeSingle();

      if (customerRowError && customerRowError.code !== 'PGRST116') {
        throw customerRowError;
      }

      const oldAdvisorId = customerRow?.consultant_id as string | null;
      let oldAdvisorName: string | null = null;

      if (oldAdvisorId) {
        const { data: oldAdvisor } = await this.supabase
          .from('users')
          .select('first_name, last_name')
          .eq('id', oldAdvisorId)
          .maybeSingle();

        if (oldAdvisor) {
          oldAdvisorName = `${oldAdvisor.first_name || ''} ${
            oldAdvisor.last_name || ''
          }`.trim();
        }
      }

      const nowIso = new Date().toISOString();

      // --- Handle ACCEPT branch -------------------------------------------------
      if (decision === 'accept') {
        // Validate again that the target advisor is a financial advisor (already
        // done above, but this keeps the intent visible in the accept block).
        if (!isFinancialAdvisorRole(advisorUser.role)) {
          throw new BadRequestException('Selected advisor is not valid');
        }

        if (customerUser.role === UserRole.CEO) {
          // CEO: update consultant for CEO + all employees of CEO companies
          console.log(
            `Accepting transfer for CEO ${customerUserId} to advisor ${advisorId}`,
          );

          // Ensure CEO has a customer row
          const { data: ceoCustomer, error: ceoCustomerError } =
            await this.supabase
              .from('customers')
              .select('id')
              .eq('user_id', customerUserId)
              .maybeSingle();

          if (ceoCustomerError && ceoCustomerError.code !== 'PGRST116') {
            throw ceoCustomerError;
          }

          if (!ceoCustomer) {
            const { error: createCeoCustomerError } = await this.supabase
              .from('customers')
              .insert([
                {
                  user_id: customerUserId,
                  consultant_id: advisorId,
                  created_at: nowIso,
                  updated_at: nowIso,
                },
              ]);

            if (createCeoCustomerError) {
              throw createCeoCustomerError;
            }
          } else {
            const { error: updateCeoError } = await this.supabase
              .from('customers')
              .update({
                consultant_id: advisorId,
                updated_at: nowIso,
              })
              .eq('user_id', customerUserId);

            if (updateCeoError) {
              throw updateCeoError;
            }
          }

          // Propagate consultant to all employees linked via ceo_companies
          const { data: companies, error: companiesError } = await this.supabase
            .from('ceo_companies')
            .select('id')
            .eq('created_by', customerUserId)
            .eq('is_deleted', false);

          if (companiesError) {
            throw companiesError;
          }

          const companyIds = (companies || []).map((c: any) => c.id);

          if (companyIds.length > 0) {
            const { error: propagateError } = await this.supabase
              .from('customers')
              .update({ consultant_id: advisorId, updated_at: nowIso })
              .in('ceo_company_id', companyIds);

            if (propagateError) {
              throw propagateError;
            }

            // Also add all employees to the advisor's profile pipeline
            const { data: employees, error: employeesError } =
              await this.supabase
                .from('customers')
                .select('user_id')
                .in('ceo_company_id', companyIds);

            if (employeesError) {
              throw employeesError;
            }

            const employeeUserIds = (employees || [])
              .map((e: any) => e.user_id)
              .filter(Boolean) as string[];

            // Add CEO + employees to profile pipeline (non-fatal on error)
            await this.addUserToProfilePipeline(customerUserId, advisorId);
            for (const empId of employeeUserIds) {
              await this.addUserToProfilePipeline(empId, advisorId);
            }
          } else {
            // CEO without employees: still add to profile pipeline
            await this.addUserToProfilePipeline(customerUserId, advisorId);
          }
        } else {
          // Normal user: ensure a customer row exists and update consultant
          console.log(
            `Accepting transfer for USER ${customerUserId} to advisor ${advisorId}`,
          );

          const { data: existingCustomer, error: existingCustomerError } =
            await this.supabase
              .from('customers')
              .select('id')
              .eq('user_id', customerUserId)
              .maybeSingle();

          if (existingCustomerError && existingCustomerError.code !== 'PGRST116') {
            throw existingCustomerError;
          }

          if (!existingCustomer) {
            const { error: createCustomerError } = await this.supabase
              .from('customers')
              .insert([
                {
                  user_id: customerUserId,
                  consultant_id: advisorId,
                  created_at: nowIso,
                  updated_at: nowIso,
                },
              ]);

            if (createCustomerError) {
              throw createCustomerError;
            }
          } else {
            const { error: updateCustomerError } = await this.supabase
              .from('customers')
              .update({ consultant_id: advisorId, updated_at: nowIso })
              .eq('user_id', customerUserId);

            if (updateCustomerError) {
              throw updateCustomerError;
            }
          }

          // Add user to advisor's profile pipeline (non-fatal on error)
          await this.addUserToProfilePipeline(customerUserId, advisorId);
        }
      }

      // --- Shared branch: mark the transfer message as read for the advisor ---
      await this.supabase
        .from('messages')
        .update({ is_read: true })
        .eq('id', messageId)
        .eq('receiver_id', advisorId);

      // --- Store dashboard notification in customers.additional_data ---------
      const notificationPayload = {
        status: decision,
        new_advisor_id: advisorId,
        new_advisor_name: `${advisorUser.first_name || ''} ${
          advisorUser.last_name || ''
        }`.trim(),
        old_advisor_id: oldAdvisorId,
        old_advisor_name: oldAdvisorName,
        decided_at: nowIso,
      };

      // Ensure there is a customer row to attach the notification to. For the
      // accept-branch we already created/updated it above; for reject we expect
      // an existing record because transfers are only possible for
      // already-assigned customers. Still, we guard for the missing case.
      let baseAdditional: any = {};
      if (customerRow?.additional_data) {
        if (typeof customerRow.additional_data === 'string') {
          try {
            baseAdditional = JSON.parse(customerRow.additional_data as any);
          } catch {
            baseAdditional = {};
          }
        } else {
          baseAdditional = customerRow.additional_data;
        }
      }

      const mergedAdditional = {
        ...baseAdditional,
        transfer_request_notification: notificationPayload,
      };

      await this.supabase
        .from('customers')
        .update({
          additional_data: mergedAdditional,
          updated_at: nowIso,
        })
        .eq('user_id', customerUserId);

      console.log(
        `Transfer request ${messageId} processed as ${decision} for user ${customerUserId}`,
      );

      return {
        success: true,
        decision,
      };
    } catch (error) {
      console.error('Error processing transfer request decision:', error);
      throw error;
    }
  }
}
