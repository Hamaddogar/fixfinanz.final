import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import * as dayjs from 'dayjs';
import { ContactDto, AppointmentDto } from './dto/hubspot.dto';

@Injectable()
export class HubSpotService {
  private readonly logger = new Logger(HubSpotService.name);
  private readonly baseUrl = 'https://api.hubapi.com';
  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly token?: string;

  constructor(private configService: ConfigService) {
    this.clientId = this.configService.get<string>('HUBSPOT_CLIENT_ID');
    this.clientSecret = this.configService.get<string>('HUBSPOT_CLIENT_SECRET');
    this.token = this.configService.get<string>('HUBSPOT_TOKEN');
  }

  async getContacts() {
    const contacts: any[] = [];
    const endpoint = `${this.baseUrl}/crm/v3/objects/contacts/search`;
    let after = null;

    do {
      const filter = {
        filterGroups: [
          {
            filters: [
              {
                propertyName: 'createdate',
                operator: 'GTE',
                value: dayjs().subtract(60, 'day').valueOf(), // Last 60 days
              },
            ],
          },
        ],
        properties: [
          'email',
          'firstname',
          'lastname',
          'createdate',
          'phone',
          'address',
          'city',
          'state',
          'zip',
          'lifecyclestage',
          'company',
          'lastmodifieddate',
        ],
        limit: 100,
      };

      if (after) {
        filter['after'] = after;
      }

      try {
        const response = await axios.post(endpoint, filter, {
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        });

        if (response.status === 200) {
          const data = response.data;
          contacts.push(...(data.results || []));
          after = data.paging?.next?.after || null;
        } else {
          this.logger.error('Failed to fetch contacts from HubSpot', {
            status: response.status,
            body: response.data,
          });
          break;
        }
      } catch (error) {
        this.logger.error(
          'Exception occurred when fetching contacts from HubSpot',
          {
            message: error.message,
          },
        );
        break;
      }

      // Add a small delay to avoid hitting API rate limits
      await new Promise((resolve) => setTimeout(resolve, 500));
    } while (after);

    // Sort contacts by createdate (descending order)
    contacts.sort(
      (a, b) =>
        parseInt(b.properties.createdate) - parseInt(a.properties.createdate),
    );

    return contacts;
  }

  async getContactsByDateRange(startDate: string, endDate: string) {
    const contacts: any[] = [];
    const endpoint = `${this.baseUrl}/crm/v3/objects/contacts/search`;
    let after = null;

    do {
      const filter = {
        filterGroups: [
          {
            filters: [
              {
                propertyName: 'createdate',
                operator: 'GTE',
                value: dayjs(startDate).valueOf(),
              },
              {
                propertyName: 'createdate',
                operator: 'LTE',
                value: dayjs(endDate).valueOf(),
              },
            ],
          },
        ],
        properties: [
          'email',
          'firstname',
          'lastname',
          'createdate',
          'phone',
          'address',
          'city',
          'state',
          'zip',
          'lifecyclestage',
          'company',
          'lastmodifieddate',
        ],
        limit: 100,
      };

      if (after) {
        filter['after'] = after;
      }

      try {
        const response = await axios.post(endpoint, filter, {
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        });

        if (response.status === 200) {
          const data = response.data;
          contacts.push(...(data.results || []));
          after = data.paging?.next?.after || null;
        } else {
          this.logger.error('Failed to fetch contacts from HubSpot', {
            status: response.status,
            body: response.data,
          });
          break;
        }
      } catch (error) {
        this.logger.error(
          'Exception occurred when fetching contacts from HubSpot',
          {
            message: error.message,
          },
        );
        break;
      }

      // Add a small delay to avoid hitting API rate limits
      await new Promise((resolve) => setTimeout(resolve, 500));
    } while (after);

    // Sort contacts by createdate (descending order)
    contacts.sort(
      (a, b) =>
        parseInt(b.properties.createdate) - parseInt(a.properties.createdate),
    );

    return contacts;
  }

  async getUsers() {
    try {
      const response = await axios.get(`${this.baseUrl}/owners/v2/owners/`, {
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
      });
      return response.data;
    } catch (error) {
      this.logger.error('Failed to fetch users from HubSpot', {
        message: error.message,
      });
      throw error;
    }
  }

