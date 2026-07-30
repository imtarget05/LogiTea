import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { google, sheets_v4 } from 'googleapis';

@Injectable()
export class GoogleSheetsService {
  private sheets: sheets_v4.Sheets;
  private spreadsheetId: string;
  private initialized = false;

  constructor(private configService: ConfigService) {
    this.spreadsheetId = this.configService.get<string>('GOOGLE_SHEETS_ID') || '';
  }

  private async init() {
    if (this.initialized) return;

    const email = this.configService.get<string>('GOOGLE_SERVICE_ACCOUNT_EMAIL');
    const key = this.configService.get<string>('GOOGLE_PRIVATE_KEY');

    if (!email || !key || !this.spreadsheetId) {
      throw new Error('Missing Google Sheets configuration (GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, GOOGLE_SHEETS_ID)');
    }

    const auth = new google.auth.JWT({
      email,
      key: key.replace(/\\n/g, '\n'),
      scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
    });

    this.sheets = google.sheets({ version: 'v4', auth });
    this.initialized = true;
  }

  async readSheetRange(range = 'Sheet1!A:H'): Promise<any[][]> {
    await this.init();
    const response = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range,
    });
    return response.data.values || [];
  }
}
