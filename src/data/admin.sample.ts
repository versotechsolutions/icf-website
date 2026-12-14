/** The standard email templates, loaded into the database by the seed. Admins edit them under Email notifications. */
export interface EmailTemplate {
  id: string;
  name: string;
  trigger: string;
  subject: string;
  body: string;
  enabled: boolean;
}

export const emailTemplates: EmailTemplate[] = [
  {
    id: 'reg-confirmation',
    name: 'Registration confirmation',
    trigger: 'When a registration is submitted',
    subject: 'Your registration for {{conference_acronym}} is received',
    body: 'Dear {{participant_name}},\n\nThank you for registering for {{conference_title}} ({{conference_acronym}}). Your registration reference is {{registration_ref}}.\n\nPlease send the scanned copy of your registration fee receipt or transaction proof to support@internationalconferenceforum.com on or before the last date of registration.\n\nKind regards,\nICF Conference Coordination Team',
    enabled: true,
  },
  {
    id: 'payment-received',
    name: 'Payment confirmation',
    trigger: 'When a payment is marked successful',
    subject: 'Payment received for {{registration_ref}}',
    body: 'Dear {{participant_name}},\n\nWe have received your payment of {{amount}} for {{conference_acronym}}. Your registration is now confirmed.\n\nKind regards,\nICF Conference Coordination Team',
    enabled: true,
  },
  {
    id: 'event-reminder',
    name: 'Conference reminder',
    trigger: 'Seven days before the conference',
    subject: '{{conference_acronym}} starts on {{conference_date}}',
    body: 'Dear {{participant_name}},\n\nThis is a reminder that {{conference_title}} begins on {{conference_date}}. Joining details for online participants will follow by email.\n\nKind regards,\nICF Conference Coordination Team',
    enabled: true,
  },
  {
    id: 'enquiry-ack',
    name: 'Enquiry acknowledgement',
    trigger: 'When a contact form enquiry is received',
    subject: 'We have received your enquiry',
    body: 'Dear {{participant_name}},\n\nThank you for contacting the International Conference Forum (ICF). Our team will respond as soon as possible.\n\nKind regards,\nICF Team',
    enabled: false,
  },
];