  async getAllEngagements(
    limit = 100,
    timestamp: number | null | undefined = null,
    endTimestamp: number | null | undefined = null,
    offset: number | null | undefined = null,
  ) {
    let url = `${this.baseUrl}/engagements/v1/engagements/recent/modified?count=${limit}`;

    if (timestamp) {
      url += `&since=${timestamp}`;
    }

    if (offset !== null) {
      url += `&offset=${offset}`;
    }

    try {
      const response = await axios.get(url, {
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
      });
      return response.data;
    } catch (error) {
      this.logger.error('Failed to fetch engagements from HubSpot', {
        message: error.message,
      });
      throw error;
    }
  }

  async getAllContacts(after: string | null | undefined = null) {
    const properties = [
      'firstname',
      'lastname',
      'phone',
      'email',
      'hs_lead_status',
    ];

    let url = `${this.baseUrl}/crm/v3/objects/contacts?properties=${properties.join('&properties=')}&sort=updatedAt%20DESC&limit=100`;

    if (after) {
      url += `&after=${after}`;
    }

    try {
      const response = await axios.get(url, {
        headers: {
          Authorization: `Bearer ${this.token}`,
          'Content-Type': 'application/json',
        },
      });
      return response.data;
    } catch (error) {
      this.logger.error('Failed to fetch all contacts from HubSpot', {
        message: error.message,
      });
      throw error;
    }
  }

  async getEngagementsArray(limit = 100, startDate: string, endDate: string) {
    const engagementsArray: any[] = [];
    let hasMore = true;
    let offset = 0;

    while (hasMore) {
      const engagements = await this.getAllEngagements(
        limit,
        dayjs(startDate).valueOf(),
        dayjs(endDate).valueOf(),
        offset,
      );

      for (const engagementData of engagements.results) {
        let type = engagementData.engagement.type;
        if (type === 'MEETING') {
          if (engagementData.metadata?.location) {
            if (engagementData.metadata.location === 'Telefonat') {
              engagementData.engagement.type = 'MEETING_TELEPHONE';
            }
            if (engagementData.metadata.location?.includes('zoom')) {
              engagementData.engagement.type = 'MEETING_VIDEO';
            }
          }
        }

        engagementsArray.push({
          e_id: engagementData.engagement.id,
          portalId: engagementData.engagement.portalId,
          active: engagementData.engagement.active,
          createdAt: dayjs(engagementData.engagement.createdAt).format(
            'YYYY-MM-DD HH:mm:ss',
          ),
          lastUpdated: dayjs(engagementData.engagement.lastUpdated).format(
            'YYYY-MM-DD HH:mm:ss',
          ),
          ownerId: engagementData.engagement.ownerId || 0,
          type: engagementData.engagement.type,
          timestamp: dayjs(engagementData.engagement.timestamp).format(
            'YYYY-MM-DD HH:mm:ss',
          ),
          title: engagementData.metadata?.title || 'Untitled',
          metadata: engagementData.metadata,
        });
      }

      offset = engagements.offset;
      hasMore = engagements.hasMore;
    }

    return {
      engagements: engagementsArray,
      hasMore: hasMore,
      offset: offset,
    };
  }

  async getContactById(contactId: string) {
    const properties = 'email,firstname,lastname,mobilephone';

    try {
      const response = await axios.get(
        `${this.baseUrl}/crm/v3/objects/contacts/${contactId}?properties=${properties}`,
        {
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        },
      );

      if (response.status === 200) {
        return response.data;
      } else {
        this.logger.error('Failed to fetch contact details from HubSpot', {
          response: response.data,
        });
        return null;
      }
    } catch (error) {
      this.logger.error(
        'Exception occurred when fetching contact details from HubSpot',
        { error: error.message },
      );
      return null;
    }
  }

  async getContactWithOwner(contactId: string) {
    const contactProperties =
      'email,firstname,lastname,mobilephone,hubspot_owner_id';

    try {
      const contactResponse = await axios.get(
        `${this.baseUrl}/crm/v3/objects/contacts/${contactId}?properties=${contactProperties}`,
        {
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        },
      );

      if (contactResponse.status !== 200) {
        this.logger.error('Failed to fetch contact details from HubSpot', {
          response: contactResponse.data,
        });
        return null;
      }

      const contactData = contactResponse.data;
      const ownerId = contactData.properties?.hubspot_owner_id;

      if (!ownerId) {
        return contactData;
      }

      // Fetch owner details
      const ownerResponse = await axios.get(
        `${this.baseUrl}/crm/v3/owners/${ownerId}`,
        {
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        },
      );

      if (ownerResponse.status === 200) {
        contactData.owner = ownerResponse.data;
      } else {
        this.logger.error('Failed to fetch owner details from HubSpot', {
          response: ownerResponse.data,
        });
      }

      return contactData;
    } catch (error) {
      this.logger.error(
        'Exception occurred when fetching contact details from HubSpot',
        { error: error.message },
      );
      return null;
    }
  }

