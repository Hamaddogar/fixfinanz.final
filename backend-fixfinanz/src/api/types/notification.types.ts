export enum AppointmentType {
  VIDEO = 'video',
  TELEPHONE = 'telephone',
  OFFICE_LOCATION = 'office_location',
}

export enum NotificationCategory {
  VIDEO_CONSULTATION = 'video_consultation',
  TELEPHONE_APPOINTMENTS = 'telephone_appointments',
  LEAD_NOTIFICATION = 'lead_notification',
  /**
   * Separate category for CEO lead notifications.
   * This allows pipelines that are used for CEO lead campaigns to have
   * their own customer email template, independent from normal leads.
   */
  CEO_LEAD_NOTIFICATION = 'ceo_lead_notification',
  ADVISOR_BOOKING_NOTIFICATION = 'advisor_booking_notification',
  /**
   * Event-type specific appointment notifications.
   * Each event type can have confirmation, update, reminder and cancellation templates.
   */
  EVENT_TYPE = 'event_type',
}

export enum NotificationType {
  APPOINTMENT_CONFIRMATION = 'appointment_confirmation',
  DATE_CHANGE = 'date_change',
  APPOINTMENT_CANCELLATION = 'appointment_cancellation',
  APPOINTMENT_REMINDER = 'appointment_reminder',
  FOR_ADVISOR = 'for_advisor',
  FOR_CUSTOMER = 'for_customer',
}

// Type guard to check if a string is a valid notification category
export function isNotificationCategory(
  value: string,
): value is NotificationCategory {
  return Object.values(NotificationCategory).includes(
    value as NotificationCategory,
  );
}

// Type guard to check if a string is a valid notification type based on category
export function isValidNotificationType(
  category: NotificationCategory,
  type: string,
): boolean {
  switch (category) {
    case NotificationCategory.VIDEO_CONSULTATION:
    case NotificationCategory.TELEPHONE_APPOINTMENTS:
    case NotificationCategory.LEAD_NOTIFICATION:
    case NotificationCategory.CEO_LEAD_NOTIFICATION:
    case NotificationCategory.ADVISOR_BOOKING_NOTIFICATION:
    case NotificationCategory.EVENT_TYPE:
      return Object.values(NotificationType).includes(type as NotificationType);
    default:
      return false;
  }
}

// Interface for notification data
export interface NotificationData {
  category: NotificationCategory;
  type: NotificationType;
  data: Record<string, any>; // Additional data specific to the notification type
}

// Helper function to create a typed notification
export function createNotification(
  category: NotificationCategory,
  type: NotificationType,
  data: Record<string, any>,
): NotificationData {
  if (!isValidNotificationType(category, type)) {
    throw new Error(
      `Invalid notification type '${type}' for category '${category}'`,
    );
  }

  return {
    category,
    type,
    data,
  };
}

export interface AppointmentNotificationData {
  appointmentId: string;
  customerName: string;
  advisorName: string;
  date: string;
  startTime: string;
  duration: string;
  type: string;
  notes?: string;
  customerEmail: string;
  advisorEmail: string;
}