  async findContactByEmail(email: string) {
    const postData = {
      filterGroups: [
        {
          filters: [
            {
              propertyName: 'email',
              operator: 'EQ',
              value: email,
            },
          ],
        },
      ],
      properties: ['email', 'firstname', 'lastname', 'phone'],
      limit: 1,
    };

    try {
      const response = await axios.post(
        `${this.baseUrl}/crm/v3/objects/contacts/search`,
        postData,
        {
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        },
      );

      if (response.status === 200) {
        const data = response.data;
        return data.results || null;
      } else {
        this.logger.error('Failed to find contact by email in HubSpot', {
          response: response.data,
        });
        return null;
      }
    } catch (error) {
      this.logger.error(
        'Exception occurred when finding contact by email in HubSpot',
        { error: error.message },
      );
      return null;
    }
  }

  async createContact(contactData: ContactDto) {
    const postData = {
      properties: {
        email: contactData.email,
        firstname: contactData.firstname,
        lastname: contactData.lastname,
        phone: contactData.phone,
      },
    };

    try {
      const response = await axios.post(
        `${this.baseUrl}/crm/v3/objects/contacts`,
        postData,
        {
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        },
      );

      if (response.status === 200 || response.status === 201) {
        return response.data;
      } else {
        if (response.data?.category === 'CONFLICT') {
          // Extract existing contact ID and update it
          const message = response.data.message;
          const matches = /Existing ID: (\d+)/.exec(message);
          if (matches && matches[1]) {
            const contactId = matches[1];
            return this.updateContact(contactId, postData);
          }
        }

        this.logger.error('Failed to create contact in HubSpot', {
          response: response.data,
        });
        return null;
      }
    } catch (error) {
      this.logger.error('Exception occurred when creating contact in HubSpot', {
        error: error.message,
      });
      return null;
    }
  }

  async updateContact(contactId: string, postData: any) {
    try {
      const updateResponse = await axios.patch(
        `${this.baseUrl}/crm/v3/objects/contacts/${contactId}`,
        postData,
        {
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        },
      );

      if (updateResponse.status === 200) {
        return updateResponse.data;
      } else {
        this.logger.error('Failed to update existing contact in HubSpot', {
          response: updateResponse.data,
        });
        return null;
      }
    } catch (error) {
      this.logger.error('Exception occurred when updating contact in HubSpot', {
        error: error.message,
      });
      return null;
    }
  }

  async getAppointments() {
    const sevenDaysAgo = dayjs().subtract(1, 'day').startOf('day').valueOf();

    try {
      const response = await axios.get(
        `${this.baseUrl}/engagements/v1/engagements/paged`,
        {
          params: {
            limit: 100,
            engagementType: 'MEETING',
            since: sevenDaysAgo,
          },
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        },
      );

      if (response.status === 200) {
        return response.data.results;
      } else {
        this.logger.error('Failed to fetch appointments from HubSpot', {
          response: response.data,
        });
        return null;
      }
    } catch (error) {
      this.logger.error(
        'Exception occurred when fetching appointments from HubSpot',
        { error: error.message },
      );
      return null;
    }
  }

  async createAppointment(details: AppointmentDto, type: string) {
    const postData = {
      engagement: {
        active: true,
        type: 'MEETING',
        timestamp: dayjs().valueOf(),
      },
      associations: {
        contactIds: [details.contactId],
        companyIds: [],
        dealIds: [],
        ownerIds: [details.ownerId],
      },
      metadata: {
        startTime: details.startTime,
        endTime: details.endTime,
        title: details.title,
        body: details.body,
        appointmentType: type,
      },
    };

    try {
      const response = await axios.post(
        `${this.baseUrl}/engagements/v1/engagements`,
        postData,
        {
          headers: {
            Authorization: `Bearer ${this.token}`,
            'Content-Type': 'application/json',
          },
        },
      );

      if (response.status === 200 || response.status === 201) {
        return response.data;
      } else {
        this.logger.error(`Failed to create ${type} in HubSpot`, {
          response: response.data,
        });
        return null;
      }
    } catch (error) {
      this.logger.error(`Exception occurred when creating ${type} in HubSpot`, {
        error: error.message,
      });
      return null;
    }
  }
}
